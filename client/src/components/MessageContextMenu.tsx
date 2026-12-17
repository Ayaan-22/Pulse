import { useState } from "react";
import {
  MoreVertical,
  Edit,
  Trash2,
  Reply,
  Forward,
  Smile,
  Flag,
  Pin,
  PinOff,
  Star,
} from "lucide-react";

interface MessageContextMenuProps {
  isOwnMessage: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onReply: () => void;
  onForward?: () => void;
  onReact: () => void;
  onReport?: () => void;
  onPin?: (messageId?: string) => void;
  onStar?: () => void;
  canPin?: boolean;
  isPinned?: boolean;
  isStarred?: boolean;
  messageId?: string;
  canEdit: boolean;
}

export default function MessageContextMenu({
  isOwnMessage,
  onEdit,
  onDelete,
  onReply,
  onForward,
  onReact,
  onReport,
  onPin,
  onStar,
  canPin = false,
  isPinned = false,
  isStarred = false,
  messageId,
  canEdit,
}: MessageContextMenuProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Message actions"
        aria-expanded={isOpen}
        className="h-7 w-7 opacity-70 hover:opacity-100 transition-opacity rounded hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center justify-center flex-shrink-0"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(!isOpen);
        }}
      >
        <MoreVertical size={16} />
      </button>

      {isOpen && (
        <>
          <div
            className="fixed inset-0 z-[90]"
            onClick={() => setIsOpen(false)}
          />
          <div className="pulse-message-popover absolute right-0 bottom-full mb-1 z-[100] w-48 rounded-lg shadow-xl border border-border bg-surface text-text-primary py-1">
            <button
              onClick={() => {
                onReact();
                setIsOpen(false);
              }}
              className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2"
            >
              <Smile size={16} />
              React
            </button>

            <button
              onClick={() => {
                onReply();
                setIsOpen(false);
              }}
              className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2"
            >
              <Reply size={16} />
              Reply
            </button>

            {isOwnMessage && canEdit && (
              <button
                onClick={() => {
                  onEdit();
                  setIsOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2"
              >
                <Edit size={16} />
                Edit
              </button>
            )}

            {isOwnMessage && (
              <button
                onClick={() => {
                  onDelete();
                  setIsOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2 text-red-600 dark:text-red-400"
              >
                <Trash2 size={16} />
                Delete
              </button>
            )}

            {onForward && (
              <button
                onClick={() => {
                  onForward();
                  setIsOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2"
              >
                <Forward size={16} />
                Forward
              </button>
            )}

            {canPin &&
              onPin &&
              (isPinned ? (
                <button
                  onClick={() => {
                    onPin(undefined);
                    setIsOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2"
                >
                  <PinOff size={16} />
                  Unpin
                </button>
              ) : (
                <button
                  onClick={() => {
                    onPin?.(messageId);
                    setIsOpen(false);
                  }}
                  className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2"
                >
                  <Pin size={16} />
                  Pin
                </button>
              ))}

            {onStar && (
              <button
                onClick={() => {
                  onStar();
                  setIsOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2"
              >
                <Star
                  size={16}
                  className={isStarred ? "text-amber-500 fill-amber-500" : ""}
                />
                {isStarred ? "Unstar" : "Star"}
              </button>
            )}

            {!isOwnMessage && onReport && (
              <button
                onClick={() => {
                  onReport();
                  setIsOpen(false);
                }}
                className="w-full px-4 py-2 text-left text-sm hover:bg-gray-100 dark:hover:bg-slate-700 flex items-center gap-2 text-red-600 dark:text-red-400"
              >
                <Flag size={16} />
                Report
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
