import { X } from "lucide-react";
import type { Message } from "../store/useChatStore";

interface ReplyPreviewProps {
  replyingTo: Message;
  onCancel: () => void;
}

export default function ReplyPreview({
  replyingTo,
  onCancel,
}: ReplyPreviewProps) {
  return (
    <div className="px-4 py-2 bg-surface-variant border-t border-border flex items-center justify-between">
      <div className="flex-1 min-w-0">
        <p className="text-xs text-text-secondary">
          Replying to{" "}
          {(typeof replyingTo.senderId === "object" &&
            replyingTo.senderId?.username) ||
            "message"}
        </p>
        <p className="text-sm text-text-primary truncate">
          {replyingTo.content}
        </p>
      </div>
      <button
        className="h-8 w-8 flex-shrink-0 rounded hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center justify-center"
        type="button"
        aria-label="Cancel reply"
        onClick={onCancel}
      >
        <X size={16} />
      </button>
    </div>
  );
}
