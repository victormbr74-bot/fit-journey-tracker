import { Link } from "expo-router";
import { ScrollView, View } from "react-native";

import { LoadError } from "@/components/load-error";
import { SkeletonRows } from "@/components/skeleton";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { getDietPlan } from "@/lib/api.gen";
import { useTabScreenContentStyle } from "@/lib/tab-screen";
import { useLoad } from "@/lib/use-load";

function Macro({ label, grams }: { label: string; grams: number }) {
  return (
    <View className="flex-1">
      <Text className="text-[22px] font-bold" style={{ fontVariant: ["tabular-nums"] }}>
        {Math.round(grams)} g
      </Text>
      <Text variant="caption">{label}</Text>
    </View>
  );
}

export default function DietScreen() {
  const contentStyle = useTabScreenContentStyle();
  const { state, retry } = useLoad(getDietPlan);
  const plan = state.status === "ready" ? state.data : null;
  const incomplete = state.status === "error" && state.code === 409;

  return (
    <ScrollView className="flex-1 bg-background" contentInsetAdjustmentBehavior="automatic" contentContainerStyle={contentStyle}>
      <Text variant="title">Dieta</Text>
      {state.status === "loading" ? (
        <View className="mt-group">
          <SkeletonRows />
        </View>
      ) : null}
      {incomplete ? (
        <View className="items-center gap-item py-group">
          <Text className="text-center text-muted-foreground">
            Para calcular sua dieta, complete peso, altura e data de nascimento no perfil.
          </Text>
          <Link href="/perfil" asChild>
            <Button variant="tinted">Completar perfil</Button>
          </Link>
        </View>
      ) : null}
      {!incomplete && (state.status === "error" || state.status === "unavailable") ? (
        <LoadError what="sua dieta" unavailable={state.status === "unavailable"} onRetry={retry} />
      ) : null}
      {plan ? (
        <>
          <Text className="mt-inline text-muted-foreground">{plan.name}</Text>
          <View className="mt-group flex-row items-baseline gap-stack">
            <Text className="text-[56px] font-bold leading-[66px] text-primary" style={{ fontVariant: ["tabular-nums"] }}>
              {Math.round(plan.dailyCalories)}
            </Text>
            <Text className="text-[22px] font-semibold text-muted-foreground">kcal por dia</Text>
          </View>
          <Text className="text-muted-foreground">
            {plan.deficit > 0
              ? `Déficit de ${Math.round(plan.deficit)} kcal sobre seu gasto de ${Math.round(plan.tdee)} kcal`
              : plan.deficit < 0
                ? `Superávit de ${Math.round(-plan.deficit)} kcal sobre seu gasto de ${Math.round(plan.tdee)} kcal`
                : `Igual ao seu gasto diário de ${Math.round(plan.tdee)} kcal`}
          </Text>

          <Card className="mt-group flex-row p-inset">
            <Macro label="Proteínas" grams={plan.proteinGrams} />
            <Macro label="Carboidratos" grams={plan.carbsGrams} />
            <Macro label="Gorduras" grams={plan.fatGrams} />
          </Card>

          {plan.meals.map((meal) => (
            <View key={meal.id} className="mt-group">
              <View className="flex-row items-baseline justify-between">
                <Text variant="subtitle">{meal.name}</Text>
                <Text variant="caption">
                  {meal.time} · {Math.round(meal.totalCalories)} kcal
                </Text>
              </View>
              <Card className="mt-item px-inset">
                {meal.items.map((item, index) => (
                  <View
                    key={`${item.name}-${index}`}
                    className={`min-h-[56px] flex-row items-center gap-item py-stack ${index > 0 ? "border-t-hairline border-border" : ""}`}
                  >
                    <View className="flex-1">
                      <Text className="font-semibold">{item.name}</Text>
                      <Text variant="caption">{item.portion}</Text>
                    </View>
                    <Text className="text-muted-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                      {Math.round(item.calories)} kcal
                    </Text>
                  </View>
                ))}
              </Card>
            </View>
          ))}
        </>
      ) : null}
    </ScrollView>
  );
}
