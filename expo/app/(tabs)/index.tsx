import { Link } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";

import { LoadError } from "@/components/load-error";
import { Meter } from "@/components/native";
import { SkeletonRows } from "@/components/skeleton";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/account";
import { addWeight, listWeights } from "@/lib/api.gen";
import { bmi, bmiCategory, formatDay, formatNumber, goalLabel, level, parseNumber } from "@/lib/fitness";
import { success } from "@/lib/haptics";
import { symbolProps } from "@/lib/symbols";
import { useTabScreenContentStyle } from "@/lib/tab-screen";
import { useThemeColors } from "@/lib/theme";
import { useLoad } from "@/lib/use-load";

export default function HomeScreen() {
  const { me, setMe } = useAccount();
  const colors = useThemeColors();
  const contentStyle = useTabScreenContentStyle();
  const toast = useToast();
  const { state, retry, setData } = useLoad(listWeights);
  const [weightText, setWeightText] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!me) return null;

  const currentBmi = bmi(me.weightKg, me.heightCm);
  const lvl = level(me.points);
  const firstName = me.name.split(" ")[0];

  const saveWeight = async () => {
    const weightKg = parseNumber(weightText);
    if (weightKg === null || weightKg < 20 || weightKg > 400) {
      setProblem("Informe o peso em kg, entre 20 e 400.");
      return;
    }
    setProblem(null);
    setSaving(true);
    try {
      const result = await addWeight({ weightKg });
      setMe({ ...me, weightKg, points: result.points });
      setData((data) => ({ weights: [result.entry, ...data.weights] }));
      setWeightText("");
      success();
      toast.show({ message: `Peso registrado. +${result.pointsEarned} pontos` });
    } catch {
      setProblem("Não foi possível registrar o peso. Tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={contentStyle}
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-1">
            <Text variant="caption">Olá, {firstName}</Text>
            <Text variant="title">{goalLabel(me.goal)}</Text>
          </View>
          <Link href="/perfil" asChild>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Perfil"
              className="min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-secondary active:opacity-80"
            >
              <SymbolView {...symbolProps("person")} tintColor={colors.foreground} size={22} />
            </Pressable>
          </Link>
        </View>

        <View className="mt-group flex-row items-baseline gap-stack">
          <Text className="text-[64px] font-bold leading-[76px] text-primary" style={{ fontVariant: ["tabular-nums"] }}>
            {me.weightKg ? formatNumber(me.weightKg) : "—"}
          </Text>
          <Text className="text-[22px] font-semibold text-muted-foreground">kg</Text>
        </View>
        <Text className="text-muted-foreground">
          {currentBmi ? `IMC ${formatNumber(currentBmi)} · ${bmiCategory(currentBmi)}` : "Informe peso e altura no perfil para ver o IMC"}
        </Text>

        <Card className="mt-group gap-item p-inset">
          <View className="flex-row items-baseline justify-between">
            <Text variant="subtitle">{lvl.name}</Text>
            <Text className="font-semibold text-primary" style={{ fontVariant: ["tabular-nums"] }}>
              {me.points} pontos
            </Text>
          </View>
          <Meter
            bare
            label="Pontos para o próximo nível"
            value={me.points - lvl.floor}
            max={lvl.next - lvl.floor}
            valueText={`${me.points} de ${lvl.next} pontos`}
          />
          <Text variant="caption">Faltam {Math.max(0, lvl.next - me.points)} pontos para o próximo nível</Text>
        </Card>

        <View className="mt-group gap-item">
          <Text variant="subtitle">Registrar peso de hoje</Text>
          <View className="flex-row gap-item">
            <Input
              className="flex-1"
              value={weightText}
              onChangeText={setWeightText}
              placeholder={me.weightKg ? formatNumber(me.weightKg) : "70,5"}
              keyboardType="decimal-pad"
              accessibilityLabel="Peso em kg"
            />
            <Button onPress={saveWeight} disabled={saving} className={saving ? "opacity-60" : undefined}>
              {saving ? "Salvando…" : "Registrar"}
            </Button>
          </View>
          {problem ? <Text className="text-[15px] text-destructive">{problem}</Text> : null}
        </View>

        <View className="mt-group gap-item">
          <Text variant="subtitle">Histórico de peso</Text>
          {state.status === "loading" ? <SkeletonRows rows={2} /> : null}
          {state.status === "error" || state.status === "unavailable" ? (
            <LoadError what="o histórico de peso" unavailable={state.status === "unavailable"} onRetry={retry} />
          ) : null}
          {state.status === "ready" && state.data.weights.length === 0 ? (
            <Text className="text-muted-foreground">Seus registros de peso aparecem aqui. Registre o primeiro acima.</Text>
          ) : null}
          {state.status === "ready" && state.data.weights.length > 0 ? (
            <Card className="px-inset">
              {state.data.weights.slice(0, 8).map((entry, index) => (
                <View
                  key={entry.id}
                  className={`min-h-[48px] flex-row items-center justify-between ${index > 0 ? "border-t-hairline border-border" : ""}`}
                >
                  <Text className="text-muted-foreground">{formatDay(entry.recordedAt)}</Text>
                  <Text className="font-semibold" style={{ fontVariant: ["tabular-nums"] }}>
                    {formatNumber(entry.weightKg)} kg
                  </Text>
                </View>
              ))}
            </Card>
          ) : null}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
