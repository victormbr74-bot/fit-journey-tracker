import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { WEIGHT_COLUMNS, WeightEntry, toWeightEntry } from "@/lib/api-schemas/fitness";
import { pointsForWeightEntry } from "@/lib/points";

export const Route = createFileRoute("/api/public/weights")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listWeights",
        output: z.object({ weights: z.array(WeightEntry) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("weight_history")
            .select(WEIGHT_COLUMNS)
            .eq("user_id", userId)
            .order("recorded_at", { ascending: false })
            .limit(365);
          if (error) throw error;
          return { weights: data.map(toWeightEntry) };
        },
      }),
      apiPost({
        name: "addWeight",
        input: z.object({ weightKg: z.number().min(20).max(400) }),
        output: z.object({ entry: WeightEntry, points: z.number(), pointsEarned: z.number() }),
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("weight_history")
            .insert({ user_id: userId, weight: input.weightKg })
            .select(WEIGHT_COLUMNS)
            .single();
          if (error) throw error;

          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("points")
            .eq("id", userId)
            .maybeSingle();
          if (profileError) throw profileError;

          const pointsEarned = pointsForWeightEntry();
          const points = Number(profile?.points ?? 0) + pointsEarned;
          const { error: updateError } = await supabase
            .from("profiles")
            .update({ weight: input.weightKg, points })
            .eq("id", userId);
          if (updateError) throw updateError;

          return { entry: toWeightEntry(data), points, pointsEarned };
        },
      }),
    ),
  },
});
