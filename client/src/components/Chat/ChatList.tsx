import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useChatStore, referenceId, type Conversation } from '../../store/useChatStore';
import { useAuthStore } from '../../store/useAuthStore';
import ChatListItem, { ChatListItemSkeleton } from './ChatListItem';
import { ChevronDownIcon, ChevronRightIcon } from '@heroicons/react/24/outline';

function conversationName(conversation: Conversation, userId?: string) {
    if (conversation.type === 'group') {
      return conversation.name || 'Group Chat';
    }
    
    const otherParticipant = conversation.participants?.find(
      (p) => p._id !== userId
    );
    return otherParticipant?.username || 'Unknown User';
}


interface ChatFolder {
  id: string;
  name: string;
  conversations: Conversation[];
  isCollapsed: boolean;
  color?: string;
}

interface ChatListProps {
  searchQuery?: string;
  className?: string;
}

/**
 * Modern chat list component with categorization, search, and organization
 */
export default function ChatList({ searchQuery = '', className = '' }: ChatListProps) {
  const { conversations, activeConversation, setActiveConversation, typingUsers } = useChatStore();
  const { user } = useAuthStore();
  const [collapsedFolders, setCollapsedFolders] = useState<Set<string>>(new Set());

  // Filter conversations based on search query
  const filteredConversations = useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    
    const query = searchQuery.toLowerCase();
    return conversations.filter(conv => {
      const name = conv.name || conversationName(conv, user?._id);
      return name.toLowerCase().includes(query);
    });
  }, [conversations, searchQuery, user?._id]);

  // Organize conversations into folders
  const folders = useMemo(() => {
    const defaultFolders: ChatFolder[] = [
      { id: 'pinned', name: 'Pinned', conversations: [], isCollapsed: false, color: '#f59e0b' },
      { id: 'recent', name: 'Recent', conversations: [], isCollapsed: false },
      { id: 'groups', name: 'Groups', conversations: [], isCollapsed: false, color: '#8b5cf6' },
      { id: 'archived', name: 'Archived', conversations: [], isCollapsed: true, color: '#6b7280' },
    ];

    // Categorize conversations
    filteredConversations.forEach(conv => {
      if (conv.pinnedMessageId) {
        defaultFolders[0].conversations.push(conv); // Pinned
      } else if (conv.type === 'group') {
        defaultFolders[2].conversations.push(conv); // Groups
      } else {
        defaultFolders[1].conversations.push(conv); // Recent
      }
    });

    // Sort conversations within each folder by last activity
    defaultFolders.forEach(folder => {
      folder.conversations.sort((a, b) => 
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
      );
    });

    // Filter out empty folders
    return defaultFolders.filter(folder => folder.conversations.length > 0);
  }, [filteredConversations]);

  const getLastMessage = (conversation: Conversation) => {
    if (!conversation.lastMessageId?.content) return '';
    
    const content = conversation.lastMessageId.content;
    if (content.startsWith('🔒')) return 'Encrypted message';
    
    // Truncate long messages
    return content.length > 50 ? `${content.substring(0, 50)}...` : content;
  };

  const getUnreadCount = (conversation: Conversation) => {
    const message = conversation.lastMessageId;
    return message && user && referenceId(message.senderId) !== user._id && !message.readBy.includes(user._id) ? 1 : 0;
  };

  const isUserOnline = (conversation: Conversation) => {
    if (conversation.type === 'group') return false;
    
    const otherParticipant = conversation.participants?.find(
      (p) => p._id !== user?._id
    );
    return Boolean(otherParticipant?.isOnline);
  };

  const getTypingUsers = () => {
    const typingInConv = Array.from(typingUsers.entries())
      .filter(([userId]) => userId !== user?._id)
      .map(([, username]) => username);
    
    return typingInConv;
  };

  const toggleFolder = (folderId: string) => {
    const newCollapsed = new Set(collapsedFolders);
    if (newCollapsed.has(folderId)) {
      newCollapsed.delete(folderId);
    } else {
      newCollapsed.add(folderId);
    }
    setCollapsedFolders(newCollapsed);
  };

  const handleConversationClick = (conversation: Conversation) => {
    setActiveConversation(conversation);
  };

  if (conversations.length === 0) {
    return (
      <div className={`flex flex-col space-y-2 p-4 ${className}`}>
        {Array.from({ length: 5 }).map((_, i) => (
          <ChatListItemSkeleton key={i} />
        ))}
      </div>
    );
  }

  return (
    <div className={`flex flex-col ${className}`}>
      <AnimatePresence>
        {folders.map((folder) => {
          const isCollapsed = collapsedFolders.has(folder.id);
          
          return (
            <motion.div
              key={folder.id}
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="mb-2"
            >
              {/* Folder header */}
              <motion.button
                className="flex items-center justify-between w-full px-4 py-2 text-left hover:bg-surface-hover rounded-lg transition-colors duration-normal group"
                onClick={() => toggleFolder(folder.id)}
                whileHover={{ scale: 1.01 }}
                whileTap={{ scale: 0.99 }}
              >
                <div className="flex items-center space-x-2">
                  {isCollapsed ? (
                    <ChevronRightIcon className="w-4 h-4 text-text-secondary" />
                  ) : (
                    <ChevronDownIcon className="w-4 h-4 text-text-secondary" />
                  )}
                  
                  {folder.color && (
                    <div 
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: folder.color }}
                    />
                  )}
                  
                  <span className="text-body font-medium text-text-secondary group-hover:text-text-primary transition-colors">
                    {folder.name}
                  </span>
                </div>
                
                <span className="text-caption text-text-tertiary">
                  {folder.conversations.length}
                </span>
              </motion.button>

              {/* Folder content */}
              <AnimatePresence>
                {!isCollapsed && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.2 }}
                    className="overflow-hidden"
                  >
                    <div className="space-y-1 mt-1">
                      {folder.conversations.map((conversation) => (
                        <ChatListItem
                          key={conversation._id}
                          id={conversation._id}
                          name={conversationName(conversation, user?._id)}
                          lastMessage={getLastMessage(conversation)}
                          timestamp={conversation.updatedAt}
                          isOnline={isUserOnline(conversation)}
                          unreadCount={getUnreadCount(conversation)}
                          isActive={activeConversation?._id === conversation._id}
                          isPinned={!!conversation.pinnedMessageId}
                          isTyping={getTypingUsers().length > 0}
                          typingUsers={getTypingUsers()}
                          onClick={() => handleConversationClick(conversation)}
                          className="mx-2"
                        />
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.div>
          );
        })}
      </AnimatePresence>

      {/* Empty state */}
      {filteredConversations.length === 0 && searchQuery && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="flex flex-col items-center justify-center py-12 px-4 text-center"
        >
          <div className="w-16 h-16 bg-surface-variant rounded-full flex items-center justify-center mb-4">
            <span className="text-2xl">🔍</span>
          </div>
          <h3 className="text-body-large font-medium text-text-primary mb-2">
            No conversations found
          </h3>
          <p className="text-body text-text-secondary">
            Try adjusting your search terms
          </p>
        </motion.div>
      )}
    </div>
  );
}

/**
 * Chat list header component with search and actions
 */
interface ChatListHeaderProps {
  onSearch?: (query: string) => void;
  onNewChat?: () => void;
  className?: string;
}

export function ChatListHeader({ onSearch, onNewChat, className = '' }: ChatListHeaderProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const query = e.target.value;
    setSearchQuery(query);
    onSearch?.(query);
  };

  return (
    <div className={`p-4 border-b border-border ${className}`}>
      <div className="flex items-center justify-between mb-3">
        <h1 className="text-title font-semibold text-text-primary">
          Chats
        </h1>
        
        {onNewChat && (
          <motion.button
            className="btn-icon"
            onClick={onNewChat}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
            </svg>
          </motion.button>
        )}
      </div>

      {/* Search input */}
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
          <svg className="w-4 h-4 text-text-tertiary" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
        </div>
        <input
          type="text"
          placeholder="Search conversations..."
          value={searchQuery}
          onChange={handleSearchChange}
          className="input-modern pl-10 h-10"
        />
      </div>
    </div>
  );
}