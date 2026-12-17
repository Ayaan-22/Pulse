import { X } from "lucide-react";
import { Button } from "../ui/Button";

import {
  referenceId,
  type Conversation,
  type Message,
} from "../../store/useChatStore";
import { useAuthStore } from "../../store/useAuthStore";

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
      return (
        (msg.content || "").slice(0, 60) +
        (msg.content && msg.content.length > 60 ? "…" : "")
      );
  }
}

interface StarredMessagesProps {
  starredMessages: Message[];
  conversations: Conversation[];
  onSelect: (conversation: Conversation, messageId: string) => void;
  onClose: () => void;
}

export default function StarredMessages({
  starredMessages,
  conversations,
  onSelect,
  onClose,
}: StarredMessagesProps) {
  const userId = useAuthStore((state) => state.user?._id);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/40"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-slate-900 border-l border-slate-800 flex flex-col shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-slate-800 flex justify-between items-center">
          <h3 className="font-semibold text-gray-900 dark:text-white">
            ⭐ Starred
          </h3>
          <Button
            variant="ghost"
            size="icon"
            className="h-8 w-8"
            onClick={onClose}
          >
            <X size={18} />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-2">
          {starredMessages.length === 0 ? (
            <p className="text-gray-500 dark:text-slate-400 text-sm py-8 text-center">
              No starred messages
            </p>
          ) : (
            <div className="space-y-1">
              {starredMessages.map((msg) => {
                const conversation = conversations.find(
                  (chat) => chat._id === referenceId(msg.conversationId),
                );
                const other = conversation?.participants.find(
                  (participant) => participant._id !== userId,
                );
                const sender =
                  typeof msg.senderId === "object"
                    ? msg.senderId?.username
                    : "";
                return (
                  <button
                    key={msg._id}
                    type="button"
                    disabled={!conversation}
                    onClick={() => {
                      if (!conversation) return;
                      onSelect(conversation, msg._id);
                      onClose();
                    }}
                    className="w-full px-4 py-3 rounded-lg text-left hover:bg-gray-100 dark:hover:bg-slate-800 transition-colors"
                  >
                    <p className="text-xs text-amber-600 dark:text-amber-500 font-medium truncate">
                      {conversation?.name || other?.username || "Conversation"}
                    </p>
                    <p className="text-sm text-gray-700 dark:text-slate-300 truncate mt-0.5">
                      {sender ? sender + ": " : ""}
                      {snippet(msg)}
                    </p>
                    <p className="text-[10px] text-gray-500 dark:text-slate-400 mt-1">
                      {new Date(msg.createdAt).toLocaleString()}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
