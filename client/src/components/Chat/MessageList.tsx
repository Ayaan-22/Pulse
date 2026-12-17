import { referenceId, type Message } from "../../store/useChatStore";
import { useEffect, useRef } from "react";
import { AnimatePresence } from "framer-motion";
import MessageBubble from "./MessageBubble";
import { useAuthStore } from "../../store/useAuthStore";

interface MessageListProps {
  messages: Message[];
  loading?: boolean;
  onReact?: (messageId: string, emoji: string) => void;
  onReply?: (message: Message) => void;
}

export default function MessageList({
  messages,
  loading,
  onReact,
  onReply,
}: MessageListProps) {
  const { user } = useAuthStore();
  const bottomRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const isSameDay = (d1: Date, d2: Date) => {
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  };

  return (
    <div className="flex-1 overflow-y-auto p-4 md:px-6 custom-scrollbar space-y-1">
      {loading && (
        <div className="flex justify-center py-8">
          <div className="w-6 h-6 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {!loading && messages.length === 0 && (
        <div className="flex flex-col items-center justify-center h-full text-text-tertiary opacity-60">
          <p>No messages yet. Start the conversation!</p>
        </div>
      )}

      {!loading && messages.length > 0 && (
        <AnimatePresence initial={false}>
          {messages.map((msg, index) => {
            const prevMsg = messages[index - 1];
            const isOwn =
              referenceId(msg.senderId) === user?._id;
            const prevIsOwn =
              prevMsg &&
              (referenceId(prevMsg.senderId) === user?._id);

            // Grouping Logic
            const isConsecutive =
              prevMsg &&
              referenceId(prevMsg.senderId) === referenceId(msg.senderId) &&
              isOwn === prevIsOwn &&
              new Date(msg.createdAt).getTime() -
                new Date(prevMsg.createdAt).getTime() <
                5 * 60 * 1000; // 5 mins

            const showDateDivider =
              !prevMsg ||
              !isSameDay(new Date(msg.createdAt), new Date(prevMsg.createdAt));

            return (
              <div key={msg._id || index}>
                {showDateDivider && (
                  <div className="flex justify-center my-4">
                    <span className="bg-surface-variant text-text-secondary text-xs px-3 py-1 rounded-full shadow-sm">
                      {new Date(msg.createdAt).toLocaleDateString(undefined, {
                        weekday: "long",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                )}
                <MessageBubble
                  message={msg}
                  isOwnMessage={isOwn}
                  showAvatar={!isConsecutive}
                  isConsecutive={isConsecutive}
                  onReply={onReply}
                  onReact={onReact}
                />
              </div>
            );
          })}
        </AnimatePresence>
      )}
      <div ref={bottomRef} className="h-1" />
    </div>
  );
}
