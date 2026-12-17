export const pulseThemes = ["light", "dark", "midnight", "darker"] as const;

export const daisyThemes = [
  "light",
  "dark",
  "cupcake",
  "bumblebee",
  "emerald",
  "corporate",
  "synthwave",
  "retro",
  "cyberpunk",
  "valentine",
  "halloween",
  "garden",
  "forest",
  "aqua",
  "lofi",
  "pastel",
  "fantasy",
  "wireframe",
  "black",
  "luxury",
  "dracula",
  "cmyk",
  "autumn",
  "business",
  "acid",
  "lemonade",
  "night",
  "coffee",
  "winter",
  "dim",
  "nord",
  "sunset",
] as const;

export type PulseTheme = (typeof pulseThemes)[number];
export type DaisyTheme = (typeof daisyThemes)[number];
export type ThemeMode = PulseTheme | `daisy:${DaisyTheme}`;

const darkDaisyThemes = new Set<DaisyTheme>([
  "aqua",
  "black",
  "business",
  "coffee",
  "dark",
  "dim",
  "dracula",
  "forest",
  "halloween",
  "luxury",
  "night",
  "sunset",
  "synthwave",
]);

export function daisyThemeName(theme: ThemeMode) {
  const name = theme.slice(6) as DaisyTheme;
  return theme.startsWith("daisy:") && daisyThemes.includes(name)
    ? name
    : undefined;
}

export function themeAttributes(theme: ThemeMode) {
  const name = daisyThemeName(theme);
  return {
    className: name ? (darkDaisyThemes.has(name) ? "dark" : "light") : theme,
    "data-theme": name,
    "data-pulse-daisy": name
      ? darkDaisyThemes.has(name)
        ? "dark"
        : "light"
      : undefined,
  };
}
