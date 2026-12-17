import type { Message } from "../../store/useChatStore";
import { useState, useRef } from "react";
import {
  Smile,
  Paperclip,
  Mic,
  Send,
  X,
  Image as ImageIcon,
  Video,
  FileText,
} from "lucide-react";
import { Button } from "../ui/Button";
import { cn } from "../../utils/classes";
import { AnimatePresence, motion } from "framer-motion";
import EmojiPicker from "../Emoji/EmojiPicker";

interface ChatInputProps {
  onSendMessage: (text: string) => Promise<void>;
  onSendMedia?: (
    file: File,
    type: "image" | "video" | "audio" | "file",
  ) => Promise<void>;
  replyingTo?: Message | null;
  onCancelReply?: () => void;
}

export default function ChatInput({
  onSendMessage,
  onSendMedia,
  replyingTo,
  onCancelReply,
}: ChatInputProps) {
  const [message, setMessage] = useState("");
  const [showEmoji, setShowEmoji] = useState(false);
  const [showAttachments, setShowAttachments] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) return;
    await onSendMessage(message);
    setMessage("");
    setShowEmoji(false);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !onSendMedia) return;

    const type = file.type.startsWith("image/")
      ? "image"
      : file.type.startsWith("video/")
        ? "video"
        : file.type.startsWith("audio/")
          ? "audio"
          : "file";

    onSendMedia(file, type);
    setShowAttachments(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  return (
    <div className="bg-surface border-t border-border p-3 md:p-4 relative">
      {/* Reply Context Bar */}
      <AnimatePresence>
        {replyingTo && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            className="absolute bottom-full left-0 right-0 bg-surface-variant p-3 border-t border-border flex justify-between items-center z-10"
          >
            <div className="flex flex-col border-l-4 border-primary-500 pl-3">
              <span className="text-primary-500 text-sm font-semibold">
                Replying to {typeof replyingTo.senderId === "object" ? replyingTo.senderId?.username : "message"}
              </span>
              <span className="text-text-secondary text-xs truncate max-w-md">
                {replyingTo.content}
              </span>
            </div>
            <button
              onClick={onCancelReply}
              className="text-text-tertiary hover:text-text-primary"
            >
              <X size={18} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Input Area */}
      <form
        onSubmit={handleSubmit}
        className="flex items-end gap-2 max-w-5xl mx-auto"
      >
        {/* Attachments Menu */}
        <div className="relative">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              "text-text-secondary hover:text-primary-500",
              showAttachments && "bg-surface-variant text-primary-500",
            )}
            onClick={() => setShowAttachments(!showAttachments)}
          >
            <Paperclip size={20} />
          </Button>

          <AnimatePresence>
            {showAttachments && (
              <motion.div
                initial={{ opacity: 0, scale: 0.9, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9, y: 10 }}
                className="absolute bottom-12 left-0 bg-surface border border-border rounded-xl shadow-elevation-3 p-2 flex flex-col gap-1 min-w-[160px]"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  onChange={handleFileSelect}
                />
                <button
                  type="button"
                  className="flex items-center gap-3 p-2 hover:bg-surface-variant rounded-lg text-text-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <ImageIcon size={18} className="text-blue-500" /> Image
                </button>
                <button
                  type="button"
                  className="flex items-center gap-3 p-2 hover:bg-surface-variant rounded-lg text-text-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Video size={18} className="text-purple-500" /> Video
                </button>
                <button
                  type="button"
                  className="flex items-center gap-3 p-2 hover:bg-surface-variant rounded-lg text-text-primary"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <FileText size={18} className="text-orange-500" /> Document
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Emoji Button */}
        <div className="relative">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className={cn(
              "text-text-secondary hover:text-yellow-500",
              showEmoji && "text-yellow-500",
            )}
            onClick={() => setShowEmoji(!showEmoji)}
          >
            <Smile size={20} />
          </Button>
          {showEmoji && (
            <div className="absolute bottom-12 left-0 z-20">
              <EmojiPicker
                onSelect={(emoji) =>
                  setMessage((prev) => prev + emoji)
                }
              />
            </div>
          )}
        </div>

        {/* Text Input */}
        <div className="flex-1 bg-surface-variant rounded-2xl p-2 min-h-[44px] flex items-center">
          <input
            className="w-full bg-transparent border-none focus:ring-0 text-text-primary placeholder:text-text-tertiary px-2 text-sm max-h-32 overflow-y-auto"
            placeholder="Type a message..."
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            autoFocus
          />
        </div>

        {/* Send / Mic Button */}
        {message.trim() ? (
          <Button
            type="submit"
            size="icon"
            className="bg-primary-600 hover:bg-primary-700 text-white rounded-full w-11 h-11 shadow-md transition-all"
          >
            <Send size={18} />
          </Button>
        ) : (
          <Button
            type="button"
            size="icon"
            className="bg-surface-variant hover:bg-surface-variant/80 text-text-secondary rounded-full w-11 h-11"
          >
            <Mic size={20} />
          </Button>
        )}
      </form>
    </div>
  );
}
