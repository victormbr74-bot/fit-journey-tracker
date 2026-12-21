import { createFileRoute } from "@tanstack/react-router";

import { apiError, apiGet, apiHandlers } from "@/lib/api-route";
import { DietPlan, GoalId } from "@/lib/api-schemas/fitness";
import { generateDietPlan } from "@/lib/dietGenerator";

export const Route = createFileRoute("/api/public/diet-plan")({
  server: {
    handlers: apiHandlers(
      apiGet({
        name: "getDietPlan",
        output: DietPlan,
        handler: async ({ supabase, userId }) => {
          const { data, error } = await supabase
            .from("profiles")
            .select("weight, height, age, goal")
            .eq("id", userId)
            .maybeSingle();
          if (error) throw error;
          if (!data) throw apiError(404, "Profile not found");
          if (!data.weight || !data.height || !data.age) throw apiError(409, "Profile incomplete");
          const goal = GoalId.safeParse(data.goal);
          // Same generator the website uses, so both show the same plan for the same profile.
          return generateDietPlan({
            weight: Number(data.weight),
            height: Number(data.height),
            age: Number(data.age),
            goal: goal.success ? goal.data : "maintain",
          });
        },
      }),
    ),
  },
});
