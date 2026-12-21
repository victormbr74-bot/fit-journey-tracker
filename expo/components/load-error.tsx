import { View } from "react-native";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";

export function LoadError({ what, unavailable, onRetry }: { what: string; unavailable?: boolean; onRetry: () => void }) {
  return (
    <View className="items-center gap-item py-group">
      <Text className="text-center text-muted-foreground">
        {unavailable ? "Sem conexão com o servidor agora." : `Não foi possível carregar ${what}.`}
      </Text>
      <Button variant="tinted" onPress={onRetry}>
        Tentar de novo
      </Button>
    </View>
  );
}
