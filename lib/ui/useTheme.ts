"use client";

import { useSyncExternalStore } from "react";

import {
  currentTheme,
  currentThemePreference,
  setThemePreference,
  subscribeTheme,
  type Theme,
  type ThemePreference,
} from "./theme";

const onServer = () => "dark" as const;

export function useTheme(): {
  preference: ThemePreference;
  theme: Theme;
  setPreference: (preference: ThemePreference) => void;
} {
  const preference = useSyncExternalStore<ThemePreference>(subscribeTheme, currentThemePreference, onServer);
  const theme = useSyncExternalStore<Theme>(subscribeTheme, currentTheme, onServer);
  return { preference, theme, setPreference: setThemePreference };
}
