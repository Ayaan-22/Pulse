import { create, type StateCreator } from "zustand";
import { persist } from "zustand/middleware";
import { pulseThemes, themeAttributes, type ThemeMode } from "./themes";

export type { ThemeMode } from "./themes";
export type FontSize = "small" | "medium" | "large";
export type MessageSpacing = "compact" | "comfortable" | "spacious";

export const DEFAULT_ACCENT_SETTING = "#5865f2";

interface CustomColors {
  primary: string;
  secondary: string;
  background: string;
  surface: string;
}

interface ThemeConfig {
  mode: ThemeMode;
  customColors?: CustomColors;
  fontSize: FontSize;
  messageSpacing: MessageSpacing;
  animations: boolean;
}

export interface ThemeState {
  // Core theme settings
  theme: ThemeMode;
  fontSize: FontSize;
  messageSpacing: MessageSpacing;
  animations: boolean;

  // Color customization
  accentColor: string;
  useGradient: boolean;
  gradientFrom: string;
  gradientTo: string;
  customColors?: CustomColors;

  // Per-chat customization
  chatAccent: Record<string, string>; // conversationId -> hex
  chatThemes: Record<string, ThemeMode>; // conversationId -> theme

  // Actions
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  setFontSize: (size: FontSize) => void;
  setMessageSpacing: (spacing: MessageSpacing) => void;
  setAnimations: (enabled: boolean) => void;
  setAccentColor: (color: string) => void;
  setGradient: (use: boolean, from?: string, to?: string) => void;
  setCustomColors: (colors: CustomColors | null) => void;
  setChatAccent: (conversationId: string, color: string | null) => void;
  setChatTheme: (conversationId: string, theme: ThemeMode | null) => void;
  getThemeConfig: () => ThemeConfig;
  applyThemeConfig: (config: ThemeConfig) => void;
}

export const createThemeSlice: StateCreator<ThemeState> = (set, get) => ({
  // Default values
  theme: "daisy:cupcake",
  fontSize: "medium",
  messageSpacing: "comfortable",
  animations: true,
  accentColor: DEFAULT_ACCENT_SETTING,
  useGradient: false,
  gradientFrom: "#5865f2",
  gradientTo: "#8b5cf6",
  customColors: undefined,
  chatAccent: {},
  chatThemes: {},

  // Theme actions
  toggleTheme: () =>
    set((state) => {
      const currentIndex = pulseThemes.findIndex(
        (theme) => theme === state.theme,
      );
      const nextTheme =
        currentIndex < 0
          ? themeAttributes(state.theme).className === "light"
            ? "dark"
            : "light"
          : pulseThemes[(currentIndex + 1) % pulseThemes.length];
      return { theme: nextTheme };
    }),

  setTheme: (theme) => set({ theme }),

  setFontSize: (fontSize) => set({ fontSize }),

  setMessageSpacing: (messageSpacing) => set({ messageSpacing }),

  setAnimations: (animations) => set({ animations }),

  setAccentColor: (accentColor) => set({ accentColor }),

  setGradient: (useGradient, gradientFrom, gradientTo) =>
    set((state) => ({
      useGradient,
      gradientFrom: gradientFrom ?? state.gradientFrom,
      gradientTo: gradientTo ?? state.gradientTo,
    })),

  setCustomColors: (customColors) =>
    set({ customColors: customColors || undefined }),

  setChatAccent: (conversationId, color) =>
    set((state) => {
      const chatAccent = { ...state.chatAccent };
      if (color) {
        chatAccent[conversationId] = color;
      } else {
        delete chatAccent[conversationId];
      }
      return { chatAccent };
    }),

  setChatTheme: (conversationId, theme) =>
    set((state) => {
      const chatThemes = { ...state.chatThemes };
      if (theme) {
        chatThemes[conversationId] = theme;
      } else {
        delete chatThemes[conversationId];
      }
      return { chatThemes };
    }),

  getThemeConfig: () => {
    const state = get();
    return {
      mode: state.theme,
      customColors: state.customColors,
      fontSize: state.fontSize,
      messageSpacing: state.messageSpacing,
      animations: state.animations,
    };
  },

  applyThemeConfig: (config) =>
    set({
      theme: config.mode,
      customColors: config.customColors,
      fontSize: config.fontSize,
      messageSpacing: config.messageSpacing,
      animations: config.animations,
    }),
});

export const useThemeStore = create<ThemeState>()(
  persist(createThemeSlice, {
    name: "theme-storage",
    version: 2, // Increment version for migration
  }),
);
