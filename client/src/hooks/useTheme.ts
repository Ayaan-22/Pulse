import { useEffect, useLayoutEffect } from "react";
import { DEFAULT_ACCENT_SETTING, useThemeStore } from "../store/useThemeStore";
import { themeAttributes } from "../store/themes";

/**
 * Hook to manage theme application and CSS custom properties
 */
export function useTheme() {
  const {
    theme,
    fontSize,
    messageSpacing,
    animations,
    accentColor,
    customColors,
    useGradient,
    gradientFrom,
    gradientTo,
  } = useThemeStore();

  // Apply theme to document
  useLayoutEffect(() => {
    const root = document.documentElement;

    root.classList.remove("light", "dark", "midnight", "darker", "amoled");
    const attributes = themeAttributes(theme);
    if (attributes.className !== "light")
      root.classList.add(attributes.className);
    if (attributes["data-theme"]) root.dataset.theme = attributes["data-theme"];
    else delete root.dataset.theme;
    if (attributes["data-pulse-daisy"])
      root.dataset.pulseDaisy = attributes["data-pulse-daisy"];
    else delete root.dataset.pulseDaisy;

    // Apply custom accent color if set
    for (const property of [
      "--color-accent",
      "--color-primary-500",
      "--color-secondary-500",
      "--color-background",
      "--color-surface",
      "--gradient-from",
      "--gradient-to",
      "--pulse-ink",
    ]) {
      root.style.removeProperty(property);
    }
    if (accentColor !== DEFAULT_ACCENT_SETTING) {
      root.style.setProperty("--color-accent", accentColor);
      root.style.setProperty("--color-primary-500", accentColor);
      root.style.setProperty("--pulse-ink", accentInk(accentColor));
    }

    // Apply custom colors if set
    if (customColors) {
      root.style.setProperty("--color-primary-500", customColors.primary);
      root.style.setProperty("--pulse-ink", accentInk(customColors.primary));
      root.style.setProperty("--color-secondary-500", customColors.secondary);
      root.style.setProperty("--color-background", customColors.background);
      root.style.setProperty("--color-surface", customColors.surface);
    }

    // Apply gradient settings
    if (useGradient) {
      root.style.setProperty("--gradient-from", gradientFrom);
      root.style.setProperty("--gradient-to", gradientTo);
    }

    // Apply font size
    const fontSizeMap = {
      small: "0.875rem",
      medium: "1rem",
      large: "1.125rem",
    };
    root.style.setProperty("--font-size-base", fontSizeMap[fontSize]);

    // Apply message spacing
    const spacingMap = {
      compact: "0.5rem",
      comfortable: "0.75rem",
      spacious: "1rem",
    };
    root.style.setProperty("--message-spacing", spacingMap[messageSpacing]);

    // Apply animation preference
    root.dataset.motion = animations ? "on" : "off";
    if (!animations) {
      root.style.setProperty("--animation-duration", "0ms");
    } else {
      root.style.removeProperty("--animation-duration");
    }
  }, [
    theme,
    fontSize,
    messageSpacing,
    animations,
    accentColor,
    customColors,
    useGradient,
    gradientFrom,
    gradientTo,
  ]);

  useEffect(() => {
    const favicon = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!favicon) return;

    const frame = requestAnimationFrame(() => {
      const rootStyle = getComputedStyle(document.documentElement);
      const fill = rootStyle.getPropertyValue("--pulse-brand-fill").trim();
      const ink = rootStyle.getPropertyValue("--pulse-brand-ink").trim();
      if (!fill || !ink) return;

      const namespace = "http://www.w3.org/2000/svg";
      const icon = document.createElementNS(namespace, "svg");
      icon.setAttribute("xmlns", namespace);
      icon.setAttribute("width", "48");
      icon.setAttribute("height", "48");
      icon.setAttribute("viewBox", "0 0 48 48");
      icon.innerHTML = `
        <rect width="48" height="48" rx="12"/>
        <path d="M9 25h8l4-11 6 20 4-9h8" fill="none" stroke-width="3"
          stroke-linecap="round" stroke-linejoin="round"/>`;
      icon.querySelector("rect")?.setAttribute("fill", fill);
      icon.querySelector("path")?.setAttribute("stroke", ink);
      const href = `data:image/svg+xml,${encodeURIComponent(icon.outerHTML)}`;
      if (favicon.getAttribute("href") !== href) favicon.href = href;
    });

    return () => cancelAnimationFrame(frame);
  }, [theme, accentColor, customColors]);

  return {
    theme,
    fontSize,
    messageSpacing,
    animations,
    accentColor,
    customColors,
    useGradient,
    gradientFrom,
    gradientTo,
  };
}

/**
 * Hook to get theme-aware CSS classes
 */
export function useThemeClasses() {
  const { theme } = useThemeStore();

  const getThemeClass = (baseClass: string): string => {
    return `${baseClass} ${themeAttributes(theme).className}`;
  };

  const getElevationClass = (level: 1 | 2 | 3 | 4): string => {
    return `elevation-${level}`;
  };

  const getMessageBubbleClass = (sent: boolean): string => {
    return sent ? "message-bubble-sent" : "message-bubble-received";
  };

  return {
    getThemeClass,
    getElevationClass,
    getMessageBubbleClass,
    theme,
  };
}

/**
 * Hook to get per-chat theme if set
 */
export function useChatTheme(conversationId?: string) {
  const chatTheme = useThemeStore((state) =>
    conversationId ? state.chatThemes[conversationId] : undefined,
  );
  const chatAccentColor = useThemeStore((state) =>
    conversationId ? state.chatAccent[conversationId] : undefined,
  );

  return {
    attributes: chatTheme ? themeAttributes(chatTheme) : undefined,
    accentColor: chatAccentColor,
    hasCustomAccent: !!chatAccentColor,
  };
}

/**
 * Utility function to get contrast ratio between two colors
 */
export function getContrastRatio(color1: string, color2: string): number {
  // Simple contrast ratio calculation
  // In a real implementation, you'd want a more robust color parsing library
  const getLuminance = (color: string): number => {
    // This is a simplified version - you'd want to use a proper color library
    const hex = color.replace("#", "");
    const r = parseInt(hex.substr(0, 2), 16) / 255;
    const g = parseInt(hex.substr(2, 2), 16) / 255;
    const b = parseInt(hex.substr(4, 2), 16) / 255;

    const sRGB = [r, g, b].map((c) => {
      return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
    });

    return 0.2126 * sRGB[0] + 0.7152 * sRGB[1] + 0.0722 * sRGB[2];
  };

  const lum1 = getLuminance(color1);
  const lum2 = getLuminance(color2);

  const brightest = Math.max(lum1, lum2);
  const darkest = Math.min(lum1, lum2);

  return (brightest + 0.05) / (darkest + 0.05);
}

/**
 * Check if a color meets WCAG AA contrast requirements
 */
export function meetsContrastRequirement(
  foreground: string,
  background: string,
  level: "AA" | "AAA" = "AA",
): boolean {
  const ratio = getContrastRatio(foreground, background);
  return level === "AA" ? ratio >= 4.5 : ratio >= 7;
}

export function accentInk(accent: string) {
  return getContrastRatio(accent, "#000000") >
    getContrastRatio(accent, "#ffffff")
    ? "#000000"
    : "#ffffff";
}
