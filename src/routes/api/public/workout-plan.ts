import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { GoalId, WorkoutPlan } from "@/lib/api-schemas/fitness";
import { generateWorkoutPlan } from "@/lib/workoutGenerator";

export const Route = createFileRoute("/api/public/workout-plan")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getWorkoutPlan",
        output: WorkoutPlan,
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase.from("profiles").select("name, goal").eq("id", userId).maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Profile not found");
          const goal = GoalId.safeParse(data.goal);
          // Same generator the website uses, so both show the same plan for a goal.
          return generateWorkoutPlan({ name: data.name, goal: goal.success ? goal.data : "maintain" } as Parameters<
            typeof generateWorkoutPlan
          >[0]);
        },
      }),
    ),
  },
});
