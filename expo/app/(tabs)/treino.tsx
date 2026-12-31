import { useState } from "react";
import { ScrollView, View } from "react-native";

import { Chip } from "@/components/chip";
import { LoadError } from "@/components/load-error";
import { SkeletonRows } from "@/components/skeleton";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { getWorkoutPlan } from "@/lib/api.gen";
import { useTabScreenContentStyle } from "@/lib/tab-screen";
import { useLoad } from "@/lib/use-load";

export default function WorkoutScreen() {
  const contentStyle = useTabScreenContentStyle();
  const { state, retry } = useLoad(getWorkoutPlan);
  const [dayId, setDayId] = useState<string | null>(null);

  const plan = state.status === "ready" ? state.data : null;
  const day = plan?.days.find((d) => d.id === dayId) ?? plan?.days[0];

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={contentStyle}>
      <Text variant="title">Treino</Text>
      {state.status === "loading" ? (
        <View className="mt-group">
          <SkeletonRows />
        </View>
      ) : null}
      {state.status === "error" || state.status === "unavailable" ? (
        <LoadError what="seu treino" unavailable={state.status === "unavailable"} onRetry={retry} />
      ) : null}
      {plan && day ? (
        <>
          <Text className="mt-inline text-muted-foreground">
            {plan.name} · {plan.daysPerWeek} dias por semana
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="-mx-margin mt-group"
            contentContainerStyle={{ gap: 8, paddingHorizontal: 20 }}
          >
            {plan.days.map((d) => (
              <Chip key={d.id} label={d.dayName} selected={d.id === day.id} onPress={() => setDayId(d.id)} />
            ))}
          </ScrollView>

          <View className="mt-group">
            <Text variant="subtitle">{day.focus}</Text>
            <Text variant="caption">
              {day.exercises.length} exercícios · cerca de {day.estimatedMinutes} min
            </Text>
          </View>

          <Card className="mt-item px-inset">
            {day.exercises.map((exercise, index) => (
              <View
                key={`${exercise.id}-${index}`}
                className={`min-h-[64px] flex-row items-center gap-item py-stack ${index > 0 ? "border-t-hairline border-border" : ""}`}
              >
                <View className="flex-1">
                  <Text className="font-semibold">{exercise.name}</Text>
                  <Text variant="caption">
                    {exercise.muscleGroup}
                    {exercise.restSeconds > 0 ? ` · descanso ${exercise.restSeconds}s` : ""}
                  </Text>
                </View>
                <Text className="font-semibold text-primary" style={{ fontVariant: ["tabular-nums"] }}>
                  {exercise.sets} × {exercise.reps}
                </Text>
              </View>
            ))}
          </Card>
        </>
      ) : null}
    </ScrollView>
  );
}
