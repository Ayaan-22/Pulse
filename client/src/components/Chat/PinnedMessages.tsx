import { PinOff } from "lucide-react";
import { Button } from "../ui/Button";

type Message = {
  _id: string;
  content: string;
  type: string;
  senderId?: { username?: string } | string | null;
};

function snippet(msg: Message): string {
  switch (msg.type) {
    case "image":
      return "📷 Photo";
    case "video":
      return "🎬 Video";
    case "audio":
      return "🎤 Audio";
    case "file":
      return "📎 File";
    default:
      return (msg.content || "Pinned message").slice(0, 80) + (msg.content && msg.content.length > 80 ? "…" : "");
  }
}

interface PinnedMessagesProps {
  pinnedMessageId?: string;
  messages: Message[];
  canPin: boolean;
  onUnpin: () => void;
}

export default function PinnedMessages({
  pinnedMessageId,
  messages,
  canPin,
  onUnpin,
}: PinnedMessagesProps) {
  if (!pinnedMessageId) return null;
  const msg = messages.find((m) => m._id === pinnedMessageId);
  const from = msg?.senderId && typeof msg.senderId === "object" && "username" in msg.senderId
    ? msg.senderId.username
    : "Someone";

  return (
    <div className="flex items-center gap-3 px-4 py-2 bg-amber-500/10 dark:bg-amber-600/10 border-b border-amber-500/20 dark:border-amber-600/20 text-sm">
      <span className="text-amber-600 dark:text-amber-500 font-medium shrink-0">📌 Pinned</span>
      <div className="flex-1 min-w-0">
        <p className="text-gray-700 dark:text-slate-300 truncate">
          <span className="text-gray-500 dark:text-slate-400">{from}:</span> {msg ? snippet(msg) : "Pinned message"}
        </p>
      </div>
      {canPin && (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-amber-600 dark:text-amber-500 hover:bg-amber-500/20"
          onClick={onUnpin}
          title="Unpin"
        >
          <PinOff size={16} />
        </Button>
      )}
    </div>
  );
}
