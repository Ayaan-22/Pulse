import { X } from "lucide-react";
import { Button } from "../ui/Button";

import type { Conversation } from "../../store/useChatStore";
import { useAuthStore } from "../../store/useAuthStore";
import { Users, MessageSquare } from "lucide-react";

interface ForwardModalProps {
  messageId: string;
  conversations: Conversation[];
  excludeConversationId?: string;
  onForward: (messageId: string, conversationId: string) => Promise<void>;
  onClose: () => void;
  loading?: boolean;
  encryptedTextBlocked?: boolean;
}

export default function ForwardModal({
  messageId,
  conversations,
  excludeConversationId,
  onForward,
  onClose,
  loading = false,
  encryptedTextBlocked = false,
}: ForwardModalProps) {
  const userId = useAuthStore((state) => state.user?._id);
  const list = excludeConversationId
    ? conversations.filter((c) => c._id !== excludeConversationId)
    : conversations;

  const handleSelect = async (conversationId: string) => {
    await onForward(messageId, conversationId);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface text-text-primary rounded-xl shadow-xl border border-border flex flex-col max-h-[70vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-border flex justify-between items-center">
          <h3 className="font-semibold text-text-primary">
            Forward to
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
          {list.length === 0 ? (
            <p className="text-text-secondary text-sm py-4 text-center">
              No other conversations
            </p>
          ) : (
            <div className="space-y-1">
              {list.map((c) => {
                const recipient = c.participants.find(
                  (person) => person._id !== userId,
                );
                const locked = Boolean(
                  encryptedTextBlocked && c.type === "private" && c.isEncrypted,
                );
                return (
                  <button
                    key={c._id}
                    type="button"
                    onClick={() => handleSelect(c._id)}
                    disabled={loading || locked}
                    className="w-full px-4 py-3 rounded-lg text-left hover:bg-surface-hover transition-colors flex items-center gap-3 disabled:opacity-50"
                  >
                    <div className="pulse-avatar">
                      {c.type === "group" ? (
                        <Users size={19} />
                      ) : (
                        <MessageSquare size={18} />
                      )}
                    </div>
                    <span className="font-medium text-text-primary truncate">
                      {c.name || recipient?.username || "Conversation"}
                      {locked && (
                        <span className="block text-xs text-text-secondary">
                          Requires encrypted text
                        </span>
                      )}
                    </span>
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
