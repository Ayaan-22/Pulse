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
        "bg-white dark:bg-slate-800 amoled:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl p-3",
        className,
      )}
    >
      <p className="text-xs text-slate-500 dark:text-slate-400 mb-2">
        Stickers
      </p>
      <div className="grid grid-cols-4 gap-2 max-h-48 overflow-y-auto">
        {STICKERS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onSelect(s)}
            className="text-3xl hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg p-2 transition-colors"
          >
            {s}
          </button>
        ))}
      </div>
    </div>
  );
}
