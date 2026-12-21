import { useState } from "react";
import { View } from "react-native";

import { Chip } from "@/components/chip";
import { DateField, Stepper } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import type { Me } from "@/lib/account";
import type { SaveMeInput } from "@/lib/api.gen";
import { fromIsoDate, GOALS, type GoalId, MUSCLE_GROUPS, parseNumber, toIsoDate } from "@/lib/fitness";

interface ProfileFormProps {
  initial: Me | null;
  submitLabel: string;
  onSubmit: (input: SaveMeInput) => Promise<void>;
}

export function ProfileForm({ initial, submitLabel, onSubmit }: ProfileFormProps) {
  const [name, setName] = useState(initial?.name ?? "");
  const [birthdate, setBirthdate] = useState(() => fromIsoDate(initial?.birthdate ?? null) ?? new Date(2000, 0, 1));
  const [weight, setWeight] = useState(initial?.weightKg ? String(initial.weightKg).replace(".", ",") : "");
  const [height, setHeight] = useState(initial?.heightCm ? String(initial.heightCm) : "");
  const [goal, setGoal] = useState<GoalId>(GOALS.find((g) => g.id === initial?.goal)?.id ?? "maintain");
  const [muscles, setMuscles] = useState<string[]>(initial?.muscleGroups ?? []);
  const [frequency, setFrequency] = useState(initial?.trainingFrequency ?? 3);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const weightKg = parseNumber(weight);
    const heightCm = parseNumber(height);
    if (name.trim().length < 2) return setProblem("Escreva seu nome.");
    if (weightKg === null || weightKg < 20 || weightKg > 400) return setProblem("Informe o peso em kg, entre 20 e 400.");
    if (heightCm === null || heightCm < 80 || heightCm > 250) return setProblem("Informe a altura em cm, entre 80 e 250.");
    if (birthdate.getTime() > Date.now()) return setProblem("A data de nascimento não pode ser no futuro.");
    setProblem(null);
    setSaving(true);
    try {
      await onSubmit({
        name: name.trim(),
        birthdate: toIsoDate(birthdate),
        weightKg,
        heightCm,
        goal,
        muscleGroups: muscles,
        trainingFrequency: frequency,
      });
    } catch {
      setProblem("Não foi possível salvar seus dados. Tente de novo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <View className="gap-group">
      <View className="gap-item">
        <View className="gap-stack">
          <Text variant="caption">Nome</Text>
          <Input value={name} onChangeText={setName} placeholder="Como você se chama" autoComplete="name" textContentType="name" />
        </View>
        <DateField label="Nascimento" value={birthdate} onChange={setBirthdate} />
        <View className="flex-row gap-item">
          <View className="flex-1 gap-stack">
            <Text variant="caption">Peso (kg)</Text>
            <Input value={weight} onChangeText={setWeight} placeholder="70,5" keyboardType="decimal-pad" />
          </View>
          <View className="flex-1 gap-stack">
            <Text variant="caption">Altura (cm)</Text>
            <Input value={height} onChangeText={setHeight} placeholder="170" keyboardType="number-pad" />
          </View>
        </View>
      </View>

      <View className="gap-item">
        <Text variant="subtitle">Objetivo</Text>
        <View className="flex-row flex-wrap gap-stack">
          {GOALS.map((option) => (
            <Chip key={option.id} label={option.label} selected={goal === option.id} onPress={() => setGoal(option.id)} />
          ))}
        </View>
      </View>

      <View className="gap-item">
        <Text variant="subtitle">Grupos musculares</Text>
        <View className="flex-row flex-wrap gap-stack">
          {MUSCLE_GROUPS.map((group) => {
            const selected = muscles.includes(group.id);
            return (
              <Chip
                key={group.id}
                label={group.label}
                selected={selected}
                onPress={() => setMuscles((prev) => (selected ? prev.filter((id) => id !== group.id) : [...prev, group.id]))}
              />
            );
          })}
        </View>
      </View>

      <Stepper
        label="Treinos por semana"
        value={frequency}
        min={1}
        max={7}
        onChange={setFrequency}
        format={(value) => `${value}x`}
      />

      <View className="gap-stack">
        {problem ? <Text className="text-[15px] text-destructive">{problem}</Text> : null}
        <Button onPress={submit} disabled={saving} className={saving ? "opacity-60" : undefined}>
          {saving ? "Salvando…" : submitLabel}
        </Button>
      </View>
    </View>
  );
}
