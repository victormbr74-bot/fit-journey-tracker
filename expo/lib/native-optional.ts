import { requireOptionalNativeModule } from "expo";
import type * as KeepAwakeModule from "expo-keep-awake";
import type * as LocationModule from "expo-location";
import { Platform } from "react-native";

// Loaded only when the installed app has the native part; a missing one must not crash the app at launch.
export const Location: typeof LocationModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoLocation") ? require("expo-location") : null;

export const KeepAwake: typeof KeepAwakeModule | null =
  Platform.OS === "web" || requireOptionalNativeModule("ExpoKeepAwake") ? require("expo-keep-awake") : null;
