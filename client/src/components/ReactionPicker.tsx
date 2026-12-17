import { useChatStore } from "../store/useChatStore";

const COMMON_EMOJIS = ["❤️", "😂", "😮", "😢", "🔥", "👍", "👎", "🎉"];

interface ReactionPickerProps {
  messageId: string;
  onClose: () => void;
}

export default function ReactionPicker({
  messageId,
  onClose,
}: ReactionPickerProps) {
  const reactToMessage = useChatStore((state) => state.reactToMessage);

  const handleReact = async (emoji: string) => {
    await reactToMessage(messageId, emoji);
    onClose();
  };

  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} />
      <div className="absolute bottom-full left-0 mb-2 z-40 bg-white dark:bg-slate-800 rounded-lg shadow-lg border border-gray-200 dark:border-slate-700 p-2 flex gap-1">
        {COMMON_EMOJIS.map((emoji) => (
          <button
            key={emoji}
            onClick={() => handleReact(emoji)}
            className="text-2xl hover:scale-125 transition-transform p-1 rounded hover:bg-gray-100 dark:hover:bg-slate-700"
          >
            {emoji}
          </button>
        ))}
      </div>
    </>
  );
}
