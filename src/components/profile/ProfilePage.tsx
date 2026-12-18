import { ChangeEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useProfile } from '@/hooks/useProfile';
import { useAuth } from '@/hooks/useAuth';
import { GOALS, MUSCLE_GROUPS } from '@/types/user';
import {
  Calendar,
  Camera,
  Clock,
  Dumbbell,
  Globe,
  Images,
  Lock,
  MessageSquareText,
  Play,
  Ruler,
  Scale,
  Target,
  Trophy,
  TrendingUp,
} from 'lucide-react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Skeleton } from '@/components/ui/skeleton';
import { MusicPlayer } from '@/components/workout/MusicPlayer';
import { Button } from '@/components/ui/button';
import { useNavigate } from '@/lib/router-compat';
import { EditProfileModal } from './EditProfileModal';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import { AppearanceSettings } from '@/components/theme/AppearanceSettings';
import { toast } from 'sonner';
import {
  SOCIAL_GLOBAL_FEED_STORAGE_KEY,
  SOCIAL_GLOBAL_STORIES_STORAGE_KEY,
  SOCIAL_HUB_STORAGE_PREFIX,
  SOCIAL_PROFILE_STORAGE_PREFIX,
} from '@/lib/storageKeys';
import { normalizeHandle, toHandle } from '@/lib/handleUtils';
import { SocialContentVisibility, SocialFeedPost, SocialState, SocialStory } from '@/types/social';
import { supabase } from '@/integrations/supabase/client';
import { disableSocialGlobalState, isSocialGlobalStateAvailable } from '@/lib/socialSyncCapability';

interface ProfileSocialInfo {
  phrase: string;
  message: string;
  profilePhotoDataUrl: string;
  accountVisibility: SocialContentVisibility;
}

interface ProfilePhotoDraft {
  imageDataUrl: string;
  positionX: number;
  positionY: number;
  zoom: number;
}

const EMPTY_PROFILE_SOCIAL: ProfileSocialInfo = {
  phrase: '',
  message: '',
  profilePhotoDataUrl: '',
  accountVisibility: 'public',
};

const MAX_IMAGE_SIZE = 1080;
const PROFILE_PHOTO_OUTPUT_SIZE = 720;
const PROFILE_PHOTO_ZOOM_MIN = 1;
const PROFILE_PHOTO_ZOOM_MAX = 3;
const GLOBAL_FEED_POST_LIMIT = 500;
const GLOBAL_STORY_LIMIT = 500;
const STORY_DURATION_HOURS = 24;
const SOCIAL_GLOBAL_STATE_ID = true;
const resolveContentVisibility = (value: unknown): SocialContentVisibility =>
  value === 'private' ? 'private' : 'public';

const isMissingSocialGlobalStateError = (
  error: { code?: string; message?: string; details?: string } | null | undefined
) => {
  if (!error) return false;
  if (error.code === 'PGRST205') return true;
  const combinedText = `${error.message || ''} ${error.details || ''}`.toLowerCase();
  return combinedText.includes('social_global_state') && (
    combinedText.includes('not found') || combinedText.includes('could not find')
  );
};

const createId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
const formatDateTime = (isoDate: string) => {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('pt-BR');
};
const isStoryActive = (story: SocialStory) => new Date(story.expiresAt).getTime() > Date.now();

const sanitizeStories = (stories: SocialStory[]) =>
  stories
    .filter((story) => story?.id && story.imageDataUrl && isStoryActive(story))
    .map((story) => ({
      ...story,
      authorProfileId: typeof story.authorProfileId === 'string' ? story.authorProfileId : undefined,
      visibility: resolveContentVisibility(story.visibility),
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, GLOBAL_STORY_LIMIT);

const sanitizePosts = (posts: SocialFeedPost[]) =>
  posts
    .filter((post) => post?.id && post.imageDataUrl && post.authorHandle)
    .map((post) => ({
      ...post,
      authorProfileId: typeof post.authorProfileId === 'string' ? post.authorProfileId : undefined,
      visibility: resolveContentVisibility(post.visibility),
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, GLOBAL_FEED_POST_LIMIT);

const parsePosts = (value: string | null) => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as SocialFeedPost[];
    return Array.isArray(parsed) ? sanitizePosts(parsed) : [];
  } catch {
    return [];
  }
};

const parseStories = (value: string | null) => {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value) as SocialStory[];
    return Array.isArray(parsed) ? sanitizeStories(parsed) : [];
  } catch {
    return [];
  }
};

const parseProfileSocial = (value: string | null): ProfileSocialInfo => {
  if (!value) return EMPTY_PROFILE_SOCIAL;
  try {
    const parsed = JSON.parse(value) as Partial<ProfileSocialInfo>;
    return {
      phrase: (parsed.phrase?.toString() || (parsed as { bio?: string }).bio || '').toString(),
      message: parsed.message?.toString() || '',
      profilePhotoDataUrl: parsed.profilePhotoDataUrl?.toString() || '',
      accountVisibility: resolveContentVisibility(
        parsed.accountVisibility || (parsed as { visibility?: unknown }).visibility
      ),
    };
  } catch {
    return EMPTY_PROFILE_SOCIAL;
  }
};

const parseFollowingCount = (value: string | null) => {
  if (!value) return 0;
  try {
    const parsed = JSON.parse(value) as Partial<SocialState>;
    return Array.isArray(parsed.friends) ? parsed.friends.length : 0;
  } catch {
    return 0;
  }
};

const convertImageToDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const maxDimension = Math.max(image.width, image.height);
        const scale = maxDimension > MAX_IMAGE_SIZE ? MAX_IMAGE_SIZE / maxDimension : 1;
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const context = canvas.getContext('2d');
        if (!context) {
          resolve(String(reader.result));
          return;
        }

        context.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };

      image.onerror = () => reject(new Error('Erro ao processar imagem.'));
      image.src = String(reader.result);
    };

    reader.onerror = () => reject(new Error('Erro ao ler imagem.'));
    reader.readAsDataURL(file);
  });

const cropProfilePhotoDataUrl = (
  imageDataUrl: string,
  positionX: number,
  positionY: number,
  zoom: number
): Promise<string> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const safeZoom = Math.min(PROFILE_PHOTO_ZOOM_MAX, Math.max(PROFILE_PHOTO_ZOOM_MIN, zoom || 1));
      const clampedPositionX = Math.min(100, Math.max(0, positionX));
      const clampedPositionY = Math.min(100, Math.max(0, positionY));

      const minDimension = Math.max(1, Math.min(image.width, image.height));
      const cropSize = Math.max(1, minDimension / safeZoom);
      const maxOffsetX = Math.max(0, image.width - cropSize);
      const maxOffsetY = Math.max(0, image.height - cropSize);
      const sourceX = (clampedPositionX / 100) * maxOffsetX;
      const sourceY = (clampedPositionY / 100) * maxOffsetY;

      const canvas = document.createElement('canvas');
      canvas.width = PROFILE_PHOTO_OUTPUT_SIZE;
      canvas.height = PROFILE_PHOTO_OUTPUT_SIZE;
      const context = canvas.getContext('2d');
      if (!context) {
        resolve(imageDataUrl);
        return;
      }

      context.drawImage(
        image,
        sourceX,
        sourceY,
        cropSize,
        cropSize,
        0,
        0,
        PROFILE_PHOTO_OUTPUT_SIZE,
        PROFILE_PHOTO_OUTPUT_SIZE
      );
      resolve(canvas.toDataURL('image/jpeg', 0.88));
    };
    image.onerror = () => reject(new Error('Erro ao aplicar recorte da foto.'));
    image.src = imageDataUrl;
  });

export function ProfilePage() {
  const { profile, runSessions, loading } = useProfile();
  const { signOut } = useAuth();
  const navigate = useNavigate();

  const [globalPosts, setGlobalPosts] = useState<SocialFeedPost[]>([]);
  const [globalStories, setGlobalStories] = useState<SocialStory[]>([]);
  const [followingCount, setFollowingCount] = useState(0);
  const [phrase, setPhrase] = useState('');
  const [message, setMessage] = useState('');
  const [profilePhotoDataUrl, setProfilePhotoDataUrl] = useState('');
  const [accountVisibility, setAccountVisibility] = useState<SocialContentVisibility>('public');
  const [photoCaption, setPhotoCaption] = useState('');
  const [storyCaption, setStoryCaption] = useState('');
  const [activeStoryId, setActiveStoryId] = useState('');
  const [publishingMode, setPublishingMode] = useState<'post' | 'story' | null>(null);
  const [profilePhotoDraft, setProfilePhotoDraft] = useState<ProfilePhotoDraft | null>(null);
  const [isProfilePhotoEditorOpen, setIsProfilePhotoEditorOpen] = useState(false);
  const [isSavingProfilePhoto, setIsSavingProfilePhoto] = useState(false);
  const [socialMediaLoaded, setSocialMediaLoaded] = useState(false);

  const profilePhotoInputRef = useRef<HTMLInputElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const storyInputRef = useRef<HTMLInputElement | null>(null);

  const profileHandle = useMemo(
    () => profile?.handle || toHandle(profile?.name || profile?.email || 'fit.user'),
    [profile?.email, profile?.handle, profile?.name]
  );
  const normalizedProfileHandle = useMemo(() => normalizeHandle(profileHandle), [profileHandle]);
  const socialHubStorageKey = useMemo(
    () => (profile ? `${SOCIAL_HUB_STORAGE_PREFIX}${profile.id}` : ''),
    [profile]
  );
  const socialProfileStorageKey = useMemo(
    () => (profile ? `${SOCIAL_PROFILE_STORAGE_PREFIX}${profile.id}` : ''),
    [profile]
  );

  useEffect(() => {
    if (!profile) {
      setSocialMediaLoaded(false);
      return;
    }

    setGlobalPosts(parsePosts(window.localStorage.getItem(SOCIAL_GLOBAL_FEED_STORAGE_KEY)));
    setGlobalStories(parseStories(window.localStorage.getItem(SOCIAL_GLOBAL_STORIES_STORAGE_KEY)));
    setFollowingCount(parseFollowingCount(window.localStorage.getItem(socialHubStorageKey)));

    const socialInfo = parseProfileSocial(window.localStorage.getItem(socialProfileStorageKey));
    setPhrase(socialInfo.phrase);
    setMessage(socialInfo.message);
    setProfilePhotoDataUrl(socialInfo.profilePhotoDataUrl);
    setAccountVisibility(socialInfo.accountVisibility);
    setSocialMediaLoaded(true);
  }, [profile, socialHubStorageKey, socialProfileStorageKey]);

  useEffect(() => {
    if (!profile) return;

    const handleStorage = (event: StorageEvent) => {
      if (event.key === SOCIAL_GLOBAL_FEED_STORAGE_KEY) {
        setGlobalPosts(parsePosts(event.newValue));
      }
      if (event.key === SOCIAL_GLOBAL_STORIES_STORAGE_KEY) {
        setGlobalStories(parseStories(event.newValue));
      }
      if (event.key === socialHubStorageKey) {
        setFollowingCount(parseFollowingCount(event.newValue));
      }
      if (event.key === socialProfileStorageKey) {
        const socialInfo = parseProfileSocial(event.newValue);
        setPhrase(socialInfo.phrase);
        setMessage(socialInfo.message);
        setProfilePhotoDataUrl(socialInfo.profilePhotoDataUrl);
        setAccountVisibility(socialInfo.accountVisibility);
      }
    };

    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, [profile, socialHubStorageKey, socialProfileStorageKey]);

  useEffect(() => {
    if (!socialMediaLoaded) return;
    window.localStorage.setItem(
      SOCIAL_GLOBAL_FEED_STORAGE_KEY,
      JSON.stringify(globalPosts.slice(0, GLOBAL_FEED_POST_LIMIT))
    );
  }, [globalPosts, socialMediaLoaded]);

  useEffect(() => {
    if (!socialMediaLoaded) return;
    window.localStorage.setItem(
      SOCIAL_GLOBAL_STORIES_STORAGE_KEY,
      JSON.stringify(sanitizeStories(globalStories))
    );
  }, [globalStories, socialMediaLoaded]);

  const myPosts = useMemo(
    () =>
      globalPosts.filter(
        (post) => normalizeHandle(post.authorHandle) === normalizedProfileHandle
      ),
    [globalPosts, normalizedProfileHandle]
  );

  const myStories = useMemo(
    () =>
      sanitizeStories(globalStories).filter(
        (story) => normalizeHandle(story.authorHandle) === normalizedProfileHandle
      ),
    [globalStories, normalizedProfileHandle]
  );

  const activeStory = useMemo(
    () => myStories.find((story) => story.id === activeStoryId) ?? null,
    [myStories, activeStoryId]
  );

  useEffect(() => {
    if (!activeStoryId) return;
    if (!myStories.some((story) => story.id === activeStoryId)) {
      setActiveStoryId('');
    }
  }, [activeStoryId, myStories]);

  if (loading) {
    return (
      <div className="pb-24 md:pb-8 space-y-6">
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!profile) return null;

  const goalInfo = GOALS.find((g) => g.id === profile.goal);
  const totalDistance = runSessions.reduce((acc, run) => acc + run.distance, 0);
  const totalTime = runSessions.reduce((acc, run) => acc + run.duration, 0);

  const formatDuration = (seconds: number): string => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}min`;
    }
    return `${minutes}min`;
  };

  const selectedMuscleLabels =
    profile.muscle_groups
      ?.map((id) => MUSCLE_GROUPS.find((m) => m.id === id)?.label)
      .filter(Boolean)
      .join(', ') || 'Nao definido';

  const handleLogout = async () => {
    await signOut();
    navigate('/');
  };

  const saveSocialProfile = (overrides?: Partial<ProfileSocialInfo>, showToast = true) => {
    const payload: ProfileSocialInfo = {
      phrase: (overrides?.phrase ?? phrase).trim(),
      message: (overrides?.message ?? message).trim(),
      profilePhotoDataUrl: overrides?.profilePhotoDataUrl ?? profilePhotoDataUrl,
      accountVisibility: resolveContentVisibility(overrides?.accountVisibility ?? accountVisibility),
    };
    window.localStorage.setItem(socialProfileStorageKey, JSON.stringify(payload));
    if (showToast) {
      toast.success('Perfil social atualizado.');
    }
  };

  const handleAccountVisibilityChange = (nextVisibility: SocialContentVisibility) => {
    if (nextVisibility === accountVisibility) return;

    setAccountVisibility(nextVisibility);
    saveSocialProfile({ accountVisibility: nextVisibility }, false);

    const nextPosts = sanitizePosts(
      globalPosts.map((post) => {
        const isMyPost = normalizeHandle(post.authorHandle || post.authorName) === normalizedProfileHandle;
        if (!isMyPost) return post;
        return {
          ...post,
          authorProfileId: profile.id,
          visibility: nextVisibility,
        };
      })
    );

    const nextStories = sanitizeStories(
      globalStories.map((story) => {
        const isMyStory = normalizeHandle(story.authorHandle || story.authorName) === normalizedProfileHandle;
        if (!isMyStory) return story;
        return {
          ...story,
          authorProfileId: profile.id,
          visibility: nextVisibility,
        };
      })
    );

    setGlobalPosts(nextPosts);
    setGlobalStories(nextStories);
    void syncGlobalSnapshotToSupabase(nextPosts, nextStories);

    toast.success(
      nextVisibility === 'private'
        ? 'Conta privada ativada. Seus posts e stories agora aparecem apenas para quem segue voce.'
        : 'Conta publica ativada. Seus posts e stories agora aparecem para todos.'
    );
  };

  const syncGlobalSnapshotToSupabase = async (
    nextPosts: SocialFeedPost[],
    nextStories: SocialStory[]
  ) => {
    if (!isSocialGlobalStateAvailable()) return;

    try {
      const { data, error } = await supabase
        .from('social_global_state')
        .select('friend_requests, chat_events')
        .eq('id', SOCIAL_GLOBAL_STATE_ID)
        .maybeSingle();

      if (error) {
        if (isMissingSocialGlobalStateError(error)) {
          disableSocialGlobalState();
          return;
        }
        console.error('Erro ao carregar snapshot social global no perfil:', error);
      }

      const friendRequests = Array.isArray(data?.friend_requests) ? data.friend_requests : [];
      const chatEvents = Array.isArray(data?.chat_events) ? data.chat_events : [];

      const { error: upsertError } = await (supabase
        .from('social_global_state') as any)
        .upsert(
          {
            id: SOCIAL_GLOBAL_STATE_ID,
            feed_posts: sanitizePosts(nextPosts),
            stories: sanitizeStories(nextStories),
            friend_requests: friendRequests,
            chat_events: chatEvents,
            updated_by: profile.id,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );

      if (upsertError) {
        if (isMissingSocialGlobalStateError(upsertError)) {
          disableSocialGlobalState();
          return;
        }
        console.error('Erro ao salvar snapshot social global no perfil:', upsertError);
      }
    } catch (error) {
      console.error('Erro ao sincronizar snapshot social do perfil:', error);
    }
  };

  const closeProfilePhotoEditor = () => {
    if (isSavingProfilePhoto) return;
    setIsProfilePhotoEditorOpen(false);
    setProfilePhotoDraft(null);
  };

  const handleSaveProfilePhotoDraft = async () => {
    if (!profilePhotoDraft || isSavingProfilePhoto) return;

    setIsSavingProfilePhoto(true);
    try {
      const croppedImageDataUrl = await cropProfilePhotoDataUrl(
        profilePhotoDraft.imageDataUrl,
        profilePhotoDraft.positionX,
        profilePhotoDraft.positionY,
        profilePhotoDraft.zoom
      );
      setProfilePhotoDataUrl(croppedImageDataUrl);
      saveSocialProfile({ profilePhotoDataUrl: croppedImageDataUrl }, false);
      setIsProfilePhotoEditorOpen(false);
      setProfilePhotoDraft(null);
      toast.success('Foto de perfil atualizada.');
    } catch (error) {
      console.error('Erro ao atualizar foto de perfil:', error);
      toast.error('Nao foi possivel atualizar a foto de perfil.');
    } finally {
      setIsSavingProfilePhoto(false);
    }
  };

  const handleProfilePhotoSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Selecione uma imagem valida para a foto de perfil.');
      return;
    }

    try {
      const imageDataUrl = await convertImageToDataUrl(file);
      setProfilePhotoDraft({
        imageDataUrl,
        positionX: 50,
        positionY: 50,
        zoom: 1,
      });
      setIsProfilePhotoEditorOpen(true);
    } catch (error) {
      console.error('Erro ao atualizar foto de perfil:', error);
      toast.error('Nao foi possivel atualizar a foto de perfil.');
    }
  };

  const publishProfileMedia = async (file: File, mode: 'post' | 'story') => {
    if (!file.type.startsWith('image/')) {
      toast.error('Selecione uma imagem valida.');
      return;
    }

    setPublishingMode(mode);
    try {
      const imageDataUrl = await convertImageToDataUrl(file);
      const now = new Date();

      if (mode === 'post') {
        const nextPost: SocialFeedPost = {
          id: createId(),
          authorProfileId: profile.id,
          authorName: profile.name,
          authorHandle: profileHandle,
          caption: photoCaption.trim() || 'Novo registro no perfil.',
          imageDataUrl,
          createdAt: now.toISOString(),
          visibility: accountVisibility,
          likes: 0,
          likedByHandles: [],
          sharedCount: 0,
          comments: [],
        };
        const nextPosts = sanitizePosts([nextPost, ...globalPosts]);
        setGlobalPosts(nextPosts);
        void syncGlobalSnapshotToSupabase(nextPosts, globalStories);
        setPhotoCaption('');
        toast.success('Foto adicionada ao seu perfil.');
        return;
      }

      const expiresAt = new Date(now.getTime() + STORY_DURATION_HOURS * 60 * 60 * 1000);
      const nextStory: SocialStory = {
        id: createId(),
        authorProfileId: profile.id,
        authorName: profile.name,
        authorHandle: profileHandle,
        caption: storyCaption.trim(),
        imageDataUrl,
        createdAt: now.toISOString(),
        expiresAt: expiresAt.toISOString(),
        visibility: accountVisibility,
        likes: 0,
        likedByHandles: [],
        sharedCount: 0,
      };
      const nextStories = sanitizeStories([nextStory, ...globalStories]);
      setGlobalStories(nextStories);
      void syncGlobalSnapshotToSupabase(globalPosts, nextStories);
      setStoryCaption('');
      setActiveStoryId(nextStory.id);
      toast.success('Story publicada no seu perfil.');
    } catch (error) {
      console.error('Erro ao publicar no perfil:', error);
      toast.error('Nao foi possivel publicar a imagem.');
    } finally {
      setPublishingMode(null);
    }
  };

  const handlePhotoSelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await publishProfileMedia(file, 'post');
  };

  const handleStorySelected = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    await publishProfileMedia(file, 'story');
  };

  return (
    <div className="pb-24 md:pb-8">
      <div className="mb-6">
        <h1 className="text-2xl md:text-3xl font-bold">
          <span className="gradient-text">Perfil</span>
        </h1>
        <p className="text-muted-foreground mt-1">Seu espaco pessoal e social no SouFit</p>
      </div>

      <div className="glass-card mb-6 overflow-hidden border border-border/70">
        <div className="bg-gradient-to-r from-orange-300/20 via-rose-300/15 to-amber-300/20 p-6">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-4">
              <div className="rounded-full bg-gradient-to-br from-orange-400 via-rose-400 to-amber-400 p-1">
                {profilePhotoDataUrl ? (
                  <img
                    src={profilePhotoDataUrl}
                    alt={`Foto de perfil de ${profile.name}`}
                    className="h-20 w-20 rounded-full border border-border/50 bg-background object-cover"
                  />
                ) : (
                  <div className="flex h-20 w-20 items-center justify-center rounded-full bg-background text-2xl font-bold">
                    {profile.name.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <div>
                <h2 className="text-2xl font-bold leading-none">{profile.name}</h2>
                <p className="mt-2 text-sm text-muted-foreground">{profileHandle}</p>
                <p className="text-xs text-muted-foreground">{profile.email}</p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-3 py-1 text-sm">
                    <Trophy className="h-4 w-4 text-primary" />
                    <span className="font-medium">{profile.points} pontos</span>
                  </div>
                  {profile.profile_type === 'client' && (
                    <>
                      <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-3 py-1 text-sm">
                        <Dumbbell className="h-4 w-4 text-primary" />
                        <span className="font-medium">
                          Personal {profile.has_personal_package ? 'ativo' : 'inativo'}
                        </span>
                      </div>
                      <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-3 py-1 text-sm">
                        <Lock className="h-4 w-4 text-primary" />
                        <span className="font-medium">
                          Nutri {profile.has_nutritionist_package ? 'ativo' : 'inativo'}
                        </span>
                      </div>
                    </>
                  )}
                  {profile.profile_type !== 'client' && (
                    <div className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/70 px-3 py-1 text-sm">
                      <Lock className="h-4 w-4 text-primary" />
                      <span className="font-medium">
                        Mensalidade profissional {profile.professional_subscription_active ? 'ativa' : 'pendente'}
                      </span>
                    </div>
                  )}
                  <EditProfileModal />
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  className="mt-2"
                  onClick={() => profilePhotoInputRef.current?.click()}
                >
                  <Camera className="h-4 w-4" />
                  Alterar foto de perfil
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2">
                <p className="text-lg font-bold">{myPosts.length}</p>
                <p className="text-xs text-muted-foreground">Posts</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2">
                <p className="text-lg font-bold">{myStories.length}</p>
                <p className="text-xs text-muted-foreground">Stories</p>
              </div>
              <div className="rounded-lg border border-border/60 bg-background/70 px-3 py-2">
                <p className="text-lg font-bold">{followingCount}</p>
                <p className="text-xs text-muted-foreground">Seguindo</p>
              </div>
            </div>
          </div>

          {(phrase || message) && (
            <div className="mt-4 space-y-2 rounded-lg border border-border/60 bg-background/70 p-3">
              {!!phrase && <p className="text-sm font-medium">{phrase}</p>}
              {!!message && <p className="text-sm text-muted-foreground whitespace-pre-wrap">{message}</p>}
            </div>
          )}
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3 rounded-lg bg-secondary/30 p-3">
              <Calendar className="h-5 w-5 text-info" />
              <div>
                <p className="text-xs text-muted-foreground">Idade</p>
                <p className="font-medium">{profile.age} anos</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-secondary/30 p-3">
              <Ruler className="h-5 w-5 text-primary" />
              <div>
                <p className="text-xs text-muted-foreground">Altura</p>
                <p className="font-medium">{profile.height} cm</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-secondary/30 p-3">
              <Scale className="h-5 w-5 text-success" />
              <div>
                <p className="text-xs text-muted-foreground">Peso</p>
                <p className="font-medium">{profile.weight} kg</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-lg bg-secondary/30 p-3">
              <Target className="h-5 w-5 text-warning" />
              <div>
                <p className="text-xs text-muted-foreground">Objetivo</p>
                <p className="font-medium">
                  {goalInfo?.icon} {goalInfo?.label}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-border/70 bg-background/60 p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold">Privacidade da conta</p>
                <p className="text-xs text-muted-foreground">
                  Privado: apenas quem segue voce ve seus posts e stories no feed.
                </p>
              </div>
              <div className="flex items-center gap-1 rounded-full border border-border/70 bg-card/60 p-1">
                <Button
                  type="button"
                  size="sm"
                  variant={accountVisibility === 'public' ? 'default' : 'ghost'}
                  className="rounded-full"
                  onClick={() => handleAccountVisibilityChange('public')}
                >
                  <Globe className="h-4 w-4" />
                  Publico
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant={accountVisibility === 'private' ? 'default' : 'ghost'}
                  className="rounded-full"
                  onClick={() => handleAccountVisibilityChange('private')}
                >
                  <Lock className="h-4 w-4" />
                  Privado
                </Button>
              </div>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-bio">Frase do perfil</Label>
              <Textarea
                id="profile-bio"
                rows={2}
                value={phrase}
                onChange={(event) => setPhrase(event.target.value)}
                placeholder="Ex: constancia diaria, sem atalhos."
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="profile-message">Mensagem sobre voce</Label>
              <Textarea
                id="profile-message"
                rows={2}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="Conte um pouco sobre sua jornada fitness."
              />
            </div>
          </div>

          <Button type="button" variant="outline" onClick={() => saveSocialProfile()}>
            <MessageSquareText className="h-4 w-4" />
            Salvar perfil social
          </Button>

          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="profile-photo-caption">Legenda da foto</Label>
              <Input
                id="profile-photo-caption"
                value={photoCaption}
                onChange={(event) => setPhotoCaption(event.target.value)}
                placeholder="Ex: treino concluido hoje"
              />
              <Button
                type="button"
                variant="energy"
                className="w-full"
                disabled={publishingMode !== null}
                onClick={() => photoInputRef.current?.click()}
              >
                <Images className="h-4 w-4" />
                {publishingMode === 'post' ? 'Publicando foto...' : 'Adicionar foto ao perfil'}
              </Button>
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-story-caption">Legenda do story</Label>
              <Input
                id="profile-story-caption"
                value={storyCaption}
                onChange={(event) => setStoryCaption(event.target.value)}
                placeholder="Ex: cardio finalizado"
              />
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="energy"
                  className="flex-1"
                  disabled={publishingMode !== null}
                  onClick={() => storyInputRef.current?.click()}
                >
                  <Camera className="h-4 w-4" />
                  {publishingMode === 'story' ? 'Publicando...' : 'Adicionar story'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={() => setActiveStoryId(myStories[0]?.id || '')}
                  disabled={!myStories.length}
                >
                  <Play className="h-4 w-4" />
                  Ver meu story
                </Button>
              </div>
            </div>
          </div>

          <input
            ref={profilePhotoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleProfilePhotoSelected}
          />
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handlePhotoSelected}
          />
          <input
            ref={storyInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleStorySelected}
          />

          <div className="space-y-2">
            <p className="text-sm font-semibold">Minhas fotos</p>
            {!myPosts.length && (
              <p className="text-sm text-muted-foreground">
                Nenhuma foto publicada ainda. Use o botao acima para adicionar.
              </p>
            )}
            {!!myPosts.length && (
              <div className="grid grid-cols-3 gap-2">
                {myPosts.slice(0, 12).map((post) => (
                  <img
                    key={post.id}
                    src={post.imageDataUrl}
                    alt={`Foto de ${profile.name}`}
                    className="aspect-square w-full rounded-md border border-border/70 bg-background/70 object-contain"
                  />
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <AppearanceSettings />

      <div className="glass-card p-6 mb-6">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <Dumbbell className="w-5 h-5 text-primary" />
          Preferencias de treino
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex items-center gap-3 p-3 bg-secondary/30 rounded-lg">
            <Dumbbell className="w-5 h-5 text-primary" />
            <div>
              <p className="text-xs text-muted-foreground">Grupos musculares</p>
              <p className="font-medium text-sm">{selectedMuscleLabels}</p>
            </div>
          </div>
          <div className="flex items-center gap-3 p-3 bg-secondary/30 rounded-lg">
            <Clock className="w-5 h-5 text-success" />
            <div>
              <p className="text-xs text-muted-foreground">Frequencia semanal</p>
              <p className="font-medium">{profile.training_frequency}x por semana</p>
            </div>
          </div>
        </div>
      </div>

      <div className="stat-card mb-6">
        <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
          <TrendingUp className="w-5 h-5 text-primary" />
          Resumo de atividades
        </h3>
        <div className="grid grid-cols-3 gap-4">
          <div className="text-center">
            <p className="text-2xl font-bold gradient-text">{runSessions.length}</p>
            <p className="text-sm text-muted-foreground">Corridas</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold gradient-text">{totalDistance.toFixed(1)}</p>
            <p className="text-sm text-muted-foreground">km total</p>
          </div>
          <div className="text-center">
            <p className="text-2xl font-bold gradient-text">{formatDuration(totalTime)}</p>
            <p className="text-sm text-muted-foreground">Tempo</p>
          </div>
        </div>
      </div>

      <div className="mb-6">
        <MusicPlayer />
      </div>

      <div className="text-center space-y-4">
        <p className="text-sm text-muted-foreground">
          Membro desde {format(new Date(profile.created_at || new Date()), "MMMM 'de' yyyy", { locale: ptBR })}
        </p>
        <Button variant="outline" onClick={handleLogout}>
          Sair da conta
        </Button>
      </div>

      <Dialog open={isProfilePhotoEditorOpen} onOpenChange={(open) => !open && closeProfilePhotoEditor()}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Ajustar foto de perfil</DialogTitle>
            <DialogDescription>
              Ajuste enquadramento e zoom antes de salvar.
            </DialogDescription>
          </DialogHeader>

          {profilePhotoDraft && (
            <div className="space-y-5">
              <div className="mx-auto h-56 w-56 overflow-hidden rounded-full border border-border/70 bg-black/20">
                <img
                  src={profilePhotoDraft.imageDataUrl}
                  alt="Pre-visualizacao da foto de perfil"
                  className="h-full w-full object-cover transition-transform duration-150"
                  style={{
                    objectPosition: `${profilePhotoDraft.positionX}% ${profilePhotoDraft.positionY}%`,
                    transform: `scale(${profilePhotoDraft.zoom})`,
                  }}
                />
              </div>

              <div className="space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Horizontal</span>
                    <span>{Math.round(profilePhotoDraft.positionX)}%</span>
                  </div>
                  <Slider
                    min={0}
                    max={100}
                    step={1}
                    value={[profilePhotoDraft.positionX]}
                    onValueChange={(value) =>
                      setProfilePhotoDraft((previous) =>
                        previous
                          ? { ...previous, positionX: value[0] ?? previous.positionX }
                          : previous
                      )
                    }
                    disabled={isSavingProfilePhoto}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Vertical</span>
                    <span>{Math.round(profilePhotoDraft.positionY)}%</span>
                  </div>
                  <Slider
                    min={0}
                    max={100}
                    step={1}
                    value={[profilePhotoDraft.positionY]}
                    onValueChange={(value) =>
                      setProfilePhotoDraft((previous) =>
                        previous
                          ? { ...previous, positionY: value[0] ?? previous.positionY }
                          : previous
                      )
                    }
                    disabled={isSavingProfilePhoto}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <span>Zoom</span>
                    <span>{profilePhotoDraft.zoom.toFixed(2)}x</span>
                  </div>
                  <Slider
                    min={PROFILE_PHOTO_ZOOM_MIN}
                    max={PROFILE_PHOTO_ZOOM_MAX}
                    step={0.01}
                    value={[profilePhotoDraft.zoom]}
                    onValueChange={(value) =>
                      setProfilePhotoDraft((previous) =>
                        previous
                          ? { ...previous, zoom: value[0] ?? previous.zoom }
                          : previous
                      )
                    }
                    disabled={isSavingProfilePhoto}
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={closeProfilePhotoEditor}
                  disabled={isSavingProfilePhoto}
                >
                  Cancelar
                </Button>
                <Button
                  type="button"
                  variant="energy"
                  onClick={handleSaveProfilePhotoDraft}
                  disabled={isSavingProfilePhoto}
                >
                  {isSavingProfilePhoto ? 'Salvando...' : 'Salvar foto'}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(activeStory)} onOpenChange={(open) => !open && setActiveStoryId('')}>
        <DialogContent className="max-w-sm overflow-hidden p-0">
          {activeStory && (
            <div className="relative">
              <img
                src={activeStory.imageDataUrl}
                alt={`Story de ${activeStory.authorName}`}
                className="h-[72vh] w-full bg-black/55 object-contain"
              />
              <div className="absolute inset-x-0 top-0 bg-gradient-to-b from-black/80 to-transparent p-4 text-white">
                <p className="font-semibold">{activeStory.authorName}</p>
                <p className="text-xs">{formatDateTime(activeStory.createdAt)}</p>
              </div>
              {!!activeStory.caption && (
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-4 text-white">
                  <p className="text-sm">{activeStory.caption}</p>
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
