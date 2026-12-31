import { NativeTabs } from "expo-router/native-tabs";

import { useAccountGate } from "@/components/account-gate";
import { usePlatformTabsOptions } from "@/components/native";
import { tabs } from "@/lib/tabs";
import { useThemeColors } from "@/lib/theme";

export default function TabsLayout() {
  const gate = useAccountGate();
  const platform = usePlatformTabsOptions();
  const colors = useThemeColors();
  if (gate) return gate;

  return (
    <NativeTabs {...platform} tintColor={colors.primary} indicatorColor={colors.secondary} labelVisibilityMode="labeled">
      {tabs.map((tab) => (
        <NativeTabs.Trigger key={tab.name} name={tab.name}>
          <NativeTabs.Trigger.Icon sf={tab.sf} md={tab.md} />
          <NativeTabs.Trigger.Label>{tab.title}</NativeTabs.Trigger.Label>
        </NativeTabs.Trigger>
      ))}
    </NativeTabs>
  );
}
