import { useEffect } from "react";
import { useChatStore } from "../../store/useChatStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useTheme } from "../../hooks/useTheme";
import { LayoutProvider } from "../../components/Layout/ResponsiveLayout";
import ResponsiveLayout from "../../components/Layout/ResponsiveLayout";
import NavigationSidebar from "../../components/Chat/NavigationSidebar";
import MainArea from "../../components/Layout/MainArea";
import DetailsPanel from "../../components/Layout/DetailsPanel";
import MessageList from "../../components/Chat/MessageList";
import ChatInput from "../../components/Chat/ChatInput";
import api from "../../lib/api";

/**
 * Modern chat layout using the new UI redesign components
 * Tasks: 3.1, 5.1, 5.2, 5.3
 */
export default function ModernChatLayout() {
  const {
    connect,
    disconnect,
    activeConversation,
    messages,
    messagesLoading,
    sendMessage,
    replyingTo,
    setReplyingTo,
    reactToMessage,
  } = useChatStore();
  const { user } = useAuthStore();

  // Apply theme
  useTheme();

  // Connect to chat service
  useEffect(() => {
    connect();
    return () => disconnect();
  }, [connect, disconnect]);

  const handleSendMessage = async (text: string) => {
    await sendMessage(text, "text", replyingTo?._id);
    setReplyingTo(null);
  };

  const handleSendMedia = async (
    file: File,
    type: "image" | "video" | "audio" | "file",
  ) => {
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post("/uploads", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await sendMessage(data.url, type, replyingTo?._id);
    } catch (error) {
      console.error("Failed to upload media", error);
    }
  };

  const renderMainContent = () => {
    if (!activeConversation) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center text-text-secondary bg-surface-ground">
          <div className="w-16 h-16 bg-surface-variant rounded-2xl flex items-center justify-center mb-4 shadow-sm">
            <svg
              className="w-8 h-8 text-primary-500"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-3.582 8-8 8a8.959 8.959 0 01-4.906-1.471L3 21l2.471-5.094A8.959 8.959 0 013 12c0-4.418 3.582-8 8-8s8 3.582 8 8z"
              />
            </svg>
          </div>
          <h2 className="text-title font-bold text-text-primary mb-2">
            Welcome to Kiro Chat
          </h2>
          <p className="text-body text-text-secondary text-center max-w-md">
            Select a conversation to start messaging. <br />
            Experience the new premium design.
          </p>
        </div>
      );
    }

    return (
      <div className="flex-1 flex flex-col h-full bg-surface-ground relative">
        <div className="absolute inset-0 opacity-[0.06] wa-doodle-bg pointer-events-none mix-blend-overlay" />

        {/* Chat header */}
        <div className="h-16 flex items-center px-4 bg-surface border-b border-border z-10 shadow-sm">
          <div className="flex items-center space-x-3">
            {activeConversation.type === "group" ? (
              <div className="w-10 h-10 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 font-bold">
                {activeConversation.name?.charAt(0)}
              </div>
            ) : (
              <div className="w-10 h-10 rounded-full overflow-hidden bg-surface-variant">
                {/* Avatar logic would check participant */}
                <div className="w-full h-full flex items-center justify-center font-medium">
                  U
                </div>
              </div>
            )}
            <div>
              <h3 className="text-body-large font-bold text-text-primary">
                {activeConversation.name || "Chat"}
              </h3>
              <p className="text-caption text-text-secondary flex items-center gap-1">
                {activeConversation.type === "group" ? "Group" : "Online"}
              </p>
            </div>
          </div>
        </div>

        {/* Chat content */}
        <div className="flex-1 overflow-hidden relative z-0 flex flex-col">
          <MessageList
            messages={messages}
            loading={messagesLoading}
            onReact={(msgId, emoji) => reactToMessage(msgId, emoji)}
            onReply={(msg) => setReplyingTo(msg)}
          />
        </div>

        {/* Input */}
        <ChatInput
          onSendMessage={handleSendMessage}
          onSendMedia={handleSendMedia}
          replyingTo={replyingTo}
          onCancelReply={() => setReplyingTo(null)}
        />
      </div>
    );
  };

  const renderDetailsPanel = () => {
    if (!activeConversation) return null;

    return (
      <div className="p-4 bg-surface h-full border-l border-border">
        <h3 className="text-subtitle font-bold text-text-primary mb-6">
          Directory / Details
        </h3>

        <div className="flex flex-col items-center mb-6">
          <div className="w-24 h-24 rounded-full bg-surface-variant mb-4 flex items-center justify-center text-4xl text-text-tertiary">
            {activeConversation.name?.charAt(0)}
          </div>
          <h4 className="text-lg font-bold text-text-primary">
            {activeConversation.name}
          </h4>
          <p className="text-text-secondary">{activeConversation.type}</p>
        </div>

        <div className="space-y-4">
          <div className="p-3 bg-surface-variant rounded-xl">
            <h5 className="text-xs font-bold text-text-tertiary uppercase mb-2">
              Media
            </h5>
            <div className="flex gap-2">
              <div className="w-16 h-16 bg-surface rounded-lg"></div>
              <div className="w-16 h-16 bg-surface rounded-lg"></div>
              <div className="w-16 h-16 bg-surface rounded-lg"></div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  if (!user) {
    return (
      <div className="h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-primary-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-body text-text-secondary">Authenticating...</p>
        </div>
      </div>
    );
  }

  return (
    <LayoutProvider>
      <ResponsiveLayout
        sidebar={<NavigationSidebar />}
        main={<MainArea>{renderMainContent()}</MainArea>}
        details={<DetailsPanel>{renderDetailsPanel()}</DetailsPanel>}
      />
    </LayoutProvider>
  );
}
