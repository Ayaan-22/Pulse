import daisyui from "daisyui";

/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  darkMode: ["selector", ":is(.dark, .midnight, .darker)"],
  daisyui: {
    themes: true,
    darkTheme: false,
    themeRoot: ":where(:root)",
    base: false,
    utils: false,
    prefix: "dui-",
    logs: false,
  },
  theme: {
    extend: {
      // Design System Colors
      colors: {
        // Brand Colors
        primary: {
          50: "var(--color-primary-50)",
          100: "var(--color-primary-100)",
          200: "var(--color-primary-200)",
          300: "var(--color-primary-300)",
          400: "var(--color-primary-400)",
          500: "var(--color-primary-500)",
          600: "var(--color-primary-600)",
          700: "var(--color-primary-700)",
          800: "var(--color-primary-800)",
          900: "var(--color-primary-900)",
          DEFAULT: "var(--color-primary-500)",
        },
        secondary: {
          50: "var(--color-secondary-50)",
          100: "var(--color-secondary-100)",
          200: "var(--color-secondary-200)",
          300: "var(--color-secondary-300)",
          400: "var(--color-secondary-400)",
          500: "var(--color-secondary-500)",
          600: "var(--color-secondary-600)",
          700: "var(--color-secondary-700)",
          800: "var(--color-secondary-800)",
          900: "var(--color-secondary-900)",
          DEFAULT: "var(--color-secondary-500)",
        },
        // Semantic Colors
        success: {
          50: "var(--color-success-50)",
          100: "var(--color-success-100)",
          200: "var(--color-success-200)",
          300: "var(--color-success-300)",
          400: "var(--color-success-400)",
          500: "var(--color-success-500)",
          600: "var(--color-success-600)",
          700: "var(--color-success-700)",
          800: "var(--color-success-800)",
          900: "var(--color-success-900)",
          DEFAULT: "var(--color-success-500)",
        },
        warning: {
          50: "var(--color-warning-50)",
          100: "var(--color-warning-100)",
          200: "var(--color-warning-200)",
          300: "var(--color-warning-300)",
          400: "var(--color-warning-400)",
          500: "var(--color-warning-500)",
          600: "var(--color-warning-600)",
          700: "var(--color-warning-700)",
          800: "var(--color-warning-800)",
          900: "var(--color-warning-900)",
          DEFAULT: "var(--color-warning-500)",
        },
        error: {
          50: "var(--color-error-50)",
          100: "var(--color-error-100)",
          200: "var(--color-error-200)",
          300: "var(--color-error-300)",
          400: "var(--color-error-400)",
          500: "var(--color-error-500)",
          600: "var(--color-error-600)",
          700: "var(--color-error-700)",
          800: "var(--color-error-800)",
          900: "var(--color-error-900)",
          DEFAULT: "var(--color-error-500)",
        },
        info: {
          50: "var(--color-info-50)",
          100: "var(--color-info-100)",
          200: "var(--color-info-200)",
          300: "var(--color-info-300)",
          400: "var(--color-info-400)",
          500: "var(--color-info-500)",
          600: "var(--color-info-600)",
          700: "var(--color-info-700)",
          800: "var(--color-info-800)",
          900: "var(--color-info-900)",
          DEFAULT: "var(--color-info-500)",
        },
        // Theme-aware colors
        background: "var(--color-background)",
        surface: "var(--color-surface)",
        "surface-variant": "var(--color-surface-variant)",
        "surface-hover": "var(--color-surface-hover)",
        "surface-active": "var(--color-surface-active)",
        border: "var(--color-border)",
        "border-variant": "var(--color-border-variant)",
        "text-primary": "var(--color-text-primary)",
        "text-secondary": "var(--color-text-secondary)",
        "text-tertiary": "var(--color-text-tertiary)",
        "text-inverse": "var(--color-text-inverse)",
        // Message Bubbles (Semantic)
        "bubble-sent": {
          DEFAULT: "var(--bubble-sent-bg)",
          text: "var(--bubble-sent-text)",
        },
        "bubble-received": {
          DEFAULT: "var(--bubble-received-bg)",
          text: "var(--bubble-received-text)",
        },
        // Legacy support
        accent: "var(--color-accent, var(--color-primary-500))",
      },
      // Typography Scale
      fontSize: {
        caption: ["0.75rem", { lineHeight: "1.4" }], // 12px
        body: ["0.875rem", { lineHeight: "1.4" }], // 14px
        "body-large": ["1rem", { lineHeight: "1.4" }], // 16px
        subtitle: ["1.125rem", { lineHeight: "1.4" }], // 18px
        title: ["1.25rem", { lineHeight: "1.2" }], // 20px
        heading: ["1.5rem", { lineHeight: "1.2" }], // 24px
      },
      // Spacing System (8px grid)
      spacing: {
        0.5: "0.125rem", // 2px
        1: "0.25rem", // 4px
        1.5: "0.375rem", // 6px
        2: "0.5rem", // 8px
        3: "0.75rem", // 12px
        4: "1rem", // 16px
        5: "1.25rem", // 20px
        6: "1.5rem", // 24px
        8: "2rem", // 32px
        10: "2.5rem", // 40px
        12: "3rem", // 48px
        16: "4rem", // 64px
      },
      // Elevation and Shadows
      boxShadow: {
        "elevation-1": "0 1px 3px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.24)",
        "elevation-2": "0 3px 6px rgba(0,0,0,0.16), 0 3px 6px rgba(0,0,0,0.23)",
        "elevation-3":
          "0 10px 20px rgba(0,0,0,0.19), 0 6px 6px rgba(0,0,0,0.23)",
        "elevation-4":
          "0 14px 28px rgba(0,0,0,0.25), 0 10px 10px rgba(0,0,0,0.22)",
        "elevation-1-dark":
          "0 1px 3px rgba(0,0,0,0.24), 0 1px 2px rgba(0,0,0,0.48)",
        "elevation-2-dark":
          "0 3px 6px rgba(0,0,0,0.32), 0 3px 6px rgba(0,0,0,0.46)",
        "elevation-3-dark":
          "0 10px 20px rgba(0,0,0,0.38), 0 6px 6px rgba(0,0,0,0.46)",
        "elevation-4-dark":
          "0 14px 28px rgba(0,0,0,0.5), 0 10px 10px rgba(0,0,0,0.44)",
      },
      // Border Radius
      borderRadius: {
        xs: "0.125rem", // 2px
        sm: "0.25rem", // 4px
        DEFAULT: "0.5rem", // 8px
        md: "0.75rem", // 12px
        lg: "1rem", // 16px
        xl: "1.125rem", // 18px
        "2xl": "1.5rem", // 24px
        bubble: "1.125rem", // 18px for message bubbles
      },
      // Animation and Transitions
      transitionDuration: {
        fast: "150ms",
        normal: "200ms",
        slow: "300ms",
        slower: "500ms",
      },
      // Font Family
      fontFamily: {
        sans: [
          "SF Pro Display",
          "-apple-system",
          "BlinkMacSystemFont",
          "Segoe UI",
          "Roboto",
          "Helvetica Neue",
          "Arial",
          "sans-serif",
        ],
      },
      // Font Weights
      fontWeight: {
        regular: "400",
        medium: "500",
        semibold: "600",
        bold: "700",
      },
    },
  },
  plugins: [
    daisyui,
    function ({ addVariant }) {
      addVariant("amoled", ".amoled &");
    },
    function ({ addUtilities }) {
      addUtilities({
        // Spacing utilities for 8px grid system
        ".space-grid-1": { gap: "0.25rem" }, // 4px
        ".space-grid-2": { gap: "0.5rem" }, // 8px
        ".space-grid-3": { gap: "0.75rem" }, // 12px
        ".space-grid-4": { gap: "1rem" }, // 16px
        ".space-grid-5": { gap: "1.25rem" }, // 20px
        ".space-grid-6": { gap: "1.5rem" }, // 24px
        ".space-grid-8": { gap: "2rem" }, // 32px
        // Component padding utilities
        ".padding-compact": { padding: "0.75rem" }, // 12px
        ".padding-comfortable": { padding: "1rem" }, // 16px
        ".padding-spacious": { padding: "1.25rem" }, // 20px
        // Elevation utilities
        ".elevation-1": {
          boxShadow: "0 1px 3px rgba(0,0,0,0.12), 0 1px 2px rgba(0,0,0,0.24)",
        },
        ".elevation-2": {
          boxShadow: "0 3px 6px rgba(0,0,0,0.16), 0 3px 6px rgba(0,0,0,0.23)",
        },
        ".elevation-3": {
          boxShadow: "0 10px 20px rgba(0,0,0,0.19), 0 6px 6px rgba(0,0,0,0.23)",
        },
        ".elevation-4": {
          boxShadow:
            "0 14px 28px rgba(0,0,0,0.25), 0 10px 10px rgba(0,0,0,0.22)",
        },
        // Dark mode elevation utilities
        ".dark .elevation-1": {
          boxShadow: "0 1px 3px rgba(0,0,0,0.24), 0 1px 2px rgba(0,0,0,0.48)",
        },
        ".dark .elevation-2": {
          boxShadow: "0 3px 6px rgba(0,0,0,0.32), 0 3px 6px rgba(0,0,0,0.46)",
        },
        ".dark .elevation-3": {
          boxShadow: "0 10px 20px rgba(0,0,0,0.38), 0 6px 6px rgba(0,0,0,0.46)",
        },
        ".dark .elevation-4": {
          boxShadow:
            "0 14px 28px rgba(0,0,0,0.5), 0 10px 10px rgba(0,0,0,0.44)",
        },
      });
    },
  ],
};
