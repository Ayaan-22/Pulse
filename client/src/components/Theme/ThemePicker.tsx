import {
  Sun,
  Moon,
  CloudMoon,
  Circle,
  Check,
  Search,
  Send,
  CheckCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  DEFAULT_ACCENT_SETTING,
  useThemeStore,
  type ThemeMode,
} from "../../store/useThemeStore";
import Dialog from "../ui/Dialog";
import Switch from "../ui/Switch";
import ColorPicker from "./ColorPicker";
import GradientEditor from "./GradientEditor";
import { Input } from "../ui/Input";
import { daisyThemeName, daisyThemes } from "../../store/themes";

const modes = [
  ["light", "Light", Sun],
  ["dark", "Dark", Moon],
  ["midnight", "Midnight", CloudMoon],
  ["darker", "Darker", Circle],
] as const satisfies ReadonlyArray<readonly [ThemeMode, string, typeof Sun]>;

function themeLabel(name: string) {
  return name.charAt(0).toUpperCase() + name.slice(1);
}

export default function ThemePicker({ onClose }: { onClose: () => void }) {
  const {
    theme,
    setTheme,
    accentColor,
    setAccentColor,
    useGradient,
    gradientFrom,
    gradientTo,
    setGradient,
    fontSize,
    setFontSize,
    messageSpacing,
    setMessageSpacing,
    animations,
    setAnimations,
  } = useThemeStore();
  const daisyTheme = daisyThemeName(theme);
  const [showDaisy, setShowDaisy] = useState(Boolean(daisyTheme));
  const [query, setQuery] = useState("");
  const daisyOptions = daisyThemes.filter((name) =>
    name.includes(query.trim().toLowerCase()),
  );
  const usesThemeColor = accentColor === DEFAULT_ACCENT_SETTING;
  const accentSample = useRef<HTMLSpanElement>(null);
  const [sampledColor, setSampledColor] = useState<{
    theme: string;
    hex: string;
  }>();
  useEffect(() => {
    const sample = accentSample.current;
    if (!sample) return;
    const frame = requestAnimationFrame(() => {
      // A native color input needs an sRGB hex value, while daisyUI uses OKLCH.
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1;
      const context = canvas.getContext("2d");
      if (!context) return;
      context.fillStyle = getComputedStyle(sample).color;
      context.fillRect(0, 0, 1, 1);
      const hex =
        "#" +
        Array.from(context.getImageData(0, 0, 1, 1).data.slice(0, 3), (value) =>
          value.toString(16).padStart(2, "0"),
        ).join("");
      setSampledColor({ theme, hex });
    });
    return () => cancelAnimationFrame(frame);
  }, [theme]);
  const pulseColor = theme === "light" ? "#087a59" : "#84e7ba";
  const themeColor =
    sampledColor?.theme === theme
      ? (sampledColor?.hex ?? pulseColor)
      : pulseColor;

  return (
    <Dialog title="Appearance" onClose={onClose} wide>
      <div className="pulse-dialog-body pulse-appearance">
        <fieldset>
          <legend>Theme</legend>
          <p className="pulse-theme-description">
            Choose a theme for your chat interface. Changes apply immediately.
          </p>
          <div
            className="pulse-settings-options pulse-theme-sources"
            role="group"
            aria-label="Theme collection"
          >
            <button
              type="button"
              aria-pressed={!showDaisy}
              onClick={() => setShowDaisy(false)}
            >
              Pulse
            </button>
            <button
              type="button"
              aria-pressed={showDaisy}
              onClick={() => setShowDaisy(true)}
            >
              daisyUI
            </button>
          </div>
          {showDaisy ? (
            <div className="pulse-daisy-gallery pulse-enter">
              <div className="pulse-theme-search">
                <Search size={16} aria-hidden="true" />
                <Input
                  type="search"
                  aria-label="Find a daisyUI theme"
                  placeholder="Find a theme"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
              {daisyOptions.length ? (
                <div className="pulse-theme-grid pulse-daisy-grid">
                  {daisyOptions.map((name) => (
                    <button
                      key={name}
                      type="button"
                      aria-pressed={daisyTheme === name}
                      onClick={() => setTheme(`daisy:${name}`)}
                      className="pulse-theme-option"
                    >
                      <span
                        aria-hidden="true"
                        className="pulse-theme-preview pulse-daisy-preview"
                        data-theme={name}
                      >
                        <i />
                        <i />
                        <i />
                        <i />
                      </span>
                      <span>
                        {daisyTheme === name && (
                          <Check size={14} aria-hidden="true" />
                        )}
                        {themeLabel(name)}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="pulse-theme-empty" role="status">
                  No themes match your search.
                </p>
              )}
            </div>
          ) : (
            <div className="pulse-theme-grid pulse-native-grid">
              {modes.map(([mode, label, Icon]) => (
                <button
                  key={mode}
                  type="button"
                  aria-pressed={theme === mode}
                  onClick={() => setTheme(mode)}
                  className="pulse-theme-option"
                >
                  <span
                    aria-hidden="true"
                    className="pulse-theme-preview pulse-native-preview"
                    data-pulse-preview={mode}
                  >
                    <i />
                    <i />
                    <i />
                    <i />
                  </span>
                  <span>
                    {theme === mode ? (
                      <Check size={15} aria-hidden="true" />
                    ) : (
                      <Icon size={15} aria-hidden="true" />
                    )}
                    {label}
                  </span>
                </button>
              ))}
            </div>
          )}
        </fieldset>
        <section aria-labelledby="appearance-preview-title">
          <h3 id="appearance-preview-title" className="pulse-color-label">
            Chat preview
          </h3>
          <div className="pulse-appearance-preview">
            <div className="pulse-preview-header">
              <span className="pulse-avatar" aria-hidden="true">A</span>
              <div>
                <strong>Alex</strong>
                <span>Online</span>
              </div>
            </div>
            <div className="pulse-preview-messages">
              <div className="pulse-bubble pulse-bubble-other">
                Hey! How's it going?
                <small>12:00 PM</small>
              </div>
              <div className={`pulse-bubble pulse-bubble-own${useGradient ? " pulse-bubble-gradient" : ""}`}>
                I'm doing great! How about you?
                <small>12:01 PM <CheckCheck size={13} /></small>
              </div>
            </div>
            <div className="pulse-preview-composer">
              <span>This is a preview</span>
              <span className="dui-btn dui-btn-primary pulse-primary pulse-square" aria-hidden="true">
                <Send size={17} />
              </span>
            </div>
          </div>
        </section>
        <div className="grid gap-2">
          <span
            ref={accentSample}
            data-theme={daisyTheme}
            data-pulse-preview={daisyTheme ? undefined : theme}
            className="pulse-theme-accent-sample"
            hidden
          />
          <ColorPicker
            label="Accent color"
            value={usesThemeColor ? themeColor : accentColor}
            onChange={setAccentColor}
          />
          {!usesThemeColor && (
            <button
              type="button"
              className="pulse-text-button justify-self-start"
              onClick={() => setAccentColor(DEFAULT_ACCENT_SETTING)}
            >
              Use theme color
            </button>
          )}
        </div>
        <GradientEditor
          useGradient={useGradient}
          gradientFrom={gradientFrom}
          gradientTo={gradientTo}
          onUseChange={(use) => setGradient(use)}
          onFromChange={(color) => setGradient(true, color, gradientTo)}
          onToChange={(color) => setGradient(true, gradientFrom, color)}
        />
        <fieldset>
          <legend>Text size</legend>
          <div className="pulse-settings-options">
            {(["small", "medium", "large"] as const).map((size) => (
              <button
                key={size}
                type="button"
                aria-pressed={fontSize === size}
                onClick={() => setFontSize(size)}
              >
                {size}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>Message spacing</legend>
          <div className="pulse-settings-options">
            {(["compact", "comfortable", "spacious"] as const).map(
              (spacing) => (
                <button
                  key={spacing}
                  type="button"
                  aria-pressed={messageSpacing === spacing}
                  onClick={() => setMessageSpacing(spacing)}
                >
                  {spacing}
                </button>
              ),
            )}
          </div>
        </fieldset>
        <div className="pulse-appearance-toggle">
          <div>
            <p>Animations</p>
            <span>Motion for navigation, messages, and controls.</span>
          </div>
          <Switch
            checked={animations}
            aria-label="Animations"
            onChange={(event) => setAnimations(event.currentTarget.checked)}
          />
        </div>
      </div>
      <div className="pulse-dialog-foot">
        <button
          className="dui-btn dui-btn-primary pulse-primary"
          type="button"
          onClick={onClose}
        >
          Done
        </button>
      </div>
    </Dialog>
  );
}
