import { Image } from "expo-image";
import { Redirect } from "expo-router";
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { SegmentedControl } from "@/components/native";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Text } from "@/components/ui/Text";
import { useAccount } from "@/lib/account";
import { readable } from "@/lib/layout";
import { signIn, signUp } from "@/lib/supabase-auth";
import { space } from "@/lib/theme";

type Mode = "entrar" | "criar";

function messageFor(error: unknown, mode: Mode): string {
  const text = error instanceof Error ? error.message.toLowerCase() : "";
  if (text.includes("invalid login")) return "Email ou senha incorretos.";
  if (text.includes("not confirmed")) return "Confirme seu email pelo link que enviamos antes de entrar.";
  if (text.includes("already registered")) return "Este email já tem conta. Use Entrar.";
  if (text.includes("password")) return "Escolha outra senha: ela é fraca ou já apareceu em vazamentos.";
  return mode === "entrar" ? "Não foi possível entrar. Tente de novo." : "Não foi possível criar a conta. Tente de novo.";
}

export default function SignInScreen() {
  const insets = useSafeAreaInsets();
  const { session, sessionLoading } = useAccount();
  const [mode, setMode] = useState<Mode>("entrar");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!sessionLoading && session) return <Redirect href="/" />;

  const submit = async () => {
    const address = email.trim().toLowerCase();
    setNotice(null);
    if (!/^\S+@\S+\.\S+$/.test(address)) return setProblem("Informe um email válido.");
    if (password.length < 6) return setProblem("A senha precisa ter pelo menos 6 caracteres.");
    setProblem(null);
    setBusy(true);
    try {
      if (mode === "entrar") {
        await signIn(address, password);
      } else {
        await signUp(address, password);
        setNotice("Conta criada. Se pedirmos confirmação, abra o link enviado ao seu email e depois entre.");
        setMode("entrar");
      }
    } catch (error) {
      setProblem(messageFor(error, mode));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : "height"}>
      <ScrollView
        className="flex-1 bg-background"
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          ...readable,
          flexGrow: 1,
          justifyContent: "center",
          paddingTop: insets.top + space.group,
          paddingBottom: insets.bottom + space.group,
          paddingHorizontal: space.margin,
        }}
      >
        <View className="items-center">
          <Image
            source={require("../assets/logo.png")}
            accessibilityLabel="Logo SouFIT"
            contentFit="cover"
            style={{ width: 96, height: 96, borderRadius: 22 }}
          />
          <Text variant="title" className="mt-item">
            SouFIT
          </Text>
          <Text className="mt-inline text-center text-muted-foreground">Use a mesma conta do site.</Text>
        </View>

        <View className="mt-group gap-item">
          <SegmentedControl
            options={[
              { label: "Entrar", value: "entrar" },
              { label: "Criar conta", value: "criar" },
            ]}
            value={mode}
            onChange={(next) => {
              setMode(next);
              setProblem(null);
            }}
          />
          <Input
            value={email}
            onChangeText={setEmail}
            placeholder="Email"
            accessibilityLabel="Email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            textContentType="emailAddress"
          />
          <Input
            value={password}
            onChangeText={setPassword}
            placeholder="Senha"
            accessibilityLabel="Senha"
            secureTextEntry
            autoComplete={mode === "entrar" ? "current-password" : "new-password"}
            textContentType={mode === "entrar" ? "password" : "newPassword"}
            onSubmitEditing={submit}
          />
          {problem ? <Text className="text-[15px] text-destructive">{problem}</Text> : null}
          {notice ? <Text className="text-[15px] text-muted-foreground">{notice}</Text> : null}
          <Button onPress={submit} disabled={busy} className={busy ? "opacity-60" : undefined}>
            {busy ? "Aguarde…" : mode === "entrar" ? "Entrar" : "Criar conta"}
          </Button>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
