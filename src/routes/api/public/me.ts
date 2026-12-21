import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiDelete, apiError, apiGet, apiHandlers, apiPut } from "@/lib/api-route";
import { Me, PROFILE_COLUMNS, ProfileInput, ageFromBirthdate, toMe } from "@/lib/api-schemas/fitness";

// The bearer was already verified by the auth binding; this only reads the email claim from it.
function emailFromRequest(request: Request): string | null {
  const token = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const payload = token?.split(".")[1];
  if (!payload) return null;
  try {
    const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { email?: unknown };
    return typeof claims.email === "string" ? claims.email : null;
  } catch {
    return null;
  }
}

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
      apiPut({
        name: "saveMe",
        input: ProfileInput,
        output: Me,
        handler: async ({ input, supabase, userId, request }) => {
          const fields = {
            name: input.name,
            birthdate: input.birthdate,
            age: ageFromBirthdate(input.birthdate),
            weight: input.weightKg,
            height: input.heightCm,
            goal: input.goal,
            muscle_groups: input.muscleGroups,
            training_frequency: input.trainingFrequency,
          };

          const { data: existing, error: readError } = await supabase
            .from("profiles")
            .select("id")
            .eq("id", userId)
            .maybeSingle();
          if (readError) throw readError;

          if (existing) {
            const { data, error } = await supabase
              .from("profiles")
              .update(fields)
              .eq("id", userId)
              .select(PROFILE_COLUMNS)
              .single();
            if (error) throw error;
            return toMe(data);
          }

          const email = emailFromRequest(request);
          if (!email) throw apiError(400, "Account has no email");
          const { data: handle, error: handleError } = await supabase.rpc("reserve_unique_profile_handle", {
            seed_input: input.name,
          });
          if (handleError) throw handleError;
          if (!handle) throw apiError(409, "Could not reserve a handle");

          const { data, error } = await supabase
            .from("profiles")
            .insert({ id: userId, email, handle, ...fields })
            .select(PROFILE_COLUMNS)
            .single();
          if (error) throw error;
          return toMe(data);
        },
      }),
      apiDelete({
        name: "deleteAccount",
        output: z.object({ deleted: z.boolean() }),
        handler: async ({ userId }) => {
          // Privileged step, scoped to the verified caller: removes the account and, by cascade, its own rows.
          const { createAdminClient } = await import("@/lib/migration-auth.server");
          const { error } = await createAdminClient().auth.admin.deleteUser(userId);
          if (error) throw error;
          return { deleted: true };
        },
      }),
    ),
  },
});
