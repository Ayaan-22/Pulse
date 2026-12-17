import type { Message } from "../../store/useChatStore";
import { useState } from "react";
import { motion } from "framer-motion";
import { Smile, Reply, MoreHorizontal } from "lucide-react";
import { cn } from "../../utils/classes";
import MediaImage from "../Media/MediaImage";
import { useThemeStore } from "../../store/useThemeStore";
import VideoPlayer from "../Media/VideoPlayer";
import VoiceNotePlayer from "../Media/VoiceNotePlayer";
import DocumentViewer from "../Media/DocumentViewer";

interface MessageBubbleProps {
  message: Message;
  isOwnMessage: boolean;
  showAvatar?: boolean;
  isConsecutive?: boolean;
  onReply?: (message: Message) => void;
  onReact?: (messageId: string, emoji: string) => void;
}

export default function MessageBubble({
  message,
  isOwnMessage,
  showAvatar = true,
  isConsecutive = false,
  onReply,
}: MessageBubbleProps) {
  const sender = typeof message.senderId === "object" ? message.senderId : null;
  const replySender = typeof message.replyTo?.senderId === "object" ? message.replyTo.senderId : null;
  const [isHovered, setIsHovered] = useState(false);
  const { theme } = useThemeStore();
  const isDiscordMode = theme !== "light"; // Enforce Discord style for Dark AND AMOLED

  // Component Props
  const time = new Date(message.createdAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  const renderContent = () => (
    <>
      {message.replyTo && (
        <div className="flex items-center gap-2 mb-1 opacity-70 text-xs">
          <div className="w-8 flex justify-end">
            <div className="w-3 h-2 border-l-2 border-t-2 border-text-tertiary rounded-tl-md mt-2" />
          </div>
          <MediaImage source={replySender?.avatarUrl}
            className="w-4 h-4 rounded-full"
            alt=""
          />
          <span className="font-semibold hover:underline cursor-pointer">
            @{replySender?.username}
          </span>
          <span className="truncate max-w-[200px]">
            {message.replyTo.content}
          </span>
        </div>
      )}

      {message.deletedAt && (
        <p className="italic text-text-tertiary">
          {isOwnMessage ? "You deleted this message" : "Message deleted"}
        </p>
      )}

      {!message.deletedAt && (
        <>
          {/* Media Rendering */}
          {message.type === "image" && (
            <div className="my-1 rounded-lg overflow-hidden max-w-sm">
              <MediaImage attachment source={message.content}
                alt="Attachment"
                className="max-w-full h-auto object-cover max-h-[350px] rounded-lg"
              />
            </div>
          )}

          {message.type === "video" && (
            <div className="my-1 rounded-lg overflow-hidden max-w-sm">
              <VideoPlayer url={message.content} />
            </div>
          )}

          {message.type === "audio" && (
            <div className="my-1 max-w-md">
              <VoiceNotePlayer url={message.content} />
            </div>
          )}

          {message.type === "file" && <DocumentViewer url={message.content} />}

          {/* Text Rendering */}
          {message.type === "text" && (
            <p
              className={cn(
                "whitespace-pre-wrap leading-relaxed text-[15px]",
                isDiscordMode ? "text-text-primary" : "text-sm",
                message.deletedAt && "italic opacity-60 line-through",
              )}
            >
              {message.content}
            </p>
          )}
        </>
      )}
    </>
  );

  /* --- DISCORD STYLE (Rows) --- */
  if (isDiscordMode) {
    return (
      <div
        className={cn(
          "group flex w-full pr-4 pl-4 py-1 hover:bg-surface-hover/50 transition-all relative rounded",
          isConsecutive ? "mt-0" : "mt-4",
        )}
        onMouseEnter={() => setIsHovered(true)}
        onMouseLeave={() => setIsHovered(false)}
      >
        {/* Hover Actions Float Right - Discord Style */}
        {isHovered && (
          <div className="absolute right-5 -top-4 flex items-center bg-surface border border-border rounded-lg shadow-discord-elevation-medium z-10 animate-scale-in">
            <button
              aria-label="Add Reaction"
              className="p-2 hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-all rounded-l-lg"
            >
              <Smile size={18} />
            </button>
            <button
              onClick={() => onReply?.(message)}
              aria-label="Reply"
              className="p-2 hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-all"
            >
              <Reply size={18} />
            </button>
            <button
              aria-label="More"
              className="p-2 hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-all rounded-r-lg"
            >
              <MoreHorizontal size={18} />
            </button>
          </div>
        )}

        {/* Avatar Sidebar */}
        <div className="w-[50px] flex-shrink-0 pt-0.5">
          {!isConsecutive && showAvatar && (
            <div className="w-10 h-10 rounded-full bg-surface-variant overflow-hidden hover:opacity-90 cursor-pointer transition-opacity ring-2 ring-transparent hover:ring-primary/30">
              {sender?.avatarUrl ? (
                <MediaImage source={sender?.avatarUrl}
                  alt={sender?.username}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-primary font-bold text-base">
                  {sender?.username?.charAt(0).toUpperCase()}
                </div>
              )}
            </div>
          )}
          {isConsecutive && (
            <div className="w-10 text-[10px] text-text-tertiary text-center opacity-0 group-hover:opacity-100 pt-1 select-none transition-opacity">
              {time}
            </div>
          )}
        </div>

        {/* Content Column */}
        <div className="flex-1 min-w-0">
          {!isConsecutive && (
            <div className="flex items-center gap-2 mb-1">
              <span className="font-semibold text-text-primary hover:underline cursor-pointer">
                {sender?.username || "Unknown User"}
              </span>
              <span className="text-[11px] text-text-tertiary select-none font-medium">
                {new Date(message.createdAt).toLocaleDateString() ===
                new Date().toLocaleDateString()
                  ? `Today at ${time}`
                  : new Date(message.createdAt).toLocaleDateString()}
              </span>
            </div>
          )}

          <div
            className={cn(
              "text-text-primary leading-relaxed",
              !isConsecutive && "mt-[-2px]",
            )}
          >
            {renderContent()}
          </div>
        </div>
      </div>
    );
  }

  /* --- LIGHT MODE STYLE (Bubbles) --- */
  const senderName =
    sender?.username || (isOwnMessage ? "You" : "Unknown");

  return (
    <motion.div
      initial={{ opacity: 0, y: 5 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        "flex w-full mb-1 group relative px-[5%]",
        isOwnMessage ? "justify-end" : "justify-start",
        isConsecutive ? "mt-0.5" : "mt-2",
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Avatar (only for received) */}
      {!isOwnMessage && (
        <div
          className={cn(
            "w-8 mr-2 flex-shrink-0 flex items-start",
            !showAvatar && "invisible",
          )}
        >
          {!isConsecutive && showAvatar && (
            <MediaImage source={sender?.avatarUrl}
              className="w-8 h-8 rounded-full object-cover"
              alt=""
            />
          )}
        </div>
      )}

      <div className="relative max-w-[85%] md:max-w-[65%]">
        <div
          className={cn(
            "px-3 py-1.5 shadow-sm relative break-words text-sm",
            isOwnMessage
              ? "bg-bubble-sent text-bubble-sent-text rounded-l-lg rounded-tr-lg"
              : "bg-bubble-received text-bubble-received-text rounded-r-lg rounded-tl-lg",
            isConsecutive && (isOwnMessage ? "rounded-br-lg" : "rounded-bl-lg"),
            !isConsecutive &&
              (isOwnMessage ? "rounded-br-none" : "rounded-bl-none"), // Tails
          )}
        >
          {/* User Name in Group chats (Received only) */}
          {!isOwnMessage && !isConsecutive && (
            <div className="text-[10px] font-medium mb-0.5">{senderName}</div>
          )}

          {renderContent()}

          <div
            className={cn(
              "flex items-center justify-end gap-1 text-[10px] mt-0.5",
              isOwnMessage ? "text-bubble-sent-text/70" : "text-black/40",
            )}
          >
            {time}
            {isOwnMessage && <span className="text-[10px]">✓✓</span>}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
