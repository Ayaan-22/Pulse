import type { CSSProperties } from "react";
import {
  ChatBubbleLeftRightIcon,
  PhotoIcon,
  VideoCameraIcon,
  DocumentIcon,
  LinkIcon,
  CalendarIcon,
  UserIcon,
} from "@heroicons/react/24/outline";

export interface SearchResultMessage {
  _id: string;
  content: string;
  type: string;
  createdAt: string;
  senderId?: { username?: string; avatarUrl?: string } | string | null;
  conversationId?: { _id: string; name?: string; type?: string } | string;
}

interface SearchResultsProps {
  results: SearchResultMessage[];
  query: string;
  onResultClick: (msg: SearchResultMessage) => void;
  isLoading?: boolean;
  className?: string;
}

/**
 * Enhanced search results with improved highlighting and context display
 */
export default function SearchResults({
  results,
  query,
  onResultClick,
  isLoading = false,
  className = "",
}: SearchResultsProps) {
  const highlightText = (text: string, query: string, maxLength = 150) => {
    if (!text || !query.trim()) {
      return text.slice(0, maxLength) + (text.length > maxLength ? "..." : "");
    }

    const queryLower = query.toLowerCase();
    const textLower = text.toLowerCase();
    const queryIndex = textLower.indexOf(queryLower);

    if (queryIndex === -1) {
      return text.slice(0, maxLength) + (text.length > maxLength ? "..." : "");
    }

    // Calculate context window around the match
    const contextStart = Math.max(0, queryIndex - 40);
    const contextEnd = Math.min(text.length, queryIndex + query.length + 60);

    let snippet = text.slice(contextStart, contextEnd);

    // Add ellipsis if we truncated
    if (contextStart > 0) snippet = "..." + snippet;
    if (contextEnd < text.length) snippet = snippet + "...";

    // Escape special regex characters in query
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(${escapedQuery})`, "gi");

    return snippet.split(regex).map((part, index) =>
      index % 2 ? (
        <mark
          key={index}
          className="rounded-sm px-0.5 bg-surface-active text-primary font-medium"
        >
          {part}
        </mark>
      ) : (
        part
      ),
    );
  };

  const getMessageTypeIcon = (type: string) => {
    switch (type) {
      case "image":
        return <PhotoIcon className="w-4 h-4" />;
      case "video":
        return <VideoCameraIcon className="w-4 h-4" />;
      case "file":
        return <DocumentIcon className="w-4 h-4" />;
      case "link":
        return <LinkIcon className="w-4 h-4" />;
      default:
        return <ChatBubbleLeftRightIcon className="w-4 h-4" />;
    }
  };

  const getConversationName = (msg: SearchResultMessage): string => {
    const conv = msg.conversationId;
    if (!conv) return "Unknown Chat";
    if (typeof conv === "object" && conv && "name" in conv) {
      return conv.name || "Chat";
    }
    return "Chat";
  };

  const getSenderName = (msg: SearchResultMessage): string => {
    const sender = msg.senderId;
    if (!sender) return "Unknown User";
    if (typeof sender === "object" && sender && "username" in sender) {
      return sender.username || "Unknown User";
    }
    return "Unknown User";
  };

  const getSenderAvatar = (msg: SearchResultMessage): string | null => {
    const sender = msg.senderId;
    if (typeof sender === "object" && sender && "avatarUrl" in sender) {
      return sender.avatarUrl || null;
    }
    return null;
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);

    if (diffInHours < 24) {
      return date.toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
    } else if (diffInHours < 24 * 7) {
      return date.toLocaleDateString([], { weekday: "short" });
    } else {
      return date.toLocaleDateString([], { month: "short", day: "numeric" });
    }
  };

  if (isLoading) {
    return (
      <div className={`space-y-3 p-4 ${className}`}>
        {[...Array(3)].map((_, i) => (
          <div key={i} className="animate-pulse">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 bg-surface-variant rounded-full"></div>
              <div className="flex-1 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="h-4 bg-surface-variant rounded w-24"></div>
                  <div className="h-3 bg-surface-variant rounded w-16"></div>
                </div>
                <div className="h-4 bg-surface-variant rounded w-3/4"></div>
                <div className="h-3 bg-surface-variant rounded w-1/2"></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (results.length === 0) {
    return (
      <div
        className={`flex flex-col items-center justify-center py-12 text-center ${className}`}
      >
        <div className="w-16 h-16 bg-surface-variant rounded-full flex items-center justify-center mb-4">
          <ChatBubbleLeftRightIcon className="w-8 h-8 text-text-tertiary" />
        </div>
        <h3 className="text-body-large font-medium text-text-primary mb-2">
          {query ? "No results found" : "Find a message"}
        </h3>
        <p className="text-body text-text-secondary max-w-sm">
          {query
            ? `No messages found for "${query}". Try different keywords or adjust your filters.`
            : "Enter a word or phrase to find messages."}
        </p>
      </div>
    );
  }

  return (
    <div className={`space-y-1 ${className}`}>
      <div className="px-4 py-2 border-b border-border">
        <p className="text-caption text-text-secondary" role="status">
          {results.length} result{results.length !== 1 ? "s" : ""} found
        </p>
      </div>

      <div className="pulse-search-list max-h-96 overflow-y-auto scrollbar-thin">
        {results.map((msg, index) => {
          const senderName = getSenderName(msg);
          const senderAvatar = getSenderAvatar(msg);
          const conversationName = getConversationName(msg);
          const messageContent =
            msg.type === "text"
              ? msg.content
              : `[${msg.type.toUpperCase()}] ${msg.content}`;

          return (
            <button
              key={msg._id}
              type="button"
              onClick={() => onResultClick(msg)}
              className="pulse-enter w-full text-left p-4 hover:bg-surface-hover transition-colors border-b border-border/50 last:border-b-0"
              style={
                {
                  "--pulse-enter-delay": Math.min(index, 4) * 25 + "ms",
                } as CSSProperties
              }
            >
              <div className="flex items-start space-x-3">
                {/* Message type icon */}
                <div className="shrink-0 mt-1 p-2 bg-surface-variant rounded-lg">
                  <div className="text-text-tertiary">
                    {getMessageTypeIcon(msg.type)}
                  </div>
                </div>

                {/* Message content */}
                <div className="flex-1 min-w-0">
                  {/* Header with sender and conversation info */}
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center space-x-2 min-w-0">
                      {/* Sender avatar */}
                      {senderAvatar ? (
                        <img
                          src={senderAvatar}
                          alt={senderName}
                          className="w-5 h-5 rounded-full object-cover"
                        />
                      ) : (
                        <div className="w-5 h-5 bg-surface-variant rounded-full flex items-center justify-center">
                          <UserIcon className="w-3 h-3 text-text-tertiary" />
                        </div>
                      )}

                      <span className="text-body font-medium text-text-primary truncate">
                        {senderName}
                      </span>

                      <span className="text-caption text-text-tertiary">
                        in
                      </span>

                      <span className="text-caption font-medium text-text-secondary truncate">
                        {conversationName}
                      </span>
                    </div>

                    {/* Timestamp */}
                    <div className="flex items-center space-x-1 shrink-0 ml-2">
                      <CalendarIcon className="w-3 h-3 text-text-tertiary" />
                      <span className="text-caption text-text-tertiary">
                        {formatDate(msg.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Message content with highlighting */}
                  <div className="text-body text-text-secondary leading-relaxed">
                    {highlightText(messageContent, query)}
                  </div>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
