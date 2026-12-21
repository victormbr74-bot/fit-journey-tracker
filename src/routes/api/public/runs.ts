import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod/v4";

import { apiGet, apiHandlers, apiPost } from "@/lib/api-route";
import { RUN_COLUMNS, RoutePoint, Run, toRun } from "@/lib/api-schemas/fitness";
import { pointsForRun } from "@/lib/points";

export const Route = createFileRoute("/api/public/runs")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "listRuns",
        output: z.object({ runs: z.array(Run) }),
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("run_sessions")
            .select(RUN_COLUMNS)
            .eq("user_id", userId)
            .order("recorded_at", { ascending: false })
            .limit(100);
          if (error) throw error;
          return { runs: data.map(toRun) };
        },
      }),
      apiPost({
        name: "addRun",
        input: z.object({
          durationSeconds: z.number().int().min(1).max(86400),
          distanceKm: z.number().min(0).max(500),
          avgSpeedKmh: z.number().min(0).max(60),
          calories: z.number().int().min(0).max(20000),
          route: z.array(RoutePoint).max(5000),
        }),
        output: z.object({ run: Run, points: z.number(), pointsEarned: z.number() }),
        handler: async ({ input, supabase, userId }) => {
          const { data, error } = await supabase
            .from("run_sessions")
            .insert({
              user_id: userId,
              duration: input.durationSeconds,
              distance: input.distanceKm,
              avg_speed: input.avgSpeedKmh,
              calories: input.calories,
              route: input.route,
            })
            .select(RUN_COLUMNS)
            .single();
          if (error) throw error;

          const { data: profile, error: profileError } = await supabase
            .from("profiles")
            .select("points")
            .eq("id", userId)
            .maybeSingle();
          if (profileError) throw profileError;

          const pointsEarned = pointsForRun(input.distanceKm);
          const points = Number(profile?.points ?? 0) + pointsEarned;
          if (pointsEarned > 0) {
            const { error: updateError } = await supabase.from("profiles").update({ points }).eq("id", userId);
            if (updateError) throw updateError;
          }

          return { run: toRun(data), points, pointsEarned };
        },
      }),
    ),
  },
});
