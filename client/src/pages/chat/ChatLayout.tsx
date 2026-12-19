import { useEffect, useMemo, useState, useRef, Fragment } from "react";
import { createPortal } from "react-dom";
import toast from "react-hot-toast";
import { referenceId, useChatStore } from "../../store/useChatStore";
import { Button } from "../../components/ui/Button";
import { Select } from "../../components/ui/Select";
import { useAuthStore } from "../../store/useAuthStore";
import { accentInk, useChatTheme } from "../../hooks/useTheme";
import { useThemeStore } from "../../store/useThemeStore";
import type { ChatUser, Conversation } from "../../store/useChatStore";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  LogOut,
  MessageSquare,
  Plus,
  Activity,
  SquarePen,
  Paperclip,
  Check,
  ChevronDown,
  X,
  Shield,
  History,
  Ellipsis,
  Images,
  Megaphone,
  ChartNoAxesColumnIncreasing,
  Timer,
  Pin,
  BellOff,
  Bell,
  Folder,
  UserRound,
  Settings,
  Mic,
  CheckCheck,
  Phone,
  Video as VideoIcon,
  ArrowLeft,
  Lock,
  Users,
  Search as SearchIcon,
  Palette,
  Star,
  Smile,
  Send,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { cn } from "../../utils/classes";
import Dialog from "../../components/ui/Dialog";
import PollCard from "../../components/Chat/PollCard";
import CallActivityCard from "../../components/Chat/CallActivityCard";
import GroupMessageDialog from "./GroupMessageDialog";
import CallHistory from "./CallHistory";
import ConversationPreferences from "./ConversationPreferences";
import SharedMedia from "./SharedMedia";
import NewChatModal from "./NewChatModal";
import MessageContextMenu from "../../components/MessageContextMenu";
import ReactionPicker from "../../components/ReactionPicker";
import TypingIndicator from "../../components/TypingIndicator";
import ReplyPreview from "../../components/ReplyPreview";
import ReportUser from "../moderation/ReportUser";
import GroupSettings from "../groups/GroupSettings";
import SearchBar from "../../components/Search/SearchBar";
import SearchFilters from "../../components/Search/SearchFilters";
import type { SearchFilterType } from "../../components/Search/SearchFilters";
import SearchResults from "../../components/Search/SearchResults";
import api, { errorMessage } from "../../lib/api";

import MediaImage from "../../components/Media/MediaImage";
import VideoPlayer from "../../components/Media/VideoPlayer";
import DocumentViewer from "../../components/Media/DocumentViewer";
import FilePreview from "../../components/Media/FilePreview";
import ThemePicker from "../../components/Theme/ThemePicker";
import EmojiPicker from "../../components/Emoji/EmojiPicker";
import StickerPicker from "../../components/Emoji/StickerPicker";
import GifPicker from "../../components/Emoji/GifPicker";
import PinnedMessages from "../../components/Chat/PinnedMessages";
import ForwardModal from "../../components/Chat/ForwardModal";
import StarredMessages from "../../components/Chat/StarredMessages";
import VoiceNotePlayer from "../../components/Media/VoiceNotePlayer";
import VoiceRecorderPanel from "../../components/Media/VoiceRecorderPanel";
import { useVoiceRecorder } from "../../hooks/useVoiceRecorder";

const inboxFilters = ["All", "Unread", "Direct", "Groups", "Archived"] as const;

function getOtherParticipant(
  conversation: Conversation,
  userId?: string,
): ChatUser | undefined {
  return conversation.participants.find(
    (participant) => participant && participant._id !== userId,
  );
}

function getConversationDisplayName(
  conversation: Conversation,
  userId?: string,
) {
  return conversation.type === "group"
    ? conversation.name || "Group"
    : getOtherParticipant(conversation, userId)?.username || "Direct chat";
}

function presenceLabel(conversation: Conversation, userId?: string) {
  if (conversation.type === "group") {
    const count = conversation.participants.length;
    return count + (count === 1 ? " member" : " members");
  }
  const other = getOtherParticipant(conversation, userId);
  if (!other) return "";
  if (other.isOnline) return "Online";
  if (other.lastSeen)
    return (
      "Last seen " +
      new Date(other.lastSeen).toLocaleString([], {
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
      })
    );
  return "Offline";
}

function getLastMessagePreview(conversation: Conversation) {
  const message = conversation.lastMessageId;
  if (!message) return "No messages yet";
  if (message.deletedAt) return "Message deleted";
  if (message.type === "image") return "Photo";
  if (message.type === "audio") return "Voice note";
  if (message.type === "video") return "Video";
  if (message.type === "file") return "Attachment";
  return message.content;
}

function dayLabel(value: string) {
  const date = new Date(value);
  if (date.toDateString() === new Date().toDateString()) return "Today";
  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function AppearanceButton({ iconSize }: { iconSize: number }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className="pulse-icon"
        aria-label="Appearance"
        aria-haspopup="dialog"
        title="Appearance"
        onClick={() => setOpen(true)}
      >
        <Palette size={iconSize} aria-hidden="true" />
      </button>
      {open && createPortal(
        <ThemePicker onClose={() => setOpen(false)} />,
        document.body,
      )}
    </>
  );
}

export default function ChatLayout() {
  const {
    conversations,
    incomingNotice,
    dismissIncomingNotice,
    conversationsLoading,
    socketConnected,
    messagesError,
    fetchMessages,
    hasOlderMessages,
    historyLoading,
    historyAnchor,
    pruneExpired,
    fetchConversations,
    activeConversation,
    setActiveConversation,
    sendMessage,
    messages,
    callActivity,
    markAsRead,
    initiateCall,
    openGroupCall,
    groupCalls,
    replyingTo,
    setReplyingTo,
    editMessage,
    deleteMessage,
    reactToMessage,
    startTyping,
    stopTyping,
    encryptionEnabled,
    searchMessages,
    searchResults,
    searchQuery,
    searchLoading,
    searchError,
    clearSearch,
    pinMessage,
    starMessage,
    unstarMessage,
    fetchStarredMessages,
    starredMessages,
    forwardMessage,
    messagesLoading,
    socketError,
    clearSocketError,
  } = useChatStore();
  const timeline = useMemo(
    () =>
      [...messages, ...callActivity].sort(
        (a, b) =>
          a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id),
      ),
    [messages, callActivity],
  );
  const { logout, user } = useAuthStore();
  const [urlParams, setUrlParams] = useSearchParams();
  const pendingConversationId = urlParams.get("conv");
  const isModerator = Boolean(user?.isAdmin || user?.isModerator);
  const chatTheme = useChatTheme(activeConversation?._id);
  const liveGroupCall =
    activeConversation?.type === "group"
      ? groupCalls[activeConversation._id]
      : undefined;
  const useGradient = useThemeStore((state) => state.useGradient);
  const animations = useThemeStore((state) => state.animations);
  const reduceMotion = useReducedMotion();
  const [showCalls, setShowCalls] = useState(false);
  const [showTools, setShowTools] = useState(false);
  const [showEnableEncryption, setShowEnableEncryption] = useState(false);
  const [encryptionPending, setEncryptionPending] = useState(false);
  const [encryptionError, setEncryptionError] = useState("");
  const [showMedia, setShowMedia] = useState(false);
  const [groupComposer, setGroupComposer] = useState<
    "poll" | "announcement" | null
  >(null);
  const groupAdmin = Boolean(
    activeConversation?.admins?.some((id) => referenceId(id) === user?._id),
  );
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [showGifPicker, setShowGifPicker] = useState(false);

  const [messageInput, setMessageInput] = useState("");
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [showJump, setShowJump] = useState(false);
  const [highlightedMessage, setHighlightedMessage] = useState<string | null>(
    null,
  );
  const scrollRef = useRef<HTMLDivElement>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const inboxRef = useRef<HTMLElement>(null);
  const inboxSearchRef = useRef<HTMLInputElement>(null);
  const conversationHeading = useRef<HTMLHeadingElement>(null);
  const stickToBottom = useRef(true);
  const mounted = useRef(false);
  const draftRef = useRef(new Map<string, string>());
  const [isModalOpen, setIsModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [previewFile, setPreviewFile] = useState<{
    file: File;
    type: "image" | "video" | "audio" | "file";
  } | null>(null);
  const [uploading, setUploading] = useState(false);
  const voice = useVoiceRecorder(activeConversation?._id, setNotice);

  // Phase 1 State
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [showReactionPicker, setShowReactionPicker] = useState<string | null>(
    null,
  );
  const [showReportModal, setShowReportModal] = useState<{
    userId: string;
    username: string;
    messageId?: string;
  } | null>(null);
  const [showGroupSettings, setShowGroupSettings] = useState(false);
  const [showSearchPanel, setShowSearchPanel] = useState(false);
  const [searchFilter, setSearchFilter] = useState<SearchFilterType[]>(["all"]);
  const [showForwardModal, setShowForwardModal] = useState<{
    messageId: string;
  } | null>(null);
  const [showStarredMessages, setShowStarredMessages] = useState(false);
  const [forwardLoading, setForwardLoading] = useState(false);
  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Responsive State
  const [showSidebar, setShowSidebar] = useState(!activeConversation);
  const [listQuery, setListQuery] = useState("");
  const [listFilter, setListFilter] =
    useState<(typeof inboxFilters)[number]>("All");
  const [selectedFolder, setSelectedFolder] = useState("");
  const folderNames = [
    ...new Set(
      conversations
        .map((conversation) => conversation.preferences?.folder)
        .filter((name): name is string => Boolean(name)),
    ),
  ].sort();
  const activeFolder = folderNames.includes(selectedFolder)
    ? selectedFolder
    : "";

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    };
  }, []);

  useEffect(() => {
    if (
      !activeConversation ||
      !user ||
      (showSidebar && window.innerWidth < 768) ||
      !socketConnected
    )
      return;
    const root = scrollRef.current;
    if (!root) return;
    const unreadIds = new Set(
      messages
        .filter(
          (message) =>
            !message.deletedAt &&
            referenceId(message.senderId) !== user._id &&
            !message.readBy?.includes(user._id),
        )
        .map((message) => message._id),
    );
    const visible = () =>
      !document.hidden &&
      (!showSidebar || !window.matchMedia("(max-width: 767px)").matches);
    const observer = new IntersectionObserver(
      (entries) => {
        if (!visible()) return;
        for (const entry of entries)
          if (entry.isIntersecting) markAsRead(entry.target.id.slice(8));
      },
      { root, threshold: 0.01 },
    );
    const observe = () => {
      observer.disconnect();
      if (!visible()) return;
      for (const id of unreadIds) {
        const element = document.getElementById("message-" + id);
        if (element) observer.observe(element);
      }
    };
    observe();
    document.addEventListener("visibilitychange", observe);
    window.addEventListener("resize", observe);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", observe);
      window.removeEventListener("resize", observe);
    };
  }, [
    messages,
    activeConversation,
    user,
    markAsRead,
    showSidebar,
    socketConnected,
  ]);

  const totalUnread = conversations.reduce(
    (total, conversation) =>
      total +
      (conversation.preferences?.archived
        ? 0
        : (conversation.unreadCount ?? 0)),
    0,
  );
  useEffect(() => {
    document.title = totalUnread ? `(${totalUnread}) Pulse` : "Pulse";
    return () => {
      document.title = "Pulse";
    };
  }, [totalUnread]);

  useEffect(() => {
    if (notice) toast.error(notice, { id: "chat-action-error" });
  }, [notice]);

  useEffect(() => {
    if (socketError) toast.error(socketError, { id: "chat-connection-error" });
  }, [socketError]);

  useEffect(() => {
    if (stickToBottom.current && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [timeline, messagesLoading, activeConversation?._id]);

  useEffect(() => {
    const next = messages.reduce(
      (expiry, message) =>
        message.expiresAt
          ? Math.min(expiry, new Date(message.expiresAt).getTime())
          : expiry,
      Infinity,
    );
    if (!Number.isFinite(next)) return;
    const timer = window.setTimeout(
      pruneExpired,
      Math.max(0, Math.min(next - Date.now(), 2147483647)),
    );
    return () => clearTimeout(timer);
  }, [messages, pruneExpired]);

  const selectConversation = (conversation: Conversation) => {
    if (activeConversation?._id !== conversation._id) {
      voice.discard();
      if (activeConversation && !editingMessageId)
        draftRef.current.set(activeConversation._id, messageInput);
      setMessageInput(draftRef.current.get(conversation._id) || "");
      setEditingMessageId(null);
      setPreviewFile(null);
      setNotice("");
      stickToBottom.current = true;
      setShowJump(false);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
    void setActiveConversation(conversation);
    setShowSidebar(false);
    if (window.matchMedia("(max-width: 767px)").matches) {
      requestAnimationFrame(() =>
        conversationHeading.current?.focus({ preventScroll: true }),
      );
    }
  };

  const openIncomingRef = useRef<(conversationId: string) => void>(() => {});
  useEffect(() => {
    openIncomingRef.current = (conversationId) => {
      const conversation = useChatStore.getState().conversations.find(
        (item) => item._id === conversationId,
      );
      if (conversation) selectConversation(conversation);
      else setUrlParams({ conv: conversationId });
      dismissIncomingNotice();
    };
  });

  useEffect(() => {
    if (!incomingNotice) return;
    const id = toast.custom(
      (notification) => (
        <aside
          className="pulse-incoming-notice"
          aria-label="New message notification"
          data-visible={notification.visible}
        >
          <Bell size={18} aria-hidden="true" />
          <div role="status">
            <strong>{incomingNotice.title}</strong>
            <span>New message</span>
          </div>
          <Button
            size="sm"
            type="button"
            onClick={() => openIncomingRef.current(incomingNotice.conversationId)}
          >
            Open chat
          </Button>
          <button
            type="button"
            className="pulse-icon"
            aria-label="Dismiss notification"
            onClick={dismissIncomingNotice}
          >
            <X size={17} />
          </button>
        </aside>
      ),
      { id: "incoming-message", duration: 6000 },
    );
    const timer = window.setTimeout(dismissIncomingNotice, 6000);
    return () => {
      clearTimeout(timer);
      toast.dismiss(id);
    };
  }, [incomingNotice, dismissIncomingNotice]);

  const backToInbox = () => {
    voice.discard();
    setShowSidebar(true);
    requestAnimationFrame(() => {
      const inbox = inboxRef.current;
      const target =
        inbox?.querySelector<HTMLElement>('[aria-current="true"]') ??
        inbox?.querySelector("h1");
      target?.focus({ preventScroll: true });
    });
  };

  useEffect(() => {
    if (!pendingConversationId || conversationsLoading) return;
    const conversation = conversations.find(
      (item) => item._id === pendingConversationId,
    );
    if (conversation) {
      void setActiveConversation(conversation);
      setShowSidebar(false);
    }
    setUrlParams(
      (params) => {
        const updated = new URLSearchParams(params);
        updated.delete("conv");
        return updated;
      },
      { replace: true },
    );
  }, [
    conversations,
    conversationsLoading,
    pendingConversationId,
    setActiveConversation,
    setUrlParams,
  ]);

  useEffect(() => {
    if (!highlightedMessage || messagesLoading) return;
    document
      .getElementById("message-" + highlightedMessage)
      ?.scrollIntoView({ block: "center" });
    const timer = setTimeout(() => setHighlightedMessage(null), 2200);
    return () => clearTimeout(timer);
  }, [highlightedMessage, messagesLoading]);

  const jumpToMessage = async (
    conversation: Conversation,
    messageId: string,
  ) => {
    selectConversation(conversation);
    stickToBottom.current = false;
    const state = useChatStore.getState();
    if (!state.messages.some((message) => message._id === messageId)) {
      await fetchMessages(conversation._id, false, messageId);
    }
    if (useChatStore.getState().activeConversation?._id !== conversation._id)
      return;
    setHighlightedMessage(messageId);
  };

  const loadEarlier = async () => {
    if (!activeConversation || !scrollRef.current) return;
    const el = scrollRef.current;
    const previousHeight = el.scrollHeight;
    const previousTop = el.scrollTop;
    stickToBottom.current = false;
    await fetchMessages(activeConversation._id, true);
    requestAnimationFrame(() => {
      if (
        scrollRef.current === el &&
        useChatStore.getState().activeConversation?._id ===
          activeConversation._id
      ) {
        el.scrollTop = previousTop + el.scrollHeight - previousHeight;
      }
    });
  };

  const handleUpload = async (
    file: File,
    type: "image" | "video" | "audio" | "file",
    conversation = activeConversation,
  ) => {
    if (!conversation) return false;
    if (file.size > 50 * 1024 * 1024) {
      setNotice("Files must be 50 MB or smaller.");
      return false;
    }
    setUploading(true);
    setNotice("");
    const formData = new FormData();
    formData.append("file", file);
    try {
      const { data } = await api.post("/uploads", formData);
      return await sendMessage(data.url, type, undefined, conversation);
    } catch (error) {
      setNotice(errorMessage(error, "Upload failed. Try again."));
      return false;
    } finally {
      setUploading(false);
    }
  };

  const sendVoiceNote = async () => {
    const conversation = activeConversation;
    if (!conversation || uploading) return;
    const file = await voice.finish();
    const stillInConversation = () =>
      mounted.current &&
      useChatStore.getState().activeConversation?._id === conversation._id;
    if (!file || !stillInConversation()) return;
    stickToBottom.current = true;
    if (
      (await handleUpload(file, "audio", conversation)) &&
      stillInConversation()
    ) {
      voice.discard();
      requestAnimationFrame(() => composerRef.current?.focus());
    }
  };

  const inferType = (file: File): "image" | "video" | "audio" | "file" => {
    const t = file.type;
    if (t.startsWith("image/")) return "image";
    if (t.startsWith("video/")) return "video";
    if (t.startsWith("audio/")) return "audio";
    return "file";
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 50 * 1024 * 1024) {
      setNotice("Files must be 50 MB or smaller.");
      e.target.value = "";
      return;
    }
    setPreviewFile({ file, type: inferType(file) });
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const value = e.target.value;
    setMessageInput(value);

    if (value && !typingTimeoutRef.current) {
      startTyping();
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(() => {
      stopTyping();
      typingTimeoutRef.current = null;
    }, 500);
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = activeConversation;
    const text = messageInput.trim();
    if (!target || !text || sending) return;

    setSending(true);
    setNotice("");
    stickToBottom.current = true;
    setShowJump(false);
    try {
      const sent = editingMessageId
        ? await editMessage(editingMessageId, text)
        : await sendMessage(text, "text", replyingTo?._id, target);
      if (!sent) return;
      draftRef.current.delete(target._id);
      if (useChatStore.getState().activeConversation?._id === target._id) {
        setMessageInput("");
        setEditingMessageId(null);
        stopTyping();
        requestAnimationFrame(() => composerRef.current?.focus());
      }
    } finally {
      setSending(false);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = null;
    }
  };

  const handleCall = (type: "voice" | "video") => {
    if (!activeConversation) return;
    if (activeConversation.type === "group") {
      openGroupCall(activeConversation, type);
      return;
    }
    const recipient = getOtherParticipant(activeConversation, user?._id);
    if (recipient) initiateCall(recipient._id, type);
  };

  const openStarred = () => {
    void fetchStarredMessages();
    setShowStarredMessages(true);
  };

  const runSearch = (query: string, filters = searchFilter) => {
    void searchMessages(
      query,
      filters.includes("all") ? undefined : filters.join(","),
    );
  };

  const searchTerm = searchQuery.trim().toLowerCase();
  const localResults = searchTerm
    ? messages.filter(
        (message) =>
          message.isEncrypted &&
          !message.deletedAt &&
          !message.content.startsWith("Encrypted message ·") &&
          message.content.toLowerCase().includes(searchTerm) &&
          (searchFilter.includes("all") ||
            searchFilter.includes("text") ||
            (searchFilter.includes("link") &&
              /https?:\/\//i.test(message.content))),
      )
    : [];
  const visibleConversations = conversations.filter((conv) => {
    if (Boolean(conv.preferences?.archived) !== (listFilter === "Archived"))
      return false;
    if (activeFolder && activeFolder !== conv.preferences?.folder) return false;
    const query = listQuery.trim().toLowerCase();
    if (query) {
      const haystack =
        `${getConversationDisplayName(conv, user?._id)} ${getLastMessagePreview(conv)}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    if (listFilter === "Unread") return Boolean(conv.unreadCount);
    if (listFilter === "Direct") return conv.type !== "group";
    if (listFilter === "Groups") return conv.type === "group";
    return true;
  });

  return (
    <div
      className="pulse-app"
      data-pane={showSidebar ? "inbox" : "conversation"}
    >
      <nav className="pulse-rail" aria-label="Workspace">
        <Link to="/" className="pulse-mark" aria-label="Pulse">
          <Activity size={23} />
        </Link>
        <div className="pulse-rail-items">
          <button
            type="button"
            className="pulse-icon pulse-rail-active"
            aria-label="Inbox"
            aria-current="page"
            onClick={() => {
              voice.discard();
              setShowSidebar(true);
              void setActiveConversation(null);
            }}
          >
            <MessageSquare size={20} />
          </button>
          <button
            type="button"
            className="pulse-icon"
            aria-label="Starred messages"
            title="Starred messages"
            onClick={openStarred}
          >
            <Star size={20} />
          </button>
          <button
            type="button"
            className="pulse-icon"
            title="Recent calls"
            aria-label="Recent calls"
            onClick={() => setShowCalls(true)}
          >
            <History size={20} />
          </button>
        </div>
        <div className="pulse-rail-items pulse-rail-bottom">
          <AppearanceButton iconSize={19} />
          {isModerator && (
            <Link
              to="/admin"
              className="pulse-icon"
              aria-label="Moderation"
              title="Moderation"
            >
              <Shield size={19} />
            </Link>
          )}
          <button
            type="button"
            className="pulse-icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={() => void logout()}
          >
            <LogOut size={19} />
          </button>
          <Link
            to="/profile"
            className="pulse-avatar pulse-avatar-self"
            aria-label="My profile"
            title="My profile"
          >
            <span>{user?.username?.charAt(0).toUpperCase()}</span>
            {user?.avatarUrl && <MediaImage source={user.avatarUrl} />}
          </Link>
        </div>
      </nav>

      <aside
        ref={inboxRef}
        className={cn("pulse-inbox", !showSidebar && "pulse-inbox-hidden")}
        aria-label="Conversations"
      >
        <div className="pulse-inbox-header">
          <div className="pulse-mobile-brand">
            <span className="pulse-mark">
              <Activity size={19} />
            </span>{" "}
            Pulse
          </div>
          <div className="pulse-inbox-title">
            <div>
              <h1 tabIndex={-1}>Inbox</h1>
              <p>
                {conversations.length}{" "}
                {conversations.length === 1 ? "conversation" : "conversations"}
              </p>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                className="pulse-icon pulse-mobile-only"
                aria-label="Recent calls"
                onClick={() => setShowCalls(true)}
              >
                <History size={20} />
              </button>
              <button
                type="button"
                className="dui-btn dui-btn-primary dui-btn-square pulse-primary pulse-square"
                title="New chat"
                aria-label="New chat"
                onClick={() => setIsModalOpen(true)}
              >
                <SquarePen size={19} />
              </button>
            </div>
          </div>

          <div className="pulse-inbox-search">
            <div className="absolute inset-y-0 left-3 flex items-center pointer-events-none text-text-tertiary">
              <SearchIcon size={16} />
            </div>
            <input
              ref={inboxSearchRef}
              type="search"
              value={listQuery}
              onChange={(event) => setListQuery(event.target.value)}
              placeholder="Find a conversation"
              aria-label="Find a conversation"
              maxLength={100}
            />
            {listQuery && (
              <button
                className="pulse-icon pulse-inbox-clear"
                type="button"
                aria-label="Clear conversation search"
                onClick={() => {
                  setListQuery("");
                  inboxSearchRef.current?.focus();
                }}
              >
                <X size={15} />
              </button>
            )}
          </div>

          <div
            className="pulse-filters pulse-inbox-filters"
            role="group"
            aria-label="Filter conversations"
            style={
              {
                "--filter-index": inboxFilters.indexOf(listFilter),
              } as React.CSSProperties
            }
          >
            {inboxFilters.map((filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setListFilter(filter)}
                aria-pressed={listFilter === filter}
                className="pulse-filter"
              >
                {filter}
                {filter === "Unread" && totalUnread > 0 && (
                  <span
                    className="pulse-unread-filter-count"
                    title={`${totalUnread} unread messages`}
                    aria-hidden="true"
                  >
                    {totalUnread > 99 ? "99+" : totalUnread}
                  </span>
                )}
              </button>
            ))}
          </div>
          {folderNames.length > 0 && (
            <label className="pulse-folder-filter">
              <Folder size={16} />
              <Select
                value={activeFolder}
                aria-label="Filter by folder"
                onChange={(event) => setSelectedFolder(event.target.value)}
              >
                <option value="">All folders</option>
                {folderNames.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </Select>
            </label>
          )}
        </div>

        {/* Conversation List */}
        <div className="pulse-inbox-list">
          {conversationsLoading ? (
            <div className="pulse-inbox-skeleton" role="status">
              <span className="sr-only">Loading conversations…</span>
              {[0, 1, 2].map((item) => (
                <div key={item} aria-hidden="true">
                  <i className="dui-skeleton" />
                  <span className="dui-skeleton" />
                </div>
              ))}
            </div>
          ) : (
            visibleConversations.length === 0 && (
              <div className="pulse-list-empty pulse-enter">
                <span className="pulse-empty-icon">
                  <MessageSquare size={22} />
                </span>
                <p>
                  {conversations.length === 0
                    ? "Your inbox is empty"
                    : "No matching conversations"}
                </p>
                {conversations.length === 0 && (
                  <button
                    className="pulse-text-button"
                    onClick={() => setIsModalOpen(true)}
                  >
                    Start a chat
                  </button>
                )}
              </div>
            )
          )}
          {!activeConversation && socketError && (
            <div className="pulse-inbox-error" role="alert">
              {socketError}
              <button
                className="pulse-text-button"
                onClick={() => {
                  clearSocketError();
                  void fetchConversations();
                }}
              >
                Retry
              </button>
            </div>
          )}
          {visibleConversations.map((conv) => {
            const other = getOtherParticipant(conv, user?._id);
            const isActive = activeConversation?._id === conv._id;
            const unread = conv.unreadCount ?? 0;
            return (
              <button
                key={conv._id}
                type="button"
                className="pulse-chat-row"
                aria-current={isActive ? "true" : undefined}
                onClick={() => selectConversation(conv)}
              >
                <div
                  className={cn(
                    "pulse-avatar",
                    conv.type === "group" && "pulse-avatar-group",
                  )}
                >
                  {conv.type === "group" ? (
                    conv.groupImage ? (
                      <MediaImage
                        source={conv.groupImage}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-surface-variant text-text-secondary flex items-center justify-center">
                        <Users size={24} />
                      </div>
                    )
                  ) : other?.avatarUrl ? (
                    <MediaImage
                      source={other.avatarUrl}
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-primary/15 text-primary flex items-center justify-center text-lg font-semibold">
                      {other?.username?.charAt(0).toUpperCase()}
                    </div>
                  )}
                  {conv.type !== "group" && other?.isOnline && (
                    <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-success border-2 border-surface" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex justify-between items-baseline mb-0.5 gap-2">
                    <h4 className="pulse-chat-name">
                      {getConversationDisplayName(conv, user?._id)}
                    </h4>
                    <span className="pulse-chat-time">
                      {conv.lastMessageId?.createdAt
                        ? new Date(
                            conv.lastMessageId.createdAt,
                          ).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : ""}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {conv.preferences?.pinned && (
                      <Pin
                        size={13}
                        className="shrink-0 text-primary"
                        aria-label="Pinned"
                      />
                    )}
                    {conv.preferences?.muted && (
                      <BellOff
                        size={13}
                        className="shrink-0 text-text-tertiary"
                        aria-label="Muted"
                      />
                    )}
                    <p
                      className={cn(
                        "pulse-chat-preview truncate flex-1",
                        unread
                          ? "text-text-primary font-medium"
                          : "text-text-secondary",
                      )}
                    >
                      {getLastMessagePreview(conv)}
                    </p>
                    {unread > 0 && (
                      <span
                        className="dui-badge pulse-unread"
                        aria-label={`${unread} unread ${unread === 1 ? "message" : "messages"}`}
                      >
                        {unread > 99 ? "99+" : unread}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        <div className="pulse-inbox-footer">
          <span className="pulse-connection" role="status">
            <i data-online={socketConnected} />
            {socketConnected ? "Connected" : "Live updates offline"}
          </span>
          <div className="pulse-mobile-actions">
            <button
              className="pulse-icon"
              aria-label="Starred messages"
              onClick={openStarred}
            >
              <Star size={17} />
            </button>
            <AppearanceButton iconSize={17} />
            <Link to="/profile" className="pulse-icon" aria-label="My profile">
              <Settings size={17} />
            </Link>
            {isModerator && (
              <Link to="/admin" className="pulse-icon" aria-label="Moderation">
                <Shield size={17} />
              </Link>
            )}
            <button
              className="pulse-icon"
              aria-label="Sign out"
              onClick={() => void logout()}
            >
              <LogOut size={17} />
            </button>
          </div>
        </div>
      </aside>

      <main
        {...chatTheme.attributes}
        className={cn(
          "pulse-main",
          chatTheme.attributes?.className,
          showSidebar && "pulse-main-hidden",
        )}
        style={
          chatTheme.accentColor
            ? ({
                "--color-primary-500": chatTheme.accentColor,
                "--pulse-ink": accentInk(chatTheme.accentColor),
              } as React.CSSProperties)
            : undefined
        }
      >
        {activeConversation ? (
          <>
            <div className="pulse-chat-header">
              <div className="pulse-chat-heading">
                <Button
                  size="icon"
                  variant="ghost"
                  className="md:hidden text-text-secondary hover:text-text-primary"
                  aria-label="Back to inbox"
                  onClick={backToInbox}
                >
                  <ArrowLeft size={20} />
                </Button>
                <div className="pulse-avatar">
                  {activeConversation.type === "group" ? (
                    activeConversation.groupImage ? (
                      <MediaImage
                        source={activeConversation.groupImage}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-primary/20 flex items-center justify-center">
                        <Users size={20} className="text-primary" />
                      </div>
                    )
                  ) : getOtherParticipant(activeConversation!, user?._id)
                      ?.avatarUrl ? (
                    <MediaImage
                      source={
                        getOtherParticipant(activeConversation!, user?._id)
                          ?.avatarUrl
                      }
                      alt=""
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-primary/20 flex items-center justify-center text-base font-medium text-primary">
                      {getOtherParticipant(activeConversation!, user?._id)
                        ?.username?.charAt(0)
                        .toUpperCase()}
                    </div>
                  )}
                </div>
                <div
                  className="pulse-conversation-identity pulse-enter"
                  key={activeConversation._id}
                >
                  <div className="flex items-center gap-2">
                    <h2
                      className="pulse-chat-name"
                      ref={conversationHeading}
                      tabIndex={-1}
                    >
                      {getConversationDisplayName(
                        activeConversation!,
                        user?._id,
                      )}
                    </h2>
                    {(activeConversation.groupEncryptionEnabled ||
                      encryptionEnabled.get(activeConversation._id)) && (
                      <span
                        className="pulse-chat-lock"
                        title="End-to-end encrypted text"
                        aria-label="End-to-end encrypted text"
                      >
                        <Lock size={14} className="text-success" />
                      </span>
                    )}
                  </div>
                  <p
                    className="pulse-presence"
                    data-online={
                      getOtherParticipant(activeConversation, user?._id)
                        ?.isOnline && activeConversation.type !== "group"
                    }
                  >
                    {presenceLabel(activeConversation, user?._id)}
                  </p>
                </div>
              </div>

              <div
                className="pulse-chat-actions"
                data-group={activeConversation.type === "group"}
              >
                <button
                  type="button"
                  className="pulse-icon"
                  title="Search messages"
                  aria-label="Search messages"
                  onClick={() => setShowSearchPanel(true)}
                >
                  <SearchIcon size={19} />
                </button>
                {!liveGroupCall && (
                  <>
                    <button
                      type="button"
                      className="pulse-icon"
                      title={
                        activeConversation.type === "group"
                          ? "Group voice call"
                          : "Voice call"
                      }
                      aria-label={
                        activeConversation.type === "group"
                          ? "Group voice call"
                          : "Voice call"
                      }
                      onClick={() => handleCall("voice")}
                    >
                      <Phone size={18} />
                    </button>
                    <button
                      type="button"
                      className="pulse-icon"
                      title={
                        activeConversation.type === "group"
                          ? "Group video call"
                          : "Video call"
                      }
                      aria-label={
                        activeConversation.type === "group"
                          ? "Group video call"
                          : "Video call"
                      }
                      onClick={() => handleCall("video")}
                    >
                      <VideoIcon size={20} />
                    </button>
                  </>
                )}
                {activeConversation.type === "group" && (
                  <button
                    type="button"
                    className="pulse-icon"
                    title="Group settings"
                    aria-label="Group settings"
                    onClick={() => setShowGroupSettings(true)}
                  >
                    <Settings size={19} />
                  </button>
                )}
                <button
                  type="button"
                  className="pulse-icon"
                  title="Conversation tools"
                  aria-label="Conversation tools"
                  onClick={() => setShowTools(true)}
                >
                  <Ellipsis size={21} />
                </button>
              </div>
            </div>

            {liveGroupCall && (
              <div
                className="pulse-live-group-call pulse-enter"
                aria-label="Live group call"
              >
                {liveGroupCall.type === "video" ? (
                  <VideoIcon size={18} />
                ) : (
                  <Phone size={17} />
                )}
                <div>
                  <strong>
                    {liveGroupCall.type === "video"
                      ? "Group video call"
                      : "Group voice call"}
                  </strong>
                  <span>
                    {liveGroupCall.members.length} in call
                    {liveGroupCall.members.length >= 6 ? " · Full" : ""}
                  </span>
                </div>
                <Button
                  size="sm"
                  type="button"
                  disabled={liveGroupCall.members.length >= 6}
                  onClick={() => handleCall(liveGroupCall.type)}
                >
                  Join call
                </Button>
              </div>
            )}

            {/* Pinned */}
            <PinnedMessages
              pinnedMessageId={activeConversation.pinnedMessageId}
              messages={messages}
              canPin={
                activeConversation.type === "private" ||
                (activeConversation.admins || []).some(
                  (admin) => referenceId(admin) === user?._id,
                )
              }
              onUnpin={() => pinMessage(activeConversation!._id)}
            />

            {(notice || socketError) && (
              <div className="pulse-notice" role="alert">
                <span>{notice || socketError}</span>
                <button
                  type="button"
                  aria-label="Dismiss"
                  onClick={() => {
                    setNotice("");
                    clearSocketError();
                  }}
                >
                  <X size={17} />
                </button>
              </div>
            )}
            <div
              className="pulse-history"
              key={activeConversation._id}
              ref={scrollRef}
              onScroll={() => {
                const el = scrollRef.current;
                if (!el) return;
                stickToBottom.current =
                  el.scrollHeight - el.scrollTop - el.clientHeight < 100;
                setShowJump(!stickToBottom.current);
              }}
            >
              <div
                className="pulse-thread"
                role="log"
                aria-label="Messages"
                aria-busy={messagesLoading}
              >
                {messagesError ? (
                  <div className="pulse-thread-empty" role="alert">
                    <p>{messagesError}</p>
                    <button
                      className="pulse-text-button"
                      onClick={() => void fetchMessages(activeConversation._id)}
                    >
                      Retry
                    </button>
                  </div>
                ) : messagesLoading ? (
                  <div className="pulse-thread-skeleton" role="status">
                    <span className="sr-only">Loading messages…</span>
                    <i className="dui-skeleton" />
                    <i className="dui-skeleton" />
                    <i className="dui-skeleton" />
                  </div>
                ) : (
                  timeline.length === 0 && (
                    <div className="pulse-thread-empty pulse-enter">
                      <div className="pulse-empty-icon">
                        <MessageSquare size={26} />
                      </div>
                      <p>This is the start of your conversation.</p>
                    </div>
                  )
                )}
                {historyAnchor && (
                  <button
                    className="pulse-text-button pulse-history-button"
                    onClick={() => {
                      stickToBottom.current = true;
                      void fetchMessages(activeConversation._id);
                    }}
                  >
                    Back to latest messages
                  </button>
                )}
                {hasOlderMessages && !messagesLoading && (
                  <button
                    type="button"
                    className="pulse-text-button pulse-history-button"
                    disabled={historyLoading}
                    onClick={() => void loadEarlier()}
                  >
                    {historyLoading ? "Loading…" : "Load earlier messages"}
                  </button>
                )}
                {!messagesLoading && (
                  <AnimatePresence initial={false}>
                    {timeline.map((msg, i) => {
                      const previous = timeline[i - 1];
                      const dateChanged =
                        !previous ||
                        new Date(previous.createdAt).toDateString() !==
                          new Date(msg.createdAt).toDateString();
                      const dateDivider = dateChanged && (
                        <div className="pulse-date">
                          <span>{dayLabel(msg.createdAt)}</span>
                        </div>
                      );
                      if ("kind" in msg)
                        return (
                          <Fragment key={msg._id}>
                            {dateDivider}
                            <CallActivityCard
                              entry={msg}
                              outgoing={msg.callerId === user?._id}
                              onCall={() => handleCall(msg.type)}
                            />
                          </Fragment>
                        );
                      const isOwnMessage =
                        referenceId(msg.senderId) === user?._id;
                      const seen = msg.readBy?.some((reader) => {
                        const readerId = referenceId(reader);
                        return Boolean(readerId && readerId !== user?._id);
                      });
                      const canEdit =
                        isOwnMessage &&
                        msg.type === "text" &&
                        !msg.isEncrypted &&
                        !msg.deletedAt &&
                        Date.now() - new Date(msg.createdAt).getTime() <
                          15 * 60 * 1000;

                      const sender =
                        typeof msg.senderId === "object" && msg.senderId
                          ? msg.senderId.username
                          : undefined;

                      return (
                        <Fragment key={msg._id}>
                          {dateDivider}
                          <motion.div
                            id={"message-" + msg._id}
                            initial={
                              animations && !reduceMotion
                                ? { opacity: 0, y: 8 }
                                : false
                            }
                            animate={{ opacity: 1, y: 0 }}
                            transition={{
                              duration: 0.22,
                              ease: [0.22, 1, 0.36, 1],
                            }}
                            className={cn(
                              "pulse-message-row",
                              isOwnMessage ? "justify-end" : "justify-start",
                            )}
                          >
                            <div
                              className={cn(
                                "pulse-bubble",
                                highlightedMessage === msg._id &&
                                  "pulse-bubble-highlight",
                                isOwnMessage &&
                                  useGradient &&
                                  "pulse-bubble-gradient",
                                isOwnMessage
                                  ? "pulse-bubble-own"
                                  : "pulse-bubble-other",
                              )}
                            >
                              {!isOwnMessage &&
                                activeConversation.type === "group" &&
                                sender && (
                                  <p className="pulse-sender">{sender}</p>
                                )}
                              {/* Reply Context */}
                              {msg.replyTo && (
                                <div className="mb-2 pb-2 border-b border-border-variant">
                                  <p className="text-xs opacity-70">
                                    Replying to{" "}
                                    {(typeof msg.replyTo.senderId ===
                                      "object" &&
                                      msg.replyTo.senderId?.username) ||
                                      "User"}
                                  </p>
                                  <p className="text-xs opacity-80 truncate">
                                    {msg.replyTo.content}
                                  </p>
                                </div>
                              )}

                              {msg.isEncrypted && !msg.deletedAt && (
                                <div className="pulse-encrypted">
                                  <Lock size={11} /> Encrypted
                                </div>
                              )}
                              {msg.announcement && !msg.deletedAt && (
                                <div className="pulse-encrypted">
                                  <Megaphone size={14} /> Announcement
                                </div>
                              )}
                              {/* Message Content */}
                              {msg.deletedAt ? (
                                <p className="pulse-deleted">
                                  This message was deleted
                                </p>
                              ) : msg.type === "poll" && msg.poll ? (
                                <PollCard
                                  messageId={msg._id}
                                  question={msg.content}
                                  poll={msg.poll}
                                />
                              ) : msg.type === "image" ? (
                                <MediaImage
                                  attachment
                                  source={msg.content}
                                  alt="Attachment"
                                  className="pulse-message-image"
                                />
                              ) : msg.type === "video" ? (
                                <VideoPlayer url={msg.content} />
                              ) : msg.type === "audio" ? (
                                <VoiceNotePlayer url={msg.content} />
                              ) : msg.type === "file" ? (
                                <DocumentViewer url={msg.content} />
                              ) : (
                                <p className="pulse-message-text">
                                  {msg.content}
                                </p>
                              )}

                              {/* Reactions */}
                              {!msg.deletedAt &&
                                msg.reactions &&
                                msg.reactions.length > 0 && (
                                  <div className="flex gap-1 mt-2 flex-wrap">
                                    {Object.entries(
                                      msg.reactions.reduce(
                                        (acc, r) => {
                                          acc[r.emoji] =
                                            (acc[r.emoji] || 0) + 1;
                                          return acc;
                                        },
                                        {} as Record<string, number>,
                                      ),
                                    ).map(([emoji, count]) => (
                                      <button
                                        key={emoji}
                                        onClick={() =>
                                          reactToMessage(msg._id, emoji)
                                        }
                                        className="text-xs bg-surface-variant px-2 py-1 rounded-full hover:bg-surface-hover transition-colors"
                                      >
                                        {emoji} {count}
                                      </button>
                                    ))}
                                  </div>
                                )}

                              <div className="pulse-message-meta">
                                {msg.expiresAt && (
                                  <span
                                    title={
                                      "Disappears " +
                                      new Date(msg.expiresAt).toLocaleString()
                                    }
                                  >
                                    <Timer size={13} />
                                  </span>
                                )}
                                {msg.editedAt && <span>edited</span>}
                                <time dateTime={msg.createdAt}>
                                  {new Date(msg.createdAt).toLocaleTimeString(
                                    [],
                                    { hour: "numeric", minute: "2-digit" },
                                  )}
                                </time>
                                {isOwnMessage && (
                                  <span
                                    className="pulse-receipt"
                                    data-status={seen ? "seen" : "sent"}
                                    role="img"
                                    aria-label={seen ? "Seen" : "Sent"}
                                    title={seen ? "Seen" : "Sent"}
                                  >
                                    {seen ? (
                                      <CheckCheck
                                        size={16}
                                        aria-hidden="true"
                                      />
                                    ) : (
                                      <Check size={14} aria-hidden="true" />
                                    )}
                                  </span>
                                )}
                              </div>

                              {!msg.deletedAt && (
                                <div className="pulse-message-menu">
                                  <MessageContextMenu
                                    isOwnMessage={isOwnMessage}
                                    canEdit={canEdit}
                                    messageId={msg._id}
                                    canPin={
                                      activeConversation.type === "private" ||
                                      (activeConversation.admins || []).some(
                                        (admin) =>
                                          referenceId(admin) === user?._id,
                                      )
                                    }
                                    isPinned={
                                      msg._id ===
                                      activeConversation.pinnedMessageId
                                    }
                                    isStarred={(msg.starredBy || []).some(
                                      (id) => referenceId(id) === user?._id,
                                    )}
                                    onPin={(mid) =>
                                      void pinMessage(
                                        activeConversation._id,
                                        mid,
                                      )
                                    }
                                    onStar={() =>
                                      (msg.starredBy || []).some(
                                        (id) => referenceId(id) === user?._id,
                                      )
                                        ? unstarMessage(msg._id)
                                        : starMessage(msg._id)
                                    }
                                    onEdit={() => {
                                      if (!editingMessageId)
                                        draftRef.current.set(
                                          activeConversation._id,
                                          messageInput,
                                        );
                                      setEditingMessageId(msg._id);
                                      setMessageInput(msg.content);
                                    }}
                                    onDelete={async () => {
                                      if (confirm("Delete this message?")) {
                                        await deleteMessage(msg._id);
                                      }
                                    }}
                                    onReply={() => setReplyingTo(msg)}
                                    onForward={
                                      msg.isEncrypted ||
                                      activeConversation.antiForwarding
                                        ? undefined
                                        : () =>
                                            setShowForwardModal({
                                              messageId: msg._id,
                                            })
                                    }
                                    onReport={() =>
                                      setShowReportModal({
                                        userId: referenceId(msg.senderId),
                                        username: sender || "User",
                                        messageId: msg._id,
                                      })
                                    }
                                    onReact={() =>
                                      setShowReactionPicker(msg._id)
                                    }
                                  />
                                </div>
                              )}

                              {/* Reaction Picker */}
                              {showReactionPicker === msg._id && (
                                <ReactionPicker
                                  messageId={msg._id}
                                  onClose={() => setShowReactionPicker(null)}
                                />
                              )}
                            </div>
                          </motion.div>
                        </Fragment>
                      );
                    })}
                  </AnimatePresence>
                )}
                <TypingIndicator />
              </div>
            </div>
            {showJump && (
              <button
                type="button"
                className="pulse-jump pulse-enter"
                aria-label="Scroll to latest"
                onClick={() => {
                  stickToBottom.current = true;
                  const history = scrollRef.current;
                  history?.scrollTo({
                    top: history.scrollHeight,
                    behavior:
                      animations && !reduceMotion ? "smooth" : "instant",
                  });
                }}
              >
                <ChevronDown size={19} />
              </button>
            )}

            {/* File preview before send */}
            {previewFile && (
              <div className="pulse-attachment-preview pulse-enter">
                <FilePreview
                  file={previewFile.file}
                  type={previewFile.type}
                  onUpload={async () => {
                    if (
                      await handleUpload(previewFile.file, previewFile.type)
                    ) {
                      setPreviewFile((current) =>
                        current === previewFile ? null : current,
                      );
                    }
                  }}
                  onCancel={() => setPreviewFile(null)}
                  uploading={uploading}
                />
              </div>
            )}

            {/* Reply Preview */}
            {replyingTo && (
              <ReplyPreview
                replyingTo={replyingTo}
                onCancel={() => setReplyingTo(null)}
              />
            )}

            {editingMessageId && (
              <div className="pulse-edit-banner">
                Editing message
                <button
                  className="pulse-text-button"
                  type="button"
                  onClick={() => {
                    setEditingMessageId(null);
                    setMessageInput(
                      draftRef.current.get(activeConversation._id) || "",
                    );
                  }}
                >
                  Cancel
                </button>
              </div>
            )}
            {voice.capture ? (
              <VoiceRecorderPanel
                capture={voice.capture}
                uploading={uploading}
                onDiscard={() => {
                  voice.discard();
                  requestAnimationFrame(() => composerRef.current?.focus());
                }}
                onReview={() => void voice.finish()}
                onSend={() => void sendVoiceNote()}
              />
            ) : (
              <form onSubmit={handleSendMessage} className="pulse-composer">
                {/* Emoji / Sticker / GIF pickers */}
                {(showEmojiPicker || showStickerPicker || showGifPicker) && (
                  <div className="absolute bottom-full left-0 right-0 mb-2 z-40 px-4">
                    {showEmojiPicker && (
                      <div className="pulse-picker pulse-enter">
                        <div className="pulse-picker-tabs">
                          <button
                            type="button"
                            onClick={() => {
                              setShowEmojiPicker(false);
                              setShowStickerPicker(true);
                            }}
                          >
                            Stickers
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowEmojiPicker(false);
                              setShowGifPicker(true);
                            }}
                          >
                            GIFs
                          </button>
                        </div>
                        <EmojiPicker
                          onSelect={(emoji) =>
                            setMessageInput((s) => s + emoji)
                          }
                        />
                      </div>
                    )}
                    {showStickerPicker && (
                      <StickerPicker
                        onSelect={(s) => {
                          sendMessage(s, "text");
                          setShowStickerPicker(false);
                        }}
                      />
                    )}
                    {showGifPicker && (
                      <GifPicker
                        onSelect={(url) => {
                          sendMessage(url, "image");
                          setShowGifPicker(false);
                        }}
                      />
                    )}
                  </div>
                )}

                <input
                  type="file"
                  ref={fileInputRef}
                  className="hidden"
                  accept="image/*,video/*,audio/*,.pdf,.doc,.docx,.txt,.xls,.xlsx,application/pdf"
                  onChange={handleFileSelect}
                />

                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className={cn(
                    "text-text-secondary hover:bg-surface-hover",
                    showEmojiPicker && "bg-surface-active text-text-primary",
                  )}
                  aria-label="Emoji, stickers and GIFs"
                  aria-expanded={
                    showEmojiPicker || showStickerPicker || showGifPicker
                  }
                  onClick={() => {
                    setShowEmojiPicker((v) => !v);
                    setShowStickerPicker(false);
                    setShowGifPicker(false);
                  }}
                >
                  <Smile size={21} />
                </Button>

                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  className="text-text-secondary hover:bg-surface-hover"
                  aria-label="Attach file"
                  onClick={() => fileInputRef.current?.click()}
                >
                  <Paperclip size={20} />
                </Button>

                <textarea
                  ref={composerRef}
                  rows={1}
                  value={messageInput}
                  maxLength={8000}
                  onChange={handleInputChange}
                  onKeyDown={(event) => {
                    if (
                      event.key === "Enter" &&
                      !event.shiftKey &&
                      !event.nativeEvent.isComposing
                    ) {
                      event.preventDefault();
                      event.currentTarget.form?.requestSubmit();
                    }
                  }}
                  placeholder="Write a message…"
                  aria-label="Message"
                  disabled={uploading || sending}
                />

                <button
                  type="button"
                  className="pulse-icon"
                  aria-label="Record voice note"
                  title="Record voice note"
                  disabled={
                    uploading ||
                    sending ||
                    Boolean(editingMessageId) ||
                    Boolean(previewFile)
                  }
                  onClick={() => {
                    setNotice("");
                    setShowEmojiPicker(false);
                    setShowStickerPicker(false);
                    setShowGifPicker(false);
                    void voice.start();
                  }}
                >
                  <Mic size={21} />
                </button>
                <button
                  type="submit"
                  className="dui-btn dui-btn-primary dui-btn-square pulse-primary pulse-square"
                  aria-label={editingMessageId ? "Save edit" : "Send message"}
                  disabled={!messageInput.trim() || sending || uploading}
                >
                  {editingMessageId ? <Check size={19} /> : <Send size={18} />}
                </button>
              </form>
            )}
          </>
        ) : (
          <>
            <header className="pulse-workspace-header">
              <span>Pulse</span>
              <button
                type="button"
                className="pulse-icon pulse-mobile-only"
                aria-label="Back to inbox"
                onClick={backToInbox}
              >
                <ArrowLeft size={19} />
              </button>
            </header>
            <div className="pulse-empty">
              <div className="pulse-empty-graphic" aria-hidden="true">
                <div className="pulse-empty-orbit" />
                <div className="pulse-empty-orbit pulse-empty-orbit-outer" />
                <span className="pulse-empty-main-icon">
                  <MessageSquare size={39} strokeWidth={1.55} />
                </span>
                <span className="pulse-empty-mini-icon">
                  <Activity size={20} strokeWidth={1.7} />
                </span>
              </div>
              <h2>Start a conversation</h2>
              <p>Choose a chat from your inbox or start a new one.</p>
              <button
                className="dui-btn dui-btn-primary pulse-primary"
                type="button"
                onClick={() => setIsModalOpen(true)}
              >
                <Plus size={18} /> New chat
              </button>
            </div>
          </>
        )}
      </main>

      {isModalOpen && (
        <NewChatModal
          onClose={() => setIsModalOpen(false)}
          onCreated={selectConversation}
        />
      )}

      {showSearchPanel && (
        <Dialog
          title="Search messages"
          drawer
          onClose={() => {
            setShowSearchPanel(false);
            clearSearch();
          }}
        >
          <div className="pulse-search-controls">
            <SearchBar
              autoFocus
              onSearch={runSearch}
              placeholder="Search messages..."
            />
            <SearchFilters
              value={searchFilter}
              onChange={(v) => {
                setSearchFilter(v);
                if (searchQuery) runSearch(searchQuery, v);
              }}
            />
          </div>
          <div className="pulse-search-results">
            {searchError && (
              <div
                className="dui-alert dui-alert-error pulse-auth-error"
                role="alert"
              >
                {searchError}{" "}
                <button
                  type="button"
                  className="pulse-text-button"
                  onClick={() => runSearch(searchQuery)}
                >
                  Retry
                </button>
              </div>
            )}
            <SearchResults
              results={[...localResults, ...searchResults]}
              query={searchQuery}
              isLoading={searchLoading && localResults.length === 0}
              onResultClick={(msg) => {
                const cid = referenceId(msg.conversationId);
                const conv = conversations.find((c) => c._id === cid);
                if (conv) {
                  clearSearch();
                  setShowSearchPanel(false);
                  void jumpToMessage(conv, msg._id);
                }
              }}
            />
          </div>
        </Dialog>
      )}

      {showGroupSettings && activeConversation?.type === "group" && (
        <GroupSettings
          conversationId={activeConversation._id}
          onClose={() => setShowGroupSettings(false)}
        />
      )}
      {showReportModal && (
        <ReportUser
          userId={showReportModal.userId}
          username={showReportModal.username}
          messageId={showReportModal.messageId}
          conversationId={activeConversation?._id}
          onClose={() => setShowReportModal(null)}
        />
      )}

      {showForwardModal && (
        <ForwardModal
          messageId={showForwardModal.messageId}
          conversations={conversations}
          excludeConversationId={activeConversation?._id}
          loading={forwardLoading}
          encryptedTextBlocked={
            messages.find(
              (message) => message._id === showForwardModal.messageId,
            )?.type === "text"
          }
          onForward={async (mid, cid) => {
            setForwardLoading(true);
            try {
              await forwardMessage(mid, cid);
              setShowForwardModal(null);
            } catch (error) {
              setNotice(errorMessage(error, "Could not forward the message"));
              setShowForwardModal(null);
            } finally {
              setForwardLoading(false);
            }
          }}
          onClose={() => setShowForwardModal(null)}
        />
      )}

      {showCalls && (
        <CallHistory
          onClose={() => setShowCalls(false)}
          onCall={(id, type) => {
            setShowCalls(false);
            initiateCall(id, type);
          }}
        />
      )}
      {showTools && activeConversation && (
        <Dialog title="Conversation tools" onClose={() => setShowTools(false)}>
          <div className="pulse-dialog-body grid gap-1">
            <button
              className="pulse-tool-row"
              type="button"
              onClick={() => {
                setShowTools(false);
                setShowMedia(true);
              }}
            >
              <Images size={20} /> Shared media
            </button>
            {activeConversation.type === "group" && (
              <button
                className="pulse-tool-row"
                type="button"
                onClick={() => {
                  setShowTools(false);
                  setGroupComposer("poll");
                }}
              >
                <ChartNoAxesColumnIncreasing size={20} /> Create poll
              </button>
            )}
            {activeConversation.type === "group" && groupAdmin && (
              <button
                className="pulse-tool-row"
                type="button"
                onClick={() => {
                  setShowTools(false);
                  setGroupComposer("announcement");
                }}
              >
                <Megaphone size={20} /> New announcement
              </button>
            )}
            {activeConversation.type === "private" &&
              getOtherParticipant(activeConversation, user?._id) && (
                <Link
                  className="pulse-tool-row"
                  to={
                    "/profile/" +
                    getOtherParticipant(activeConversation, user?._id)?._id
                  }
                  onClick={() => setShowTools(false)}
                >
                  <UserRound size={20} /> View profile
                </Link>
              )}
            {activeConversation.type === "group" &&
              groupAdmin &&
              !activeConversation.groupEncryptionEnabled && (
                <button
                  className="pulse-tool-row"
                  type="button"
                  onClick={() => {
                    setShowTools(false);
                    setEncryptionError("");
                    setShowEnableEncryption(true);
                  }}
                >
                  <Lock size={19} /> Enable encrypted text
                </button>
              )}
            <div className="pulse-tool-divider" />
            <ConversationPreferences
              key={activeConversation._id}
              conversation={activeConversation}
            />
          </div>
        </Dialog>
      )}
      {showEnableEncryption && activeConversation && (
        <Dialog
          title="Enable encrypted text"
          onClose={() => {
            if (!encryptionPending) setShowEnableEncryption(false);
          }}
        >
          <div className="pulse-dialog-body text-sm text-text-secondary space-y-3">
            <p>
              New text messages will use a group key. Each member needs their
              registered encryption key on this browser.
            </p>
            <p>
              Existing messages, polls and attachments keep their current
              storage format.
            </p>
            {encryptionError && (
              <p
                className="dui-alert dui-alert-error pulse-auth-error"
                role="alert"
              >
                {encryptionError}
              </p>
            )}
          </div>
          <div className="pulse-dialog-foot">
            <button
              type="button"
              className="dui-btn dui-btn-primary pulse-primary"
              disabled={encryptionPending}
              onClick={async () => {
                setEncryptionError("");
                setEncryptionPending(true);
                try {
                  await useChatStore
                    .getState()
                    .enableGroupEncryption(activeConversation._id);
                  setShowEnableEncryption(false);
                } catch (reason) {
                  setEncryptionError(
                    errorMessage(reason, "Could not enable encrypted text"),
                  );
                } finally {
                  setEncryptionPending(false);
                }
              }}
            >
              {encryptionPending ? "Preparing keys…" : "Enable encryption"}
            </button>
          </div>
        </Dialog>
      )}
      {showMedia && activeConversation && (
        <SharedMedia
          conversationId={activeConversation._id}
          onClose={() => setShowMedia(false)}
          onJump={(id) => void jumpToMessage(activeConversation, id)}
        />
      )}
      {groupComposer && activeConversation && (
        <GroupMessageDialog
          conversationId={activeConversation._id}
          mode={groupComposer}
          encrypted={Boolean(activeConversation.groupEncryptionEnabled)}
          onClose={() => setGroupComposer(null)}
        />
      )}

      {showStarredMessages && (
        <StarredMessages
          starredMessages={starredMessages}
          conversations={conversations}
          onSelect={(conversation, messageId) => {
            void jumpToMessage(conversation, messageId);
          }}
          onClose={() => setShowStarredMessages(false)}
        />
      )}
    </div>
  );
}
