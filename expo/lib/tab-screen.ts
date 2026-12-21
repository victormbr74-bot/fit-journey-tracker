import { Platform } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useTabBarClearance } from "@/components/floating-tab-bar";
import { readable } from "@/lib/layout";
import { space } from "@/lib/theme";

/** Padding for the scroll content of a tab screen: the native iPhone tab bar insets the content itself. */
export function useTabScreenContentStyle() {
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  return {
    ...readable,
    paddingTop: (Platform.OS === "ios" ? 0 : insets.top) + space.inset,
    paddingBottom: clearance + space.group,
    paddingHorizontal: space.margin,
  };
}
