import { cn } from "../../utils/classes";

// Placeholder stickers (emoji used as stickers; can be replaced with image URLs later)
const STICKERS = [
  "😀",
  "😂",
  "🥹",
  "😍",
  "🤩",
  "🥳",
  "😎",
  "🤗",
  "👍",
  "❤️",
  "🔥",
  "✨",
  "🎉",
  "💯",
  "👋",
  "🙏",
  "🐱",
  "🐶",
  "🦊",
  "🐻",
  "🐼",
  "🐸",
  "🦄",
  "🌟",
];

interface StickerPickerProps {
  onSelect: (sticker: string) => void;
  className?: string;
}

export default function StickerPicker({
  onSelect,
  className,
}: StickerPickerProps) {
  return (
    <div
      className={cn(
        "bg-surface text-text-primary border border-border rounded-xl shadow-xl p-3",
        className,
      )}
    >
      <p className="text-xs text-text-secondary mb-2">
        Stickers
      </p>
      <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
        {STICKERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSelect(s)}
            className="text-3xl hover:bg-surface-hover rounded-lg p-2 transition-colors"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
