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
    <div className="flex items-center gap-3 px-4 py-2 bg-surface-active border-b border-border text-sm">
      <span className="text-warning font-medium shrink-0">📌 Pinned</span>
      <div className="flex-1 min-w-0">
        <p className="text-text-primary truncate">
          <span className="text-text-secondary">{from}:</span> {msg ? snippet(msg) : "Pinned message"}
        </p>
      </div>
      {canPin && (
        <Button
          variant="ghost"
          size="icon"
          className="h-8 w-8 shrink-0 text-warning hover:bg-surface-hover"
          onClick={onUnpin}
          title="Unpin"
        >
          <PinOff size={16} />
        </Button>
      )}
    </div>
  );
}
