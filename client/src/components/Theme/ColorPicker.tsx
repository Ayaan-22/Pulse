import { cn } from "../../utils/classes";

interface ColorPickerProps {
  value: string;
  onChange: (hex: string) => void;
  label?: string;
  className?: string;
}

export default function ColorPicker({
  value,
  onChange,
  label,
  className,
}: ColorPickerProps) {
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {label && <span className="pulse-color-label">{label}</span>}
      <div className="flex items-center gap-2">
        <input
          type="color"
          aria-label={label || "Color"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="pulse-color-swatch"
        />
        <input
          type="text"
          key={value}
          aria-label={(label || "Color") + " hex code"}
          defaultValue={value}
          maxLength={7}
          spellCheck={false}
          onKeyDown={(event) => {
            if (event.key === "Enter") event.currentTarget.blur();
          }}
          onBlur={(event) => {
            const input = event.currentTarget;
            if (input.value === value) return;
            if (/^#[0-9A-Fa-f]{6}$/.test(input.value)) onChange(input.value);
            else input.value = value;
          }}
          className="pulse-color-hex"
        />
      </div>
    </div>
  );
}
