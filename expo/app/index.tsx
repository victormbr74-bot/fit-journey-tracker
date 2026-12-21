import { Image } from "expo-image";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/Text";

export default function WelcomeScreen() {
  const insets = useSafeAreaInsets();

  return (
    <View
      className="flex-1 items-center justify-center bg-background px-margin"
      style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
    >
      <Image
        source={require("../assets/logo.png")}
        accessibilityLabel="Logo SouFIT"
        contentFit="cover"
        style={{ width: 120, height: 120, borderRadius: 28 }}
      />
      <Text variant="title" className="mt-group text-center">
        SouFIT
      </Text>
      <Text className="mt-stack text-center text-muted-foreground">
        Treino, dieta e corrida na mesma conta do site.
      </Text>
    </View>
  );
}
