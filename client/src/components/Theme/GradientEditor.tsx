import { cn } from "../../utils/classes";
import ColorPicker from "./ColorPicker";
import Switch from "../ui/Switch";

interface GradientEditorProps {
  useGradient: boolean;
  gradientFrom: string;
  gradientTo: string;
  onUseChange: (use: boolean) => void;
  onFromChange: (hex: string) => void;
  onToChange: (hex: string) => void;
  className?: string;
}

export default function GradientEditor({
  useGradient,
  gradientFrom,
  gradientTo,
  onUseChange,
  onFromChange,
  onToChange,
  className,
}: GradientEditorProps) {
  return (
    <div className={cn("space-y-3", className)}>
      <div className="flex items-center justify-between">
        <span className="pulse-color-label">Message gradient</span>
        <Switch
          aria-label="Message gradient"
          checked={useGradient}
          onChange={(event) => onUseChange(event.currentTarget.checked)}
        />
      </div>
      {useGradient && (
        <div className="pulse-enter grid grid-cols-2 gap-3">
          <ColorPicker
            label="From"
            value={gradientFrom}
            onChange={onFromChange}
          />
          <ColorPicker label="To" value={gradientTo} onChange={onToChange} />
        </div>
      )}
      {useGradient && (
        <div
          className="h-8 rounded-lg w-full"
          style={{
            background: `linear-gradient(135deg, ${gradientFrom}, ${gradientTo})`,
          }}
        />
      )}
    </div>
  );
}
