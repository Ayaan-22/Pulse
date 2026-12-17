import { motion } from 'framer-motion';
import { useChatTheme } from '../../hooks/useTheme';

interface ChatListItemProps {
  id: string;
  name: string;
  lastMessage?: string;
  timestamp?: string;
  avatar?: string;
  isOnline?: boolean;
  unreadCount?: number;
  isActive?: boolean;
  isPinned?: boolean;
  isTyping?: boolean;
  typingUsers?: string[];
  onClick?: () => void;
  className?: string;
}

/**
 * Modern chat list item component with proper typography hierarchy,
 * unread indicators, online status, and visual feedback
 */
export default function ChatListItem({
  id,
  name,
  lastMessage,
  timestamp,
  avatar,
  isOnline = false,
  unreadCount = 0,
  isActive = false,
  isPinned = false,
  isTyping = false,
  typingUsers = [],
  onClick,
  className = '',
}: ChatListItemProps) {
  const { accentColor } = useChatTheme(id);

  const formatTimestamp = (timestamp?: string) => {
    if (!timestamp) return '';
    
    const date = new Date(timestamp);
    const now = new Date();
    const diffInHours = (now.getTime() - date.getTime()) / (1000 * 60 * 60);
    
    if (diffInHours < 24) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 168) { // 7 days
      return date.toLocaleDateString([], { weekday: 'short' });
    } else {
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  const getDisplayMessage = () => {
    if (isTyping && typingUsers.length > 0) {
      const typingText = typingUsers.length === 1 
        ? `${typingUsers[0]} is typing...`
        : `${typingUsers.length} people are typing...`;
      return typingText;
    }
    return lastMessage || 'No messages yet';
  };

  const getInitials = (name: string) => {
    return name
      .split(' ')
      .map(word => word.charAt(0))
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  return (
    <motion.div
      className={`chat-list-item group relative ${isActive ? 'active' : ''} ${className}`}
      onClick={onClick}
      whileHover={{ scale: 1.01 }}
      whileTap={{ scale: 0.99 }}
      transition={{ duration: 0.15 }}
      style={accentColor && isActive ? { borderLeftColor: accentColor } : undefined}
    >
      {/* Pinned indicator */}
      {isPinned && (
        <div className="absolute top-2 right-2 w-1.5 h-1.5 bg-warning rounded-full" />
      )}

      {/* Avatar with online status */}
      <div className="relative shrink-0">
        {avatar ? (
          <img
            src={avatar}
            alt={name}
            className="w-12 h-12 rounded-full object-cover"
          />
        ) : (
          <div className="w-12 h-12 rounded-full bg-surface-variant flex items-center justify-center text-text-secondary font-medium text-body">
            {getInitials(name)}
          </div>
        )}
        
        {/* Online status indicator */}
        <div className={`absolute -bottom-0.5 -right-0.5 w-3 h-3 rounded-full border-2 border-background ${
          isOnline ? 'bg-success' : 'bg-text-tertiary'
        }`} />
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0 ml-3">
        {/* Header row */}
        <div className="flex items-center justify-between mb-1">
          <h3 className="text-body-large font-semibold text-text-primary truncate">
            {name}
          </h3>
          
          {/* Timestamp */}
          {timestamp && (
            <span className={`text-caption shrink-0 ml-2 ${
              unreadCount > 0 ? 'text-primary font-medium' : 'text-text-secondary'
            }`}>
              {formatTimestamp(timestamp)}
            </span>
          )}
        </div>

        {/* Message row */}
        <div className="flex items-center justify-between">
          <p className={`text-body truncate ${
            isTyping 
              ? 'text-primary italic' 
              : unreadCount > 0 
                ? 'text-text-primary font-medium' 
                : 'text-text-secondary'
          }`}>
            {getDisplayMessage()}
          </p>

          {/* Unread indicator */}
          {unreadCount > 0 && (
            <motion.div
              className="unread-badge ml-2 shrink-0"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 500, damping: 30 }}
              style={accentColor ? { backgroundColor: accentColor } : undefined}
            >
              {unreadCount > 99 ? '99+' : unreadCount}
            </motion.div>
          )}
        </div>
      </div>

      {/* Hover overlay */}
      <div className="absolute inset-0 bg-surface-hover opacity-0 group-hover:opacity-100 transition-opacity duration-normal pointer-events-none rounded-lg" />
    </motion.div>
  );
}

/**
 * Chat list item skeleton for loading states
 */
export function ChatListItemSkeleton() {
  return (
    <div className="flex items-center p-3 space-x-3">
      <div className="w-12 h-12 bg-surface-variant rounded-full skeleton" />
      <div className="flex-1 space-y-2">
        <div className="flex justify-between">
          <div className="h-4 bg-surface-variant rounded skeleton w-32" />
          <div className="h-3 bg-surface-variant rounded skeleton w-12" />
        </div>
        <div className="h-3 bg-surface-variant rounded skeleton w-48" />
      </div>
    </div>
  );
}