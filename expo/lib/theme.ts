import { DarkTheme, DefaultTheme, type Theme } from "expo-router";
import { colorScheme, useColorScheme } from "nativewind";
import { type ColorValue, DynamicColorIOS, Platform, StyleSheet } from "react-native";

export { innerRadius, radius } from "./radius";

// Spacing steps in pt; the same names as the Tailwind spacing tokens.
export const space = { inline: 4, stack: 8, item: 12, inset: 16, margin: 20, group: 32, pause: 48, hero: 96 } as const;

// One device pixel: the width of every separator line (`border-hairline`, `h-hairline` in classes).
export const hairline = StyleSheet.hairlineWidth;

// Hex mirror of the RGB channels in global.css — change a token in both places.
export const palette = {
  light: {
    background: "#f5f6f5",
    foreground: "#0c110e",
    card: "#ffffff",
    cardForeground: "#0c110e",
    primary: "#3a7a00",
    primaryForeground: "#ffffff",
    secondary: "#e6e9e6",
    secondaryForeground: "#0c110e",
    muted: "#e6e9e6",
    mutedForeground: "#555d57",
    destructive: "#d70015",
    destructiveForeground: "#ffffff",
    border: "#dfe3df",
    input: "#e6e9e6",
  },
  dark: {
    background: "#0a0e0b",
    foreground: "#f3f7f2",
    card: "#151b17",
    cardForeground: "#f3f7f2",
    primary: "#b6f23c",
    primaryForeground: "#0c1400",
    secondary: "#212923",
    secondaryForeground: "#f3f7f2",
    muted: "#212923",
    mutedForeground: "#9aa59c",
    destructive: "#ff453a",
    destructiveForeground: "#000000",
    border: "#2b342d",
    input: "#212923",
  },
} as const;

export type ColorScheme = keyof typeof palette;
export type ThemeColors = (typeof palette)[ColorScheme];

// NativeWind's store is what `dark:` utilities read, so hook colors and utilities cannot disagree.
export function useAppColorScheme(): ColorScheme {
  return useColorScheme().colorScheme === "dark" ? "dark" : "light";
}

export function useThemeColors(): ThemeColors {
  return palette[useAppColorScheme()];
}

/**
 * A color with a light and a dark value, for style props on every platform (`DynamicColorIOS` throws on Android).
 *
 * iOS swaps it natively when the appearance changes. Android and web return the value for the scheme at the time
 * of the call, so call it while rendering a component that re-renders on a scheme change (one using `useThemeColors`).
 */
export function dynamicColor(light: string, dark: string): ColorValue {
  if (Platform.OS === "ios") return DynamicColorIOS({ light, dark });
  return colorScheme.get() === "dark" ? dark : light;
}

function navigationTheme(scheme: ColorScheme, base: Theme): Theme {
  const colors = palette[scheme];
  return {
    ...base,
    colors: {
      primary: colors.primary,
      background: colors.background,
      card: colors.card,
      text: colors.foreground,
      border: colors.border,
      notification: colors.destructive,
    },
  };
}

export const navigationThemes: Record<ColorScheme, Theme> = {
  light: navigationTheme("light", DefaultTheme),
  dark: navigationTheme("dark", DarkTheme),
};
