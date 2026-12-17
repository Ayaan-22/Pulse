import type { SearchResultMessage } from '../Search/SearchResults';
import type { SearchFilterType } from '../Search/SearchFilters';
import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useAuthStore } from "../../store/useAuthStore";
import { useThemeStore } from "../../store/useThemeStore";
import ChatList from "./ChatList";
import EnhancedSearch from "../Search/EnhancedSearch";
import ChatOrganization from "./ChatOrganization";
import {
  MoonIcon,
  SunIcon,
  UserCircleIcon,
  MagnifyingGlassIcon,
  ChatBubbleLeftRightIcon,
} from "@heroicons/react/24/outline";

interface NavigationSidebarProps {
  className?: string;
}

type SidebarView = "chats" | "search" | "folders";

/**
 * Modern navigation sidebar with enhanced search, chat list, and organization
 */
export default function NavigationSidebar({
  className = "",
}: NavigationSidebarProps) {
  const { user } = useAuthStore();
  const { theme, toggleTheme } = useThemeStore();
  const [currentView, setCurrentView] = useState<SidebarView>("chats");
  const [searchQuery, setSearchQuery] = useState("");
  const [showUserMenu, setShowUserMenu] = useState(false);

  // Mock folder data - in real app this would come from store
  const [folders, setFolders] = useState<Array<{ id: string; name: string; color: string; conversationIds: string[]; isCollapsed: boolean; createdAt: string }>>([
    {
      id: "work",
      name: "Work",
      color: "#3b82f6",
      conversationIds: [],
      isCollapsed: false,
      createdAt: new Date().toISOString(),
    },
    {
      id: "family",
      name: "Family",
      color: "#10b981",
      conversationIds: [],
      isCollapsed: false,
      createdAt: new Date().toISOString(),
    },
  ]);

  const handleCreateFolder = (name: string, color: string) => {
    const newFolder = {
      id: Date.now().toString(),
      name,
      color,
      conversationIds: [],
      isCollapsed: false,
      createdAt: new Date().toISOString(),
    };
    setFolders((prev) => [...prev, newFolder]);
  };

  const handleUpdateFolder = (id: string, updates: Partial<(typeof folders)[number]>) => {
    setFolders((prev) =>
      prev.map((folder) =>
        folder.id === id ? { ...folder, ...updates } : folder,
      ),
    );
  };

  const handleDeleteFolder = (id: string) => {
    setFolders((prev) => prev.filter((folder) => folder.id !== id));
  };

  const handleMoveConversation = (
    conversationId: string,
    fromFolderId: string | null,
    toFolderId: string | null,
  ) => {
    // Implementation would update conversation folder assignments
    console.log("Move conversation:", {
      conversationId,
      fromFolderId,
      toFolderId,
    });
  };

  const handleSearch = (query: string, filters: SearchFilterType[]) => {
    setSearchQuery(query);
    console.log("Search:", { query, filters });
  };

  const handleSearchResultClick = (result: SearchResultMessage) => {
    // Navigate to the conversation containing this message
    if (result.conversationId) {
      const conversationId =
        typeof result.conversationId === "object"
          ? result.conversationId._id
          : result.conversationId;

      // Find and set the active conversation
      // This would typically involve fetching the conversation details
      console.log(
        "Navigate to conversation:",
        conversationId,
        "message:",
        result._id,
      );

      // Switch back to chats view
      setCurrentView("chats");
      setSearchQuery("");
    }
  };

  const renderContent = () => {
    switch (currentView) {
      case "chats":
        return (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.3 }}
          >
            <ChatList searchQuery={searchQuery} />
          </motion.div>
        );

      case "search":
        return (
          <div className="p-4">
            <EnhancedSearch
              onSearch={handleSearch}
              onResultClick={handleSearchResultClick}
              onClose={() => {
                setCurrentView("chats");
                setSearchQuery("");
              }}
            />
          </div>
        );

      case "folders":
        return (
          <div className="p-4">
            <ChatOrganization
              folders={folders}
              onCreateFolder={handleCreateFolder}
              onUpdateFolder={handleUpdateFolder}
              onDeleteFolder={handleDeleteFolder}
              onMoveConversation={handleMoveConversation}
            />
          </div>
        );

      default:
        return <ChatList searchQuery={searchQuery} />;
    }
  };

  return (
    <div className={`flex h-full ${className}`}>
      {/* Discord-style "Server Rail" (Leftmost navigation) */}
      <div className="w-[72px] flex-none bg-surface-variant flex flex-col items-center py-3 space-y-2 z-20">
        {/* Home / All Chats */}
        <div className="relative group">
          <div
            className={`absolute left-0 w-1 bg-primary rounded-r-full transition-all duration-200 ${currentView === "chats" ? "h-10 top-1" : "h-2 top-5 opacity-0 group-hover:opacity-100"}`}
          />
          <motion.button
            onClick={() => setCurrentView("chats")}
            className={`w-12 h-12 rounded-[24px] group-hover:rounded-[16px] flex items-center justify-center transition-all duration-200 ${currentView === "chats" ? "bg-primary text-white" : "bg-surface hover:bg-primary hover:text-white text-text-primary"}`}
            whileTap={{ scale: 0.95 }}
          >
            <ChatBubbleLeftRightIcon className="w-6 h-6" />
          </motion.button>
        </div>

        <div className="w-8 h-[2px] bg-surface-active rounded-full mx-auto" />

        {/* Search */}
        <div className="relative group">
          <div
            className={`absolute left-0 w-1 bg-primary rounded-r-full transition-all duration-200 ${currentView === "search" ? "h-10 top-1" : "h-2 top-5 opacity-0 group-hover:opacity-100"}`}
          />
          <motion.button
            onClick={() => setCurrentView("search")}
            className={`w-12 h-12 rounded-[24px] group-hover:rounded-[16px] flex items-center justify-center transition-all duration-200 ${currentView === "search" ? "bg-primary text-white" : "bg-surface hover:bg-primary hover:text-white text-text-primary"}`}
            whileTap={{ scale: 0.95 }}
          >
            <MagnifyingGlassIcon className="w-6 h-6" />
          </motion.button>
        </div>

        {/* Folders (Simulated Servers) */}
        {folders.map((folder) => (
          <div key={folder.id} className="relative group">
            <div
              className={`absolute left-0 w-1 bg-primary rounded-r-full transition-all duration-200 ${currentView === "folders" ? "h-10 top-1" : "h-2 top-5 opacity-0 group-hover:opacity-100"}`}
            />
            <motion.button
              onClick={() => setCurrentView("folders")}
              className={`w-12 h-12 rounded-[24px] group-hover:rounded-[16px] flex items-center justify-center transition-all duration-200 bg-surface hover:bg-primary hover:text-white text-text-primary overflow-hidden`}
              whileTap={{ scale: 0.95 }}
            >
              {/* Placeholder for folder icon */}
              <span className="font-semibold text-sm">
                {folder.name.substring(0, 2).toUpperCase()}
              </span>
            </motion.button>
          </div>
        ))}

        <div className="flex-1" />

        {/* User & Theme Actions at Bottom of Rail */}
        <motion.button
          onClick={toggleTheme}
          className="w-12 h-12 rounded-[24px] hover:rounded-[16px] flex items-center justify-center bg-surface hover:bg-surface-hover text-text-secondary hover:text-text-primary transition-all duration-200"
          whileTap={{ scale: 0.95 }}
        >
          {theme === "light" ? (
            <MoonIcon className="w-6 h-6" />
          ) : (
            <SunIcon className="w-6 h-6" />
          )}
        </motion.button>

        <div className="relative">
          <motion.button
            onClick={() => setShowUserMenu(!showUserMenu)}
            className="w-12 h-12 rounded-[24px] overflow-hidden hover:ring-2 hover:ring-primary transition-all"
          >
            {user?.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt="User"
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-surface-active flex items-center justify-center">
                <UserCircleIcon className="w-7 h-7 text-text-secondary" />
              </div>
            )}
          </motion.button>
        </div>
      </div>

      {/* Secondary Sidebar (Channel List / Search Results) */}
      <div className="w-[240px] flex-none bg-surface flex flex-col border-r border-border">
        {/* Custom Header based on View */}
        <div className="h-12 flex items-center px-4 shadow-sm z-10 font-semibold text-text-primary">
          {currentView === "chats" && "Direct Messages"}
          {currentView === "search" && "Search"}
          {currentView === "folders" && "Folders"}
        </div>

        <div className="flex-1 overflow-hidden relative">
          <AnimatePresence mode="wait">
            <motion.div
              key={currentView}
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 10 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              {renderContent()}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}
