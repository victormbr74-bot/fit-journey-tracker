import { Redirect, router } from "expo-router";
import { KeyboardAvoidingView, Platform, ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ProfileForm } from "@/components/profile-form";
import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { saveMe } from "@/lib/api.gen";
import { readable } from "@/lib/layout";
import { signOut } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

/** First sign-in without a profile yet: the same checklist the website asks for. */
export default function ChecklistScreen() {
  const insets = useSafeAreaInsets();
  const { session, sessionLoading, status, setMe } = useAccount();

  if (!sessionLoading && !session) return <Redirect href="/entrar" />;
  if (status === "ready") return <Redirect href="/" />;

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          ...readable,
          paddingTop: insets.top + space.group,
          paddingBottom: insets.bottom + space.group,
          paddingHorizontal: space.margin,
          gap: space.group,
        }}
      >
        <Text variant="title">Seus dados</Text>
        <ProfileForm
          initial={null}
          submitLabel="Começar"
          onSubmit={async (input) => {
            setMe(await saveMe(input));
            router.replace("/");
          }}
        />
        <Button variant="ghost" onPress={() => void signOut()}>
          Sair
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
