import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { Me, PROFILE_COLUMNS, toMe } from "@/lib/api-schemas/fitness";

export const Route = createFileRoute("/api/public/me")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getMe",
        output: Me,
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase.from("profiles").select(PROFILE_COLUMNS).eq("id", userId).maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Profile not found");
          return toMe(data);
        },
      }),
    ),
  },
});
