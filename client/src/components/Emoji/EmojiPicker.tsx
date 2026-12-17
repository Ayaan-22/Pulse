import { useState } from "react";
import { useEmojiStore } from "../../store/useEmojiStore";
import { cn } from "../../utils/classes";

const EMOJI_CATEGORIES: { name: string; emojis: string[] }[] = [
  {
    name: "Smileys",
    emojis: [
      "😀",
      "😃",
      "😄",
      "😁",
      "😅",
      "😂",
      "🤣",
      "😊",
      "😇",
      "🙂",
      "😉",
      "😍",
      "🥰",
      "😘",
      "😗",
      "😋",
      "😛",
      "😜",
      "🤗",
      "🤔",
    ],
  },
  {
    name: "Gestures",
    emojis: [
      "👍",
      "👎",
      "👏",
      "🙌",
      "🤝",
      "🙏",
      "✌️",
      "🤞",
      "🤟",
      "🤘",
      "👌",
      "🤌",
      "🤏",
      "👋",
      "🤚",
      "🖐️",
      "✋",
      "🖖",
      "💪",
      "🦾",
    ],
  },
  {
    name: "Hearts",
    emojis: [
      "❤️",
      "🧡",
      "💛",
      "💚",
      "💙",
      "💜",
      "🖤",
      "🤍",
      "🤎",
      "💔",
      "❣️",
      "💕",
      "💞",
      "💓",
      "💗",
      "💖",
      "💘",
      "💝",
      "♥️",
      "🌸",
    ],
  },
  {
    name: "Objects",
    emojis: [
      "🔥",
      "⭐",
      "🌟",
      "💫",
      "✨",
      "🎉",
      "🎊",
      "🎈",
      "🎁",
      "🏆",
      "🥇",
      "📌",
      "📍",
      "✅",
      "❌",
      "💯",
      "🔔",
      "💡",
      "📱",
      "💻",
    ],
  },
];

interface EmojiPickerProps {
  onSelect: (emoji: string) => void;
  onClose?: () => void;
  className?: string;
}

export default function EmojiPicker({
  onSelect,
  className,
}: Omit<EmojiPickerProps, "onClose">) {
  const [tab, setTab] = useState(0);
  const { recent, addRecent } = useEmojiStore();

  const handlePick = (emoji: string) => {
    addRecent(emoji);
    onSelect(emoji);
  };

  const tabs = [{ name: "Recent", emojis: recent }, ...EMOJI_CATEGORIES];

  return (
    <div
      className={cn(
        "bg-white dark:bg-slate-800 amoled:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden",
        className,
      )}
    >
      <div className="flex border-b border-slate-200 dark:border-slate-700">
        {tabs.map((t, i) => (
          <button
            key={t.name}
            type="button"
            onClick={() => setTab(i)}
            className={cn(
              "px-3 py-2 text-sm font-medium transition-colors",
              tab === i
                ? "text-accent border-b-2 border-accent"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-slate-300",
            )}
          >
            {t.name}
          </button>
        ))}
      </div>
      <div className="p-2 h-48 overflow-y-auto">
        <div className="grid grid-cols-8 gap-1">
          {(tabs[tab].emojis as string[]).map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => handlePick(emoji)}
              className="text-2xl hover:bg-slate-100 dark:hover:bg-slate-700 rounded p-1"
            >
              {emoji}
            </button>
          ))}
        </div>
        {tabs[tab].emojis.length === 0 && (
          <p className="text-sm text-slate-400 text-center py-8">
            {tab === 0 ? "Use emojis and they’ll appear here" : "No emojis"}
          </p>
        )}
      </div>
    </div>
  );
}
