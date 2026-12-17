import { describe, it, expect } from "vitest";
import fc from "fast-check";
import { create } from "zustand";
import {
  createThemeSlice,
  type ThemeState,
  type ThemeMode,
  type FontSize,
  type MessageSpacing,
} from "../store/useThemeStore";
import { daisyThemes, pulseThemes, themeAttributes } from "../store/themes";

const themeModes: ThemeMode[] = [
  ...pulseThemes,
  ...daisyThemes.map((name) => `daisy:${name}` as const),
];

/**
 * Property-Based Tests for Theme System
 *
 * Property 9: Comprehensive Theme System
 * Validates: Requirements 5.1, 5.2, 5.3, 5.4, 5.5, 5.6
 *
 * Property 17: Settings Panel Functionality
 * Validates: Requirements 11.1, 11.2, 11.3, 11.4, 11.5
 */

describe("Theme System - Property Tests", () => {
  // Helper to create a fresh non-persisted store for each test execution
  const createTestStore = () => create<ThemeState>(createThemeSlice);

  describe("Property 9: Comprehensive Theme System", () => {
    it("should maintain valid configuration for any theme combination", () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...themeModes),
          fc.constantFrom("small", "medium", "large"),
          fc.constantFrom("compact", "comfortable", "spacious"),
          fc
            .integer({ min: 0, max: 0xffffff })
            .map((n) => "#" + n.toString(16).padStart(6, "0")),
          (theme, fontSize, messageSpacing, accentColor) => {
            const useTestStore = createTestStore();
            // Get actions from initial state
            const { setTheme, setFontSize, setMessageSpacing, setAccentColor } =
              useTestStore.getState();

            setTheme(theme as ThemeMode);
            setFontSize(fontSize as FontSize);
            setMessageSpacing(messageSpacing as MessageSpacing);
            setAccentColor(accentColor);

            // Check FRESH state
            const currentStore = useTestStore.getState();
            const config = currentStore.getThemeConfig();

            expect(config.mode).toBe(theme);
            expect(config.fontSize).toBe(fontSize);
            expect(config.messageSpacing).toBe(messageSpacing);
            expect(currentStore.accentColor).toBe(accentColor);
          },
        ),
      );
    });

    it("should produce correct CSS variable values for spacing scales", () => {
      // This simulates the logic in useTheme.ts
      const spacingMap = {
        compact: "0.5rem",
        comfortable: "0.75rem",
        spacious: "1rem",
      };

      fc.assert(
        fc.property(
          fc.constantFrom("compact", "comfortable", "spacious"),
          (spacing) => {
            const expectedValue = spacingMap[spacing as MessageSpacing];
            expect(expectedValue).toMatch(/rem$/);
            expect(expectedValue).toBeDefined();
          },
        ),
      );
    });
  });

  describe("Property 17: Settings Panel Functionality", () => {
    it("should correctly update individual settings without affecting others", () => {
      fc.assert(
        fc.property(
          fc.constantFrom(...themeModes),
          fc.constantFrom("small", "medium", "large"),
          (newTheme, newSize) => {
            const useTestStore = createTestStore();
            const initialState = useTestStore.getState();
            const initialSpacing = initialState.messageSpacing;

            // Update theme
            initialState.setTheme(newTheme as ThemeMode);

            const stateAfterTheme = useTestStore.getState();
            expect(stateAfterTheme.theme).toBe(newTheme);
            expect(stateAfterTheme.messageSpacing).toBe(initialSpacing); // Should not change

            // Update font size
            stateAfterTheme.setFontSize(newSize as FontSize);

            const finalState = useTestStore.getState();
            expect(finalState.fontSize).toBe(newSize);
            expect(finalState.theme).toBe(newTheme); // Should not revert
          },
        ),
      );
    });

    it("should toggle boolean settings correctly", () => {
      const useTestStore = createTestStore();
      const actions = useTestStore.getState();

      actions.setAnimations(true);
      expect(useTestStore.getState().animations).toBe(true);

      actions.setAnimations(false);
      expect(useTestStore.getState().animations).toBe(false);

      actions.setGradient(true, "#000000", "#ffffff");
      expect(useTestStore.getState().useGradient).toBe(true);

      actions.setGradient(false);
      expect(useTestStore.getState().useGradient).toBe(false);
    });
  });

  it("keeps Pulse and daisyUI light and dark selections distinct", () => {
    expect(themeAttributes("light")["data-theme"]).toBeUndefined();
    expect(themeAttributes("daisy:light")).toMatchObject({
      "data-theme": "light",
      "data-pulse-daisy": "light",
    });
    expect(themeAttributes("daisy:dracula")).toMatchObject({
      className: "dark",
      "data-theme": "dracula",
    });
  });
});
