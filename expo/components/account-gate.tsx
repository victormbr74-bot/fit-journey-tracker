import { Redirect } from "expo-router";
import type { ReactElement } from "react";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LoadError } from "@/components/load-error";
import { SkeletonRows } from "@/components/skeleton";
import { useAccount } from "@/lib/account";
import { space } from "@/lib/theme";

/** What to show in place of the signed-in screens, or null when the account and its profile are ready. */
export function useAccountGate(): ReactElement | null {
  const { session, sessionLoading, status, reload } = useAccount();
  const insets = useSafeAreaInsets();

  if (!sessionLoading && !session) return <Redirect href="/entrar" />;
  if (status === "ready") return null;
  if (!sessionLoading && status === "missing") return <Redirect href="/dados" />;

  return (
    <View className="flex-1 bg-background px-margin" style={{ paddingTop: insets.top + space.group }}>
      {status === "error" || status === "unavailable" ? (
        <LoadError what="sua conta" unavailable={status === "unavailable"} onRetry={reload} />
      ) : (
        <SkeletonRows />
      )}
    </View>
  );
}
