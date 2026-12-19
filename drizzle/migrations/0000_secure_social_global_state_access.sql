CREATE OR REPLACE FUNCTION public.social_author_matches(
  p_item JSONB,
  p_user_id UUID,
  p_handle TEXT
)
RETURNS BOOLEAN
LANGUAGE SQL
IMMUTABLE
SET search_path = public
AS $$
  SELECT COALESCE(p_item->>'authorProfileId' = p_user_id::text, FALSE)
    OR public.normalize_profile_handle(p_item->>'authorHandle') = p_handle;
$$;

CREATE OR REPLACE FUNCTION public.social_request_involves_user(
  p_request JSONB,
  p_user_id UUID,
  p_handle TEXT
)
RETURNS BOOLEAN
LANGUAGE SQL
IMMUTABLE
SET search_path = public
AS $$
  SELECT COALESCE(p_request->>'senderProfileId' = p_user_id::text, FALSE)
    OR COALESCE(p_request->>'receiverProfileId' = p_user_id::text, FALSE)
    OR public.normalize_profile_handle(p_request->>'senderHandle') = p_handle
    OR public.normalize_profile_handle(p_request->>'receiverHandle') = p_handle;
$$;

CREATE OR REPLACE FUNCTION public.social_content_is_visible(
  p_item JSONB,
  p_requests JSONB,
  p_user_id UUID,
  p_handle TEXT
)
RETURNS BOOLEAN
LANGUAGE SQL
IMMUTABLE
SET search_path = public
AS $$
  SELECT CASE
    WHEN COALESCE(p_item->>'visibility', 'public') <> 'private' THEN TRUE
    WHEN public.social_author_matches(p_item, p_user_id, p_handle) THEN TRUE
    ELSE EXISTS (
      SELECT 1
      FROM jsonb_array_elements(COALESCE(p_requests, '[]'::jsonb)) AS requests(request)
      WHERE request->>'status' = 'accepted'
        AND (
          (
            (
              COALESCE(request->>'senderProfileId' = p_user_id::text, FALSE)
              OR public.normalize_profile_handle(request->>'senderHandle') = p_handle
            )
            AND (
              COALESCE(request->>'receiverProfileId' = p_item->>'authorProfileId', FALSE)
              OR public.normalize_profile_handle(request->>'receiverHandle') = public.normalize_profile_handle(p_item->>'authorHandle')
            )
          )
          OR
          (
            (
              COALESCE(request->>'receiverProfileId' = p_user_id::text, FALSE)
              OR public.normalize_profile_handle(request->>'receiverHandle') = p_handle
            )
            AND (
              COALESCE(request->>'senderProfileId' = p_item->>'authorProfileId', FALSE)
              OR public.normalize_profile_handle(request->>'senderHandle') = public.normalize_profile_handle(p_item->>'authorHandle')
            )
          )
        )
    )
  END;
$$;

CREATE OR REPLACE FUNCTION public.social_merge_likes(
  p_old_item JSONB,
  p_new_item JSONB,
  p_handle TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  old_likes JSONB := CASE WHEN jsonb_typeof(p_old_item->'likedByHandles') = 'array' THEN p_old_item->'likedByHandles' ELSE '[]'::jsonb END;
  new_likes JSONB := CASE WHEN jsonb_typeof(p_new_item->'likedByHandles') = 'array' THEN p_new_item->'likedByHandles' ELSE '[]'::jsonb END;
  merged_likes JSONB;
  wants_like BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM jsonb_array_elements(new_likes) AS items(item)
    WHERE public.normalize_profile_handle(item #>> '{}') = p_handle
  ) INTO wants_like;

  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
  INTO merged_likes
  FROM (
    SELECT item
    FROM jsonb_array_elements(old_likes) AS items(item)
    WHERE public.normalize_profile_handle(item #>> '{}') <> p_handle
    UNION ALL
    SELECT to_jsonb('@' || p_handle) AS item
    WHERE wants_like
  ) AS kept;

  RETURN jsonb_build_object(
    'likedByHandles', merged_likes,
    'likes', jsonb_array_length(merged_likes)
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.social_merge_comments(
  p_old_comments JSONB,
  p_new_comments JSONB,
  p_handle TEXT,
  p_name TEXT
)
RETURNS JSONB
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public
AS $$
DECLARE
  old_items JSONB := CASE WHEN jsonb_typeof(p_old_comments) = 'array' THEN p_old_comments ELSE '[]'::jsonb END;
  new_items JSONB := CASE WHEN jsonb_typeof(p_new_comments) = 'array' THEN p_new_comments ELSE '[]'::jsonb END;
  merged JSONB := '[]'::jsonb;
  old_comment JSONB;
  new_comment JSONB;
  clean_comment JSONB;
BEGIN
  FOR old_comment IN SELECT value FROM jsonb_array_elements(old_items) LOOP
    SELECT item INTO new_comment
    FROM jsonb_array_elements(new_items) AS items(item)
    WHERE item->>'id' = old_comment->>'id'
    LIMIT 1;

    IF new_comment IS NULL THEN
      merged := merged || jsonb_build_array(old_comment);
    ELSE
      merged := merged || jsonb_build_array(
        (old_comment - 'likes' - 'likedByHandles')
        || public.social_merge_likes(old_comment, new_comment, p_handle)
      );
    END IF;
  END LOOP;

  FOR new_comment IN SELECT value FROM jsonb_array_elements(new_items) LOOP
    IF NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(old_items) AS items(item)
      WHERE item->>'id' = new_comment->>'id'
    ) AND public.normalize_profile_handle(new_comment->>'authorHandle') = p_handle
      AND char_length(COALESCE(new_comment->>'text', '')) BETWEEN 1 AND 2000
      AND char_length(COALESCE(new_comment->>'id', '')) BETWEEN 1 AND 120 THEN
      clean_comment := new_comment || jsonb_build_object(
        'authorName', p_name,
        'authorHandle', '@' || p_handle,
        'likes', 0,
        'likedByHandles', '[]'::jsonb
      );
      merged := merged || jsonb_build_array(clean_comment);
    END IF;
  END LOOP;

  RETURN merged;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_social_global_state()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
  caller_handle TEXT;
  current_state public.social_global_state%ROWTYPE;
  visible_posts JSONB;
  visible_stories JSONB;
  visible_requests JSONB;
  visible_chats JSONB;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT public.normalize_profile_handle(handle)
  INTO caller_handle
  FROM public.profiles
  WHERE id = caller_id;

  IF caller_handle IS NULL OR caller_handle = '' THEN
    RAISE EXCEPTION 'Profile required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO current_state FROM public.social_global_state WHERE id = TRUE;
  IF NOT FOUND THEN
    INSERT INTO public.social_global_state (id, updated_by)
    VALUES (TRUE, caller_id)
    RETURNING * INTO current_state;
  END IF;

  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
  INTO visible_posts
  FROM jsonb_array_elements(current_state.feed_posts) AS items(item)
  WHERE public.social_content_is_visible(item, current_state.friend_requests, caller_id, caller_handle);

  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
  INTO visible_stories
  FROM jsonb_array_elements(current_state.stories) AS items(item)
  WHERE public.social_content_is_visible(item, current_state.friend_requests, caller_id, caller_handle);

  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
  INTO visible_requests
  FROM jsonb_array_elements(current_state.friend_requests) AS items(item)
  WHERE public.social_request_involves_user(item, caller_id, caller_handle);

  SELECT COALESCE(jsonb_agg(item), '[]'::jsonb)
  INTO visible_chats
  FROM jsonb_array_elements(current_state.chat_events) AS items(item)
  WHERE COALESCE(item->>'senderProfileId' = caller_id::text, FALSE)
    OR public.normalize_profile_handle(item->>'senderHandle') = caller_handle
    OR public.normalize_profile_handle(item->>'receiverHandle') = caller_handle;

  RETURN jsonb_build_object(
    'feed_posts', visible_posts,
    'stories', visible_stories,
    'friend_requests', visible_requests,
    'chat_events', visible_chats
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_social_global_state(
  p_feed_posts JSONB,
  p_stories JSONB,
  p_friend_requests JSONB,
  p_chat_events JSONB
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  caller_id UUID := auth.uid();
  caller_profile public.profiles%ROWTYPE;
  receiver_profile public.profiles%ROWTYPE;
  caller_handle TEXT;
  current_state public.social_global_state%ROWTYPE;
  merged_posts JSONB := '[]'::jsonb;
  merged_stories JSONB := '[]'::jsonb;
  merged_requests JSONB := '[]'::jsonb;
  merged_chats JSONB;
  old_item JSONB;
  new_item JSONB;
  clean_item JSONB;
  interaction_values JSONB;
  old_shared INTEGER;
  new_shared INTEGER;
  requested_status TEXT;
  is_sender BOOLEAN;
  is_receiver BOOLEAN;
BEGIN
  IF caller_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO caller_profile FROM public.profiles WHERE id = caller_id;
  caller_handle := public.normalize_profile_handle(caller_profile.handle);
  IF caller_profile.id IS NULL OR caller_handle = '' THEN
    RAISE EXCEPTION 'Profile required' USING ERRCODE = '42501';
  END IF;

  IF jsonb_typeof(p_feed_posts) IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_stories) IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_friend_requests) IS DISTINCT FROM 'array'
    OR jsonb_typeof(p_chat_events) IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Social state values must be arrays' USING ERRCODE = '22023';
  END IF;

  IF jsonb_array_length(p_feed_posts) > 500
    OR jsonb_array_length(p_stories) > 500
    OR jsonb_array_length(p_friend_requests) > 500
    OR jsonb_array_length(p_chat_events) > 1000 THEN
    RAISE EXCEPTION 'Social state exceeds allowed limits' USING ERRCODE = '22023';
  END IF;

  SELECT * INTO current_state FROM public.social_global_state WHERE id = TRUE FOR UPDATE;
  IF NOT FOUND THEN
    INSERT INTO public.social_global_state (id, updated_by)
    VALUES (TRUE, caller_id)
    RETURNING * INTO current_state;
  END IF;

  FOR old_item IN SELECT value FROM jsonb_array_elements(current_state.feed_posts) LOOP
    SELECT item INTO new_item
    FROM jsonb_array_elements(p_feed_posts) AS items(item)
    WHERE item->>'id' = old_item->>'id'
    LIMIT 1;

    IF public.social_author_matches(old_item, caller_id, caller_handle) THEN
      IF new_item IS NOT NULL THEN
        clean_item := new_item || jsonb_build_object(
          'authorProfileId', caller_id,
          'authorName', caller_profile.name,
          'authorHandle', '@' || caller_handle,
          'visibility', CASE WHEN new_item->>'visibility' = 'private' THEN 'private' ELSE 'public' END
        );
        merged_posts := merged_posts || jsonb_build_array(clean_item);
      END IF;
    ELSIF new_item IS NOT NULL AND public.social_content_is_visible(old_item, current_state.friend_requests, caller_id, caller_handle) THEN
      old_shared := CASE WHEN COALESCE(old_item->>'sharedCount', '') ~ '^[0-9]+$' THEN (old_item->>'sharedCount')::integer ELSE 0 END;
      new_shared := CASE WHEN COALESCE(new_item->>'sharedCount', '') ~ '^[0-9]+$' THEN (new_item->>'sharedCount')::integer ELSE old_shared END;
      interaction_values := public.social_merge_likes(old_item, new_item, caller_handle)
        || jsonb_build_object(
          'sharedCount', old_shared + LEAST(1, GREATEST(0, new_shared - old_shared)),
          'comments', public.social_merge_comments(old_item->'comments', new_item->'comments', caller_handle, caller_profile.name)
        );
      merged_posts := merged_posts || jsonb_build_array(old_item || interaction_values);
    ELSE
      merged_posts := merged_posts || jsonb_build_array(old_item);
    END IF;
  END LOOP;

  FOR new_item IN SELECT value FROM jsonb_array_elements(p_feed_posts) LOOP
    IF NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(current_state.feed_posts) AS items(item)
      WHERE item->>'id' = new_item->>'id'
    ) AND public.social_author_matches(new_item, caller_id, caller_handle)
      AND char_length(COALESCE(new_item->>'id', '')) BETWEEN 1 AND 120
      AND char_length(COALESCE(new_item->>'caption', '')) BETWEEN 1 AND 5000
      AND char_length(COALESCE(new_item->>'imageDataUrl', '')) BETWEEN 1 AND 5000000 THEN
      clean_item := new_item || jsonb_build_object(
        'authorProfileId', caller_id,
        'authorName', caller_profile.name,
        'authorHandle', '@' || caller_handle,
        'visibility', CASE WHEN new_item->>'visibility' = 'private' THEN 'private' ELSE 'public' END,
        'likes', 0,
        'likedByHandles', '[]'::jsonb,
        'sharedCount', 0,
        'comments', '[]'::jsonb,
        'createdAt', NOW()
      );
      merged_posts := merged_posts || jsonb_build_array(clean_item);
    END IF;
  END LOOP;

  FOR old_item IN SELECT value FROM jsonb_array_elements(current_state.stories) LOOP
    SELECT item INTO new_item
    FROM jsonb_array_elements(p_stories) AS items(item)
    WHERE item->>'id' = old_item->>'id'
    LIMIT 1;

    IF public.social_author_matches(old_item, caller_id, caller_handle) THEN
      IF new_item IS NOT NULL THEN
        clean_item := new_item || jsonb_build_object(
          'authorProfileId', caller_id,
          'authorName', caller_profile.name,
          'authorHandle', '@' || caller_handle,
          'visibility', CASE WHEN new_item->>'visibility' = 'private' THEN 'private' ELSE 'public' END
        );
        merged_stories := merged_stories || jsonb_build_array(clean_item);
      END IF;
    ELSIF new_item IS NOT NULL AND public.social_content_is_visible(old_item, current_state.friend_requests, caller_id, caller_handle) THEN
      old_shared := CASE WHEN COALESCE(old_item->>'sharedCount', '') ~ '^[0-9]+$' THEN (old_item->>'sharedCount')::integer ELSE 0 END;
      new_shared := CASE WHEN COALESCE(new_item->>'sharedCount', '') ~ '^[0-9]+$' THEN (new_item->>'sharedCount')::integer ELSE old_shared END;
      interaction_values := public.social_merge_likes(old_item, new_item, caller_handle)
        || jsonb_build_object('sharedCount', old_shared + LEAST(1, GREATEST(0, new_shared - old_shared)));
      merged_stories := merged_stories || jsonb_build_array(old_item || interaction_values);
    ELSE
      merged_stories := merged_stories || jsonb_build_array(old_item);
    END IF;
  END LOOP;

  FOR new_item IN SELECT value FROM jsonb_array_elements(p_stories) LOOP
    IF NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(current_state.stories) AS items(item)
      WHERE item->>'id' = new_item->>'id'
    ) AND public.social_author_matches(new_item, caller_id, caller_handle)
      AND char_length(COALESCE(new_item->>'id', '')) BETWEEN 1 AND 120
      AND char_length(COALESCE(new_item->>'caption', '')) <= 5000
      AND char_length(COALESCE(new_item->>'imageDataUrl', '')) BETWEEN 1 AND 5000000 THEN
      clean_item := new_item || jsonb_build_object(
        'authorProfileId', caller_id,
        'authorName', caller_profile.name,
        'authorHandle', '@' || caller_handle,
        'visibility', CASE WHEN new_item->>'visibility' = 'private' THEN 'private' ELSE 'public' END,
        'likes', 0,
        'likedByHandles', '[]'::jsonb,
        'sharedCount', 0,
        'createdAt', NOW()
      );
      merged_stories := merged_stories || jsonb_build_array(clean_item);
    END IF;
  END LOOP;

  FOR old_item IN SELECT value FROM jsonb_array_elements(current_state.friend_requests) LOOP
    IF public.social_request_involves_user(old_item, caller_id, caller_handle) THEN
      SELECT item INTO new_item
      FROM jsonb_array_elements(p_friend_requests) AS items(item)
      WHERE item->>'id' = old_item->>'id'
      LIMIT 1;

      IF new_item IS NOT NULL THEN
        clean_item := old_item;
        requested_status := new_item->>'status';
        is_sender := COALESCE(old_item->>'senderProfileId' = caller_id::text, FALSE)
          OR public.normalize_profile_handle(old_item->>'senderHandle') = caller_handle;
        is_receiver := COALESCE(old_item->>'receiverProfileId' = caller_id::text, FALSE)
          OR public.normalize_profile_handle(old_item->>'receiverHandle') = caller_handle;

        IF old_item->>'status' = 'pending' AND is_receiver AND requested_status IN ('accepted', 'rejected') THEN
          clean_item := old_item || jsonb_build_object('status', requested_status, 'respondedAt', NOW());
        ELSIF old_item->>'status' = 'pending' AND is_sender AND requested_status = 'canceled' THEN
          clean_item := old_item || jsonb_build_object('status', 'canceled', 'respondedAt', NOW());
        END IF;
        merged_requests := merged_requests || jsonb_build_array(clean_item);
      END IF;
    ELSE
      merged_requests := merged_requests || jsonb_build_array(old_item);
    END IF;
  END LOOP;

  FOR new_item IN SELECT value FROM jsonb_array_elements(p_friend_requests) LOOP
    IF NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(current_state.friend_requests) AS items(item)
      WHERE item->>'id' = new_item->>'id'
    ) AND COALESCE(new_item->>'senderProfileId' = caller_id::text, FALSE)
      AND char_length(COALESCE(new_item->>'id', '')) BETWEEN 1 AND 120 THEN
      SELECT * INTO receiver_profile
      FROM public.profiles
      WHERE id::text = new_item->>'receiverProfileId'
        OR public.normalize_profile_handle(handle) = public.normalize_profile_handle(new_item->>'receiverHandle')
      LIMIT 1;

      IF receiver_profile.id IS NOT NULL AND receiver_profile.id <> caller_id THEN
        clean_item := (new_item - 'respondedAt') || jsonb_build_object(
          'senderProfileId', caller_id,
          'senderName', caller_profile.name,
          'senderHandle', '@' || caller_handle,
          'senderGoal', caller_profile.goal,
          'receiverProfileId', receiver_profile.id,
          'receiverName', receiver_profile.name,
          'receiverHandle', '@' || public.normalize_profile_handle(receiver_profile.handle),
          'receiverGoal', receiver_profile.goal,
          'status', 'pending',
          'createdAt', NOW()
        );
        merged_requests := merged_requests || jsonb_build_array(clean_item);
      END IF;
    END IF;
  END LOOP;

  merged_chats := current_state.chat_events;
  FOR new_item IN SELECT value FROM jsonb_array_elements(p_chat_events) LOOP
    IF NOT EXISTS (
      SELECT 1 FROM jsonb_array_elements(current_state.chat_events) AS items(item)
      WHERE item->>'id' = new_item->>'id'
    ) AND COALESCE(new_item->>'senderProfileId' = caller_id::text, FALSE)
      AND char_length(COALESCE(new_item->>'id', '')) BETWEEN 1 AND 120
      AND char_length(COALESCE(new_item->>'text', '')) <= 5000
      AND char_length(COALESCE(new_item->>'attachmentDataUrl', '')) <= 4000000 THEN
      SELECT * INTO receiver_profile
      FROM public.profiles
      WHERE public.normalize_profile_handle(handle) = public.normalize_profile_handle(new_item->>'receiverHandle')
      LIMIT 1;

      IF receiver_profile.id IS NOT NULL AND receiver_profile.id <> caller_id
        AND (
          char_length(COALESCE(new_item->>'text', '')) > 0
          OR char_length(COALESCE(new_item->>'attachmentDataUrl', '')) > 0
          OR char_length(COALESCE(new_item->>'attachmentName', '')) > 0
        ) THEN
        clean_item := new_item || jsonb_build_object(
          'senderProfileId', caller_id,
          'senderName', caller_profile.name,
          'senderHandle', '@' || caller_handle,
          'receiverHandle', '@' || public.normalize_profile_handle(receiver_profile.handle),
          'createdAt', NOW()
        );
        merged_chats := merged_chats || jsonb_build_array(clean_item);
      END IF;
    END IF;
  END LOOP;

  SELECT COALESCE(jsonb_agg(item ORDER BY created_at DESC), '[]'::jsonb)
  INTO merged_posts
  FROM (
    SELECT item, item->>'createdAt' AS created_at
    FROM jsonb_array_elements(merged_posts) AS items(item)
    ORDER BY item->>'createdAt' DESC
    LIMIT 500
  ) AS limited;

  SELECT COALESCE(jsonb_agg(item ORDER BY created_at DESC), '[]'::jsonb)
  INTO merged_stories
  FROM (
    SELECT item, item->>'createdAt' AS created_at
    FROM jsonb_array_elements(merged_stories) AS items(item)
    ORDER BY item->>'createdAt' DESC
    LIMIT 500
  ) AS limited;

  SELECT COALESCE(jsonb_agg(item ORDER BY created_at DESC), '[]'::jsonb)
  INTO merged_requests
  FROM (
    SELECT item, item->>'createdAt' AS created_at
    FROM jsonb_array_elements(merged_requests) AS items(item)
    ORDER BY item->>'createdAt' DESC
    LIMIT 500
  ) AS limited;

  SELECT COALESCE(jsonb_agg(item ORDER BY created_at ASC), '[]'::jsonb)
  INTO merged_chats
  FROM (
    SELECT item, item->>'createdAt' AS created_at
    FROM jsonb_array_elements(merged_chats) AS items(item)
    ORDER BY item->>'createdAt' DESC
    LIMIT 1000
  ) AS limited;

  UPDATE public.social_global_state
  SET feed_posts = merged_posts,
    stories = merged_stories,
    friend_requests = merged_requests,
    chat_events = merged_chats,
    updated_by = caller_id
  WHERE id = TRUE;
END;
$$;

REVOKE ALL ON FUNCTION public.social_author_matches(JSONB, UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.social_request_involves_user(JSONB, UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.social_content_is_visible(JSONB, JSONB, UUID, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.social_merge_likes(JSONB, JSONB, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.social_merge_comments(JSONB, JSONB, TEXT, TEXT) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_social_global_state() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.sync_social_global_state(JSONB, JSONB, JSONB, JSONB) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_social_global_state() TO authenticated;
GRANT EXECUTE ON FUNCTION public.sync_social_global_state(JSONB, JSONB, JSONB, JSONB) TO authenticated;

DROP POLICY IF EXISTS "Authenticated can read social global state" ON public.social_global_state;
DROP POLICY IF EXISTS "Authenticated can insert social global state" ON public.social_global_state;
DROP POLICY IF EXISTS "Authenticated can update social global state" ON public.social_global_state;
REVOKE SELECT, INSERT, UPDATE ON public.social_global_state FROM authenticated;
