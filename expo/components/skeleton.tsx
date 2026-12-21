import { View } from "react-native";

/** The shape of rows that are still loading. */
export function SkeletonRows({ rows = 4 }: { rows?: number }) {
  return (
    <View className="gap-item" accessibilityLabel="Carregando">
      <View className="h-[64px] w-2/3 rounded-control bg-muted" />
      {Array.from({ length: rows }, (_, index) => (
        <View key={index} className="h-[72px] rounded-card bg-muted" />
      ))}
    </View>
  );
}
