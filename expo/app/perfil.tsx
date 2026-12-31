import { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useAccountGate } from "@/components/account-gate";
import { ProfileForm } from "@/components/profile-form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useToast } from "@/components/ui/Toast";
import { useAccount } from "@/lib/account";
import { deleteAccount, saveMe } from "@/lib/api.gen";
import { level } from "@/lib/fitness";
import { readable } from "@/lib/layout";
import { signOut } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

export default function ProfileScreen() {
  const gate = useAccountGate();
  const insets = useSafeAreaInsets();
  const toast = useToast();
  const { me, setMe } = useAccount();
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  if (gate) return gate;
  if (!me) return null;

  const remove = async () => {
    setDeleting(true);
    setProblem(null);
    try {
      await deleteAccount();
      await signOut();
    } catch {
      setProblem("Não foi possível excluir a conta. Tente de novo.");
      setDeleting(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        contentInsetAdjustmentBehavior="automatic"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          ...readable,
          paddingTop: space.inset,
          paddingBottom: insets.bottom + space.group,
          paddingHorizontal: space.margin,
          gap: space.group,
        }}
      >
        <View>
          <Text variant="title">{me.name}</Text>
          <Text className="text-muted-foreground">
            @{me.handle} · {me.email}
          </Text>
          <Text className="mt-inline font-semibold text-primary">
            {level(me.points).name} · {me.points} pontos
          </Text>
        </View>

        <ProfileForm
          initial={me}
          submitLabel="Salvar alterações"
          onSubmit={async (input) => {
            setMe(await saveMe(input));
            toast.show({ message: "Perfil atualizado" });
          }}
        />

        <View className="gap-stack">
          <Button variant="tinted" onPress={() => void signOut()}>
            Sair da conta
          </Button>
          {confirming ? (
            <View className="gap-stack rounded-card bg-card p-inset">
              <Text className="text-[15px]">
                Excluir a conta apaga para sempre seu perfil, pesos, corridas e pontos, no app e no site.
              </Text>
              {problem ? <Text className="text-[15px] text-destructive">{problem}</Text> : null}
              <Pressable
                accessibilityRole="button"
                onPress={remove}
                disabled={deleting}
                className="min-h-[44px] items-center justify-center rounded-control bg-destructive px-4 active:opacity-80"
              >
                <Text className="font-semibold text-destructive-foreground">{deleting ? "Excluindo…" : "Excluir para sempre"}</Text>
              </Pressable>
              <Button variant="ghost" onPress={() => setConfirming(false)} disabled={deleting}>
                Cancelar
              </Button>
            </View>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => setConfirming(true)}
              className="min-h-[44px] items-center justify-center rounded-control px-4 active:bg-secondary"
            >
              <Text className="text-destructive">Excluir minha conta</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
