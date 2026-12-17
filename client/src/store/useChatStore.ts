import { create } from "zustand";
import type { CallType, GroupCallRoom } from "../utils/groupCall";
import { io, Socket } from "socket.io-client";
import api, { errorMessage, refreshSession, socketOrigin } from "../lib/api";
import { useAuthStore } from "./useAuthStore";
import { encryptMessage, decryptMessage } from "../utils/encryption";
import { keyManager } from "../services/keyManager";

export type ChatUser = {
  _id: string;
  username: string;
  avatarUrl?: string;
  email?: string;
  isOnline?: boolean;
  lastSeen?: string;
};

export type ChatUserRef = string | ChatUser;
type IdRef = string | { _id: string };

export function referenceId(value?: IdRef | null): string {
  return typeof value === "string" ? value : value?._id || "";
}

export interface MessagePoll {
  multiple: boolean;
  options: Array<{ text: string; votes: string[] }>;
}

export interface Message {
  _id: string;
  conversationId: string | { _id: string; name?: string; type?: string };
  senderId: ChatUserRef | null;
  content: string;
  createdAt: string;
  type: "text" | "image" | "video" | "audio" | "file" | "poll";
  readBy: string[];
  announcement?: boolean;
  poll?: MessagePoll;
  expiresAt?: string;
  isEncrypted?: boolean;
  encryptedContent?: string;
  encryptionIv?: string;
  encryptionTag?: string;
  encryptionAlgorithm?: string;
  encryptionEpoch?: string;
  replyTo?: {
    _id: string;
    content: string;
    senderId: ChatUserRef | null;
  };
  reactions?: Array<{
    userId: string;
    emoji: string;
    createdAt: string;
  }>;
  editedAt?: string;
  deletedAt?: string;
  starredBy?: IdRef[];
}

export interface CallActivity {
  kind: "call";
  _id: string;
  conversationId: string;
  callerId: string;
  receiverId?: string;
  group?: boolean;
  type: "voice" | "video";
  status: "completed" | "missed" | "cancelled" | "declined";
  duration?: number;
  createdAt: string;
}

export type TimelineEntry = Message | CallActivity;

export interface ConversationPreferences {
  pinned: boolean;
  archived: boolean;
  muted: boolean;
  folder: string;
}

export interface Conversation {
  _id: string;
  participants: ChatUser[];
  lastMessageId?: Message | null;
  type: "private" | "group";
  name?: string;
  groupImage?: string;
  isEncrypted?: boolean;
  groupEncryptionEnabled?: boolean;
  groupKeyEpoch?: string;
  antiForwarding?: boolean;
  selfDestructTimer?: number;
  preferences?: ConversationPreferences;
  unreadCount?: number;
  updatedAt: string;
  pinnedMessageId?: string;
  admins?: IdRef[];
}

interface CallState {
  callId: string;
  isReceivingCall: boolean;
  from: string;
  name: string;
  signal: RTCSessionDescriptionInit | null;
  isCalling: boolean;
  userToCall: string | null;
  type: "voice" | "video";
  ringing: boolean;
}

interface ChatState {
  socket: Socket | null;
  conversations: Conversation[];
  incomingNotice: { conversationId: string; title: string } | null;
  dismissIncomingNotice: () => void;
  activeConversation: Conversation | null;
  messages: Message[];
  callActivity: CallActivity[];
  typingUsers: Map<string, string>;
  call: CallState;
  groupCalls: Record<string, GroupCallRoom>;
  groupCallRequest: {
    conversationId: string;
    name: string;
    type: CallType;
    callId?: string;
  } | null;
  replyingTo: Message | null;
  searchQuery: string;
  searchResults: Message[];
  searchLoading: boolean;
  searchError: string | null;
  encryptionEnabled: Map<string, boolean>; // conversationId -> isEncrypted
  starredMessages: Message[];
  messagesLoading: boolean;
  socketError: string | null;
  socketConnected: boolean;
  conversationsLoading: boolean;
  messagesError: string | null;
  historyLoading: boolean;
  historyAnchor: string | null;
  historyCursor: string | null;
  hasOlderMessages: boolean;

  connect: () => void;
  disconnect: () => void;
  setActiveConversation: (conversation: Conversation | null) => Promise<void>;
  sendMessage: (
    content: string,
    type?: string,
    replyTo?: string,
    target?: Conversation,
    announcement?: boolean,
  ) => Promise<boolean>;
  createConversation: (
    participants: string[],
    type?: "private" | "group",
    name?: string,
  ) => Promise<Conversation | null>;
  fetchConversations: () => Promise<void>;
  fetchMessages: (
    conversationId: string,
    older?: boolean,
    beforeTarget?: string,
  ) => Promise<void>;
  upsertMessage: (message: Message) => void;
  updatePoll: (messageId: string, poll: MessagePoll) => void;
  pruneExpired: () => void;
  enableGroupEncryption: (conversationId: string) => Promise<void>;
  markAsRead: (messageId: string) => void;

  // New Phase 1 actions
  editMessage: (messageId: string, content: string) => Promise<boolean>;
  deleteMessage: (messageId: string) => Promise<void>;
  reactToMessage: (messageId: string, emoji: string) => Promise<void>;
  forwardMessage: (messageId: string, conversationId: string) => Promise<void>;
  pinMessage: (conversationId: string, messageId?: string) => Promise<void>;
  starMessage: (messageId: string) => Promise<void>;
  unstarMessage: (messageId: string) => Promise<void>;
  fetchStarredMessages: () => Promise<void>;
  searchMessages: (query: string, type?: string) => Promise<void>;
  clearSearch: () => void;
  startTyping: () => void;
  stopTyping: () => void;
  setReplyingTo: (message: Message | null) => void;

  // Call Actions
  initiateCall: (userToCall: string, type: "voice" | "video") => void;
  endCall: () => void;
  openGroupCall: (conversation: Conversation, type: CallType) => void;
  closeGroupCall: () => void;
  fetchGroupCall: (conversationId: string) => Promise<void>;
  clearSocketError: () => void;
}

const idleCall: CallState = {
  callId: "",
  isReceivingCall: false,
  from: "",
  name: "",
  signal: null,
  isCalling: false,
  userToCall: null,
  type: "video",
  ringing: false,
};
const orderMessages = (messages: Message[]) =>
  messages.sort(
    (a, b) =>
      a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id),
  );
let conversationRequest = 0;
let historyRequest = 0;
let searchRequest = 0;
let keysReady: Promise<void> = Promise.resolve();
const readsInFlight = new Map<string, number>();
const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();

async function conversationKey(
  conversation: Conversation,
  userId: string,
  epoch?: string,
) {
  await keysReady;
  if (conversation.type === "group")
    return epoch
      ? keyManager.getGroupKey(conversation._id, epoch, userId)
      : null;
  return keyManager.getConversationEncryptionKey(
    conversation._id,
    conversation.type,
    conversation.participants,
    userId,
  );
}

async function decodeMessage(
  message: Message,
  key: CryptoKey | null,
): Promise<Message> {
  if (message.deletedAt || !message.isEncrypted || !message.encryptedContent)
    return message;
  if (!key)
    return {
      ...message,
      content: "Encrypted message · Key unavailable on this browser",
    };
  try {
    const content = await decryptMessage(
      {
        encryptedContent: message.encryptedContent,
        iv: message.encryptionIv || "",
        tag: message.encryptionTag || "",
        algorithm: message.encryptionAlgorithm || "aes-gcm",
      },
      key,
    );
    return { ...message, content };
  } catch {
    return { ...message, content: "Encrypted message · Could not decrypt" };
  }
}

export const useChatStore = create<ChatState>((set, get) => ({
  socket: null,
  conversations: [],
  incomingNotice: null,
  dismissIncomingNotice: () => set({ incomingNotice: null }),
  activeConversation: null,
  messages: [],
  callActivity: [],
  typingUsers: new Map(),
  replyingTo: null,
  searchQuery: "",
  searchResults: [],
  searchLoading: false,
  searchError: null,
  encryptionEnabled: new Map(),
  starredMessages: [],
  messagesLoading: false,
  socketError: null,
  socketConnected: false,
  conversationsLoading: true,
  messagesError: null,
  historyLoading: false,
  historyAnchor: null,
  historyCursor: null,
  hasOlderMessages: false,
  call: idleCall,
  groupCalls: {},
  groupCallRequest: null,

  connect: () => {
    const { user } = useAuthStore.getState();
    if (!user || get().socket) return;
    keysReady = keyManager.initializeUserKeys(user._id).catch(() => {});
    const socket = io(socketOrigin, {
      autoConnect: false,
      auth: (callback) => callback({ token: localStorage.getItem("token") }),
    });
    let refreshedSocket = false;
    let unreadRefresh: ReturnType<typeof setTimeout> | undefined;
    const queueUnreadRefresh = () => {
      clearTimeout(unreadRefresh);
      unreadRefresh = setTimeout(() => {
        if (get().socket === socket) void get().fetchConversations();
      }, 120);
    };

    const applyMessage = (message: Message) => {
      const conversationId = referenceId(message.conversationId);
      set((state) => {
        if (
          state.activeConversation?._id !== conversationId ||
          state.messages.some((existing) => existing._id === message._id)
        )
          return state;
        return { messages: orderMessages([...state.messages, message]) };
      });
    };
    socket.on("connect", () => {
      refreshedSocket = false;
      set({ socketConnected: true, socketError: null });
      void get().fetchConversations();
      const active = get().activeConversation;
      if (active) void get().fetchMessages(active._id);
      if (active?.type === "group") void get().fetchGroupCall(active._id);
    });
    socket.on("sessionRevoked", () => {
      if (get().socket === socket) useAuthStore.getState().clearSession();
    });
    socket.on("disconnect", (reason) => {
      clearTimeout(unreadRefresh);
      readsInFlight.clear();
      set({
        socketConnected: false,
        typingUsers: new Map(),
        call: idleCall,
        groupCalls: {},
      });
      if (reason === "io server disconnect" && get().socket === socket) {
        void refreshSession().then((token) => {
          if (token && get().socket === socket) socket.connect();
        });
      }
    });
    socket.on("connect_error", async (error) => {
      set({ socketConnected: false });
      if (error.message === "Unauthorized" && !refreshedSocket) {
        refreshedSocket = true;
        if ((await refreshSession()) && get().socket === socket)
          socket.connect();
      }
    });
    socket.on("exception", (error: { message?: string }) => {
      if (error?.message) set({ socketError: error.message });
    });
    socket.on(
      "statusChanged",
      ({
        userId,
        isOnline,
        refresh,
      }: {
        userId: string;
        isOnline: boolean;
        refresh?: boolean;
      }) => {
        if (refresh) void get().fetchConversations();
        const apply = (conversation: Conversation) => ({
          ...conversation,
          participants: conversation.participants.map((participant) =>
            referenceId(participant) === userId
              ? { ...participant, isOnline }
              : participant,
          ),
        });
        set((state) => ({
          conversations: state.conversations.map(apply),
          activeConversation: state.activeConversation
            ? apply(state.activeConversation)
            : null,
        }));
      },
    );
    socket.on("conversationChanged", () => {
      void get().fetchConversations();
    });
    socket.on("newMessage", async (message: Message) => {
      const conversationId = referenceId(message.conversationId);
      const { activeConversation, conversations } = get();
      const conversation = conversations.find(
        (item) => item._id === conversationId,
      );
      const activePane =
        document.querySelector<HTMLElement>(".pulse-app")?.dataset.pane;
      const viewing =
        activeConversation?._id === conversationId &&
        (!window.matchMedia("(max-width: 767px)").matches ||
          activePane === "conversation") &&
        Boolean(activePane);
      const scroller = document.querySelector<HTMLElement>(".pulse-history");
      const nearLatest =
        scroller &&
        scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <
          100;
      if (
        !document.hidden &&
        !(viewing && nearLatest) &&
        referenceId(message.senderId) !== user._id &&
        !message.readBy?.includes(user._id) &&
        conversation && !conversation.preferences?.muted
      ) {
        const title =
          conversation.type === "group"
            ? conversation.name
            : conversation.participants.find(
                (participant) => participant?._id !== user._id,
              )?.username;
        set({
          incomingNotice: { conversationId, title: title || "Conversation" },
        });
      }
      if (activeConversation?._id === conversationId) {
        const key = message.isEncrypted
          ? await conversationKey(
              activeConversation,
              user._id,
              message.encryptionEpoch,
            )
          : null;
        if (get().socket === socket)
          applyMessage(await decodeMessage(message, key));
      }
      if (get().socket === socket) queueUnreadRefresh();
    });
    socket.on(
      "messageRead",
      ({
        messageId,
        conversationId,
        userId,
      }: {
        messageId: string;
        conversationId: string;
        userId: string;
      }) => {
        if (userId === user._id) readsInFlight.delete(messageId);
        set((state) => ({
          messages: state.messages.map((message) =>
            message._id === messageId && !message.readBy?.includes(userId)
              ? { ...message, readBy: [...(message.readBy || []), userId] }
              : message,
          ),
          conversations: state.conversations.map((conversation) =>
            conversation._id === conversationId &&
            conversation.lastMessageId?._id === messageId
              ? {
                  ...conversation,
                  lastMessageId: {
                    ...conversation.lastMessageId,
                    readBy: [
                      ...new Set([
                        ...(conversation.lastMessageId.readBy || []),
                        userId,
                      ]),
                    ],
                  },
                }
              : conversation,
          ),
        }));
        if (userId === user._id) queueUnreadRefresh();
      },
    );

    type TypingEvent = {
      conversationId: string;
      userId: string;
      username: string;
    };
    const removeTyping = (event: TypingEvent) => {
      clearTimeout(typingTimers.get(event.userId));
      typingTimers.delete(event.userId);
      if (get().activeConversation?._id !== event.conversationId) return;
      const typingUsers = new Map(get().typingUsers);
      typingUsers.delete(event.userId);
      set({ typingUsers });
    };
    socket.on("userTyping", (event: TypingEvent) => {
      if (
        event.userId === user._id ||
        get().activeConversation?._id !== event.conversationId
      )
        return;
      clearTimeout(typingTimers.get(event.userId));
      typingTimers.set(
        event.userId,
        setTimeout(() => removeTyping(event), 4000),
      );
      set({
        typingUsers: new Map(get().typingUsers).set(
          event.userId,
          event.username,
        ),
      });
    });
    socket.on("userStoppedTyping", removeTyping);

    const patchMessage = (patch: Partial<Message> & Pick<Message, "_id">) => {
      set((state) => ({
        messages: state.messages.map((message) =>
          message._id === patch._id ? { ...message, ...patch } : message,
        ),
      }));
    };
    socket.on("messageEdited", (patch) => {
      patchMessage(patch);
      void get().fetchConversations();
    });
    socket.on("messageReacted", patchMessage);
    socket.on(
      "pollUpdated",
      ({ _id, poll }: { _id: string; poll: MessagePoll }) =>
        get().updatePoll(_id, poll),
    );
    socket.on("messageDeleted", ({ messageId, deletedAt }) => {
      patchMessage({
        _id: messageId,
        deletedAt,
        content: "This message was deleted",
      });
      void get().fetchConversations();
    });

    socket.on("incomingCall", ({ callId, from, name, signal, type }) => {
      if (get().call.callId || get().groupCallRequest) return;
      set({
        call: {
          ...idleCall,
          isReceivingCall: true,
          callId,
          from,
          name,
          signal,
          type,
        },
      });
      socket.emit("callRinging", { callId });
    });
    socket.on(
      "groupCallChanged",
      ({
        conversationId,
        room,
      }: {
        conversationId: string;
        room: GroupCallRoom | null;
      }) => {
        set(({ groupCalls }) => {
          const next = { ...groupCalls };
          if (room) next[conversationId] = room;
          else delete next[conversationId];
          return { groupCalls: next };
        });
      },
    );
    socket.on("callRinging", ({ callId }: { callId: string }) => {
      const { call } = get();
      if (call.callId === callId && call.isCalling)
        set({ call: { ...call, ringing: true } });
    });
    socket.on("callActivity", (entry: CallActivity) => {
      if (get().activeConversation?._id !== entry.conversationId) return;
      set(({ callActivity }) => ({
        callActivity: [
          ...callActivity.filter((item) => item._id !== entry._id),
          entry,
        ],
      }));
    });
    socket.on(
      "callEnded",
      ({ callId, status }: { callId: string; status: string }) => {
        if (get().call.callId !== callId) return;
        set({
          call: idleCall,
          ...(status === "missed" ? { socketError: "No answer" } : {}),
        });
      },
    );

    set({ socket });
    socket.connect();
    void get().fetchConversations();
  },

  disconnect: () => {
    get().socket?.disconnect();
    keyManager.clear();
    conversationRequest++;
    historyRequest++;
    searchRequest++;
    readsInFlight.clear();
    for (const timer of typingTimers.values()) clearTimeout(timer);
    typingTimers.clear();
    set({
      socket: null,
      socketConnected: false,
      conversations: [],
      incomingNotice: null,
      activeConversation: null,
      messages: [],
      callActivity: [],
      typingUsers: new Map(),
      replyingTo: null,
      call: idleCall,
      groupCalls: {},
      groupCallRequest: null,
      encryptionEnabled: new Map(),
      messagesLoading: false,
      historyLoading: false,
      historyAnchor: null,
      historyCursor: null,
      hasOlderMessages: false,
      messagesError: null,
      socketError: null,
      conversationsLoading: true,
      searchQuery: "",
      searchResults: [],
      searchLoading: false,
      searchError: null,
      starredMessages: [],
    });
  },

  setActiveConversation: async (conversation) => {
    if (conversation?._id === get().activeConversation?._id) return;
    historyRequest++;
    get().stopTyping();
    for (const timer of typingTimers.values()) clearTimeout(timer);
    typingTimers.clear();
    set({
      activeConversation: conversation,
      messages: [],
      callActivity: [],
      replyingTo: null,
      typingUsers: new Map(),
      messagesLoading: Boolean(conversation),
      historyLoading: false,
      historyAnchor: null,
      historyCursor: null,
      hasOlderMessages: false,
      messagesError: null,
    });
    if (conversation?.type === "group")
      void get().fetchGroupCall(conversation._id);
    if (conversation) await get().fetchMessages(conversation._id);
  },

  sendMessage: async (
    content,
    type = "text",
    replyTo,
    target = get().activeConversation ?? undefined,
    announcement = false,
  ) => {
    const { user } = useAuthStore.getState();
    if (!target || !user || !content.trim()) return false;
    set({ socketError: null });
    try {
      let encryptionEpoch: string | undefined;
      let key: CryptoKey | null = null;
      if (type === "text") {
        if (target.type === "group" && target.groupEncryptionEnabled) {
          await keysReady;
          if (target.groupKeyEpoch) {
            encryptionEpoch = target.groupKeyEpoch;
            key = await keyManager.getGroupKey(
              target._id,
              encryptionEpoch,
              user._id,
            );
          } else {
            const group = await keyManager.enableGroupEncryption(
              target._id,
              user._id,
            );
            encryptionEpoch = group.epoch;
            key = group.key;
          }
        } else {
          key = await conversationKey(target, user._id);
        }
        if (
          !key &&
          (target.groupEncryptionEnabled ||
            (target.isEncrypted && target.type === "private") ||
            get().encryptionEnabled.get(target._id))
        ) {
          throw new Error("The encryption key is unavailable on this browser");
        }
      }
      const encrypted = key ? await encryptMessage(content.trim(), key) : null;
      if (useAuthStore.getState().user?._id !== user._id) return false;
      const { data } = await api.post<Message>("/chat/messages", {
        conversationId: target._id,
        type,
        replyTo,
        ...(announcement && { announcement: true }),
        content: encrypted ? "Encrypted message" : content.trim(),
        ...(encrypted && {
          isEncrypted: true,
          encryptedContent: encrypted.encryptedContent,
          encryptionIv: encrypted.iv,
          encryptionTag: encrypted.tag,
          encryptionAlgorithm: encrypted.algorithm,
          encryptionEpoch,
        }),
      });
      if (useAuthStore.getState().user?._id !== user._id) return false;
      const decoded = encrypted ? { ...data, content: content.trim() } : data;
      set((state) => ({
        ...(state.activeConversation?._id === target._id && {
          messages: state.messages.some((message) => message._id === data._id)
            ? state.messages
            : orderMessages([...state.messages, decoded]),
          replyingTo: null,
        }),
        ...(key && {
          encryptionEnabled: new Map(state.encryptionEnabled).set(
            target._id,
            true,
          ),
        }),
      }));
      void get().fetchConversations();
      return true;
    } catch (error) {
      if (target.groupEncryptionEnabled) void get().fetchConversations();
      set({
        socketError: errorMessage(error, "Could not send message. Try again."),
      });
      return false;
    }
  },

  createConversation: async (participants, type = "private", name) => {
    try {
      const { data } = await api.post<Conversation>("/chat/conversations", {
        participants,
        type,
        ...(type === "group" && { name: name?.trim() }),
      });
      void get().fetchConversations();
      return data;
    } catch (error) {
      throw new Error(
        errorMessage(error, "Could not create this conversation"),
      );
    }
  },

  fetchConversations: async () => {
    const request = ++conversationRequest;
    try {
      const { data } = await api.get<Conversation[]>("/chat/conversations");
      if (request !== conversationRequest) return;
      const active = get().activeConversation;
      const updated = active
        ? data.find((conversation) => conversation._id === active._id)
        : null;
      set({
        conversations: data,
        ...(updated && { activeConversation: updated }),
      });
      if (active && !updated) await get().setActiveConversation(null);
    } catch (error) {
      if (request === conversationRequest)
        set({
          socketError: errorMessage(error, "Could not load conversations"),
        });
    } finally {
      if (request === conversationRequest) set({ conversationsLoading: false });
    }
  },

  fetchMessages: async (conversationId, older = false, beforeTarget) => {
    const {
      activeConversation,
      messages,
      callActivity,
      historyAnchor,
      historyCursor,
    } = get();
    const { user } = useAuthStore.getState();
    if (!user || activeConversation?._id !== conversationId) return;
    const previousPage = [...messages, ...callActivity];
    const oldest = older ? (historyCursor ?? undefined) : undefined;
    if (older && (!oldest || get().historyLoading)) return;
    const request = ++historyRequest;
    const startingPage = new Map(
      previousPage.map((entry) => [entry._id, entry]),
    );
    if (older) set({ historyLoading: true });
    else if (!previousPage.length || beforeTarget)
      set({ messagesLoading: true, messagesError: null });
    try {
      const [{ data }, key] = await Promise.all([
        api.get<TimelineEntry[]>("/chat/messages/" + conversationId, {
          params: { before: oldest, at: beforeTarget, includeCalls: true },
        }),
        conversationKey(activeConversation, user._id),
      ]);
      const decoded = await Promise.all(
        data
          .filter((entry): entry is Message => !("kind" in entry))
          .map(async (message) =>
            decodeMessage(
              message,
              message.encryptionEpoch
                ? await conversationKey(
                    activeConversation,
                    user._id,
                    message.encryptionEpoch,
                  )
                : key,
            ),
          ),
      );
      if (request !== historyRequest) return;
      const merge = <T extends TimelineEntry>(incoming: T[], current: T[]) => {
        const merged = new Map(incoming.map((entry) => [entry._id, entry]));
        for (const entry of current) {
          if (
            !merged.has(entry._id) &&
            (older ||
              (!beforeTarget &&
                !historyAnchor &&
                data[0] &&
                entry._id < data[0]._id) ||
              startingPage.get(entry._id) !== entry)
          )
            merged.set(entry._id, entry);
        }
        return [...merged.values()];
      };
      const callEntries = data.filter(
        (entry): entry is CallActivity => "kind" in entry,
      );
      const firstId = data[0]?._id;
      const keepEarlier =
        (older || (!beforeTarget && !historyAnchor)) &&
        historyCursor &&
        (!firstId || historyCursor < firstId);
      set((state) => ({
        messages: orderMessages(merge(decoded, state.messages)),
        callActivity: merge(callEntries, state.callActivity),
        messagesError: null,
        historyAnchor: older ? state.historyAnchor : beforeTarget || null,
        historyCursor: keepEarlier ? historyCursor : (firstId ?? null),
        hasOlderMessages: beforeTarget
          ? Boolean(data[0] && data[0]._id < beforeTarget)
          : older || historyAnchor || previousPage.length < 50
            ? data.length >= 50
            : state.hasOlderMessages,
        encryptionEnabled: new Map(state.encryptionEnabled).set(
          conversationId,
          Boolean(key),
        ),
      }));
    } catch (error) {
      if (request === historyRequest) {
        const message = errorMessage(error, "Could not load messages");
        set(
          older || beforeTarget
            ? { socketError: message }
            : { messagesError: message },
        );
      }
    } finally {
      if (request === historyRequest)
        set({ messagesLoading: false, historyLoading: false });
    }
  },

  upsertMessage: (message) => {
    if (get().activeConversation?._id !== referenceId(message.conversationId))
      return;
    set((state) => ({
      messages: orderMessages([
        ...state.messages.filter((item) => item._id !== message._id),
        message,
      ]),
    }));
  },

  updatePoll: (messageId, poll) =>
    set((state) => ({
      messages: state.messages.map((message) =>
        message._id === messageId ? { ...message, poll } : message,
      ),
    })),

  enableGroupEncryption: async (conversationId) => {
    const userId = useAuthStore.getState().user?._id;
    if (!userId) return;
    await keysReady;
    await keyManager.enableGroupEncryption(conversationId, userId);
    await get().fetchConversations();
  },

  pruneExpired: () => {
    const now = Date.now();
    set((state) => ({
      messages: state.messages.filter(
        (message) =>
          !message.expiresAt || new Date(message.expiresAt).getTime() > now,
      ),
    }));
    void get().fetchConversations();
  },

  markAsRead: (messageId) => {
    const { socket } = get();
    if (
      !socket?.connected ||
      Date.now() - (readsInFlight.get(messageId) || 0) < 10000
    )
      return;
    readsInFlight.set(messageId, Date.now());
    socket.emit("markAsRead", { messageId });
  },

  editMessage: async (messageId, content) => {
    try {
      const { data } = await api.patch<Message>("/chat/messages/" + messageId, {
        content,
      });
      set((state) => ({
        messages: state.messages.map((message) =>
          message._id === messageId
            ? { ...message, content: data.content, editedAt: data.editedAt }
            : message,
        ),
      }));
      void get().fetchConversations();
      return true;
    } catch (error) {
      set({ socketError: errorMessage(error, "Could not edit message") });
      return false;
    }
  },

  deleteMessage: async (messageId) => {
    try {
      const { data } = await api.delete<Message>("/chat/messages/" + messageId);
      set((state) => ({
        messages: state.messages.map((message) =>
          message._id === messageId
            ? { ...message, content: data.content, deletedAt: data.deletedAt }
            : message,
        ),
      }));
      void get().fetchConversations();
    } catch (error) {
      set({ socketError: errorMessage(error, "Could not delete message") });
    }
  },

  reactToMessage: async (messageId, emoji) => {
    try {
      const { data } = await api.post<Message>(
        "/chat/messages/" + messageId + "/react",
        { emoji },
      );
      set((state) => ({
        messages: state.messages.map((message) =>
          message._id === messageId
            ? { ...message, reactions: data.reactions }
            : message,
        ),
      }));
    } catch (error) {
      set({ socketError: errorMessage(error, "Could not react to message") });
    }
  },

  forwardMessage: async (messageId, conversationId) => {
    try {
      await api.post<Message>(`/chat/messages/${messageId}/forward`, {
        conversationId,
      });
    } catch (error) {
      console.error("Failed to forward message", error);
      throw error;
    }
  },

  pinMessage: async (conversationId, messageId) => {
    try {
      const { data } = await api.patch<Conversation>(
        `/chat/conversations/${conversationId}/pin`,
        messageId != null ? { messageId } : {},
      );
      const { conversations, activeConversation } = get();
      const pinned =
        data?.pinnedMessageId != null
          ? String(data.pinnedMessageId)
          : undefined;
      set({
        conversations: conversations.map((c) =>
          c._id === conversationId ? { ...c, pinnedMessageId: pinned } : c,
        ),
        ...(activeConversation?._id === conversationId
          ? {
              activeConversation: {
                ...activeConversation,
                pinnedMessageId: pinned,
              },
            }
          : {}),
      });
    } catch (error) {
      set({
        socketError: errorMessage(error, "Could not change the pinned message"),
      });
    }
  },

  starMessage: async (messageId) => {
    try {
      const { data } = await api.post<Message>(
        `/chat/messages/${messageId}/star`,
      );
      const { messages } = get();
      const next = data.starredBy ?? [];
      set({
        messages: messages.map((m) =>
          m._id === messageId
            ? { ...m, starredBy: Array.isArray(next) ? next : [] }
            : m,
        ),
      });
    } catch (error) {
      set({ socketError: errorMessage(error, "Could not star message") });
    }
  },

  unstarMessage: async (messageId) => {
    try {
      const { data } = await api.delete<Message>(
        `/chat/messages/${messageId}/star`,
      );
      const { messages } = get();
      const next = data.starredBy ?? [];
      set({
        messages: messages.map((m) =>
          m._id === messageId
            ? { ...m, starredBy: Array.isArray(next) ? next : [] }
            : m,
        ),
      });
    } catch (error) {
      set({ socketError: errorMessage(error, "Could not unstar message") });
    }
  },

  fetchStarredMessages: async () => {
    try {
      const { data } = await api.get("/chat/starred");
      set({ starredMessages: data });
    } catch (error) {
      console.error("Failed to fetch starred messages", error);
      set({ starredMessages: [] });
    }
  },

  searchMessages: async (query, type) => {
    const request = ++searchRequest;
    const hasQuery = Boolean(query.trim());
    set({
      searchQuery: query,
      searchResults: [],
      searchLoading: hasQuery,
      searchError: null,
    });
    if (!hasQuery) return;
    try {
      const { data } = await api.get<Message[]>("/chat/search", {
        params: { q: query, type },
      });
      if (request === searchRequest)
        set({ searchResults: data, searchLoading: false });
    } catch (error) {
      if (request === searchRequest)
        set({
          searchError: errorMessage(error, "Could not search messages"),
          searchLoading: false,
        });
    }
  },

  clearSearch: () => {
    searchRequest++;
    set({
      searchResults: [],
      searchQuery: "",
      searchLoading: false,
      searchError: null,
    });
  },

  startTyping: () => {
    const { socket, activeConversation } = get();
    if (socket?.connected && activeConversation) {
      socket.emit("typing", { conversationId: activeConversation._id });
    }
  },

  stopTyping: () => {
    const { socket, activeConversation } = get();
    if (socket?.connected && activeConversation) {
      socket.emit("stopTyping", { conversationId: activeConversation._id });
    }
  },

  setReplyingTo: (message) => {
    set({ replyingTo: message });
  },

  initiateCall: (userToCall, type) => {
    if (!get().socketConnected) {
      set({ socketError: "Reconnect to start a call" });
      return;
    }
    if (get().call.callId || get().groupCallRequest) return;
    set({
      call: {
        ...idleCall,
        callId: crypto.randomUUID(),
        isCalling: true,
        name:
          get()
            .conversations.flatMap((conversation) => conversation.participants)
            .find((participant) => participant?._id === userToCall)?.username ??
          "",
        userToCall,
        type,
      },
    });
  },

  clearSocketError: () => set({ socketError: null }),

  openGroupCall: (conversation, type) => {
    const { socketConnected, call, groupCallRequest, groupCalls } = get();
    if (!socketConnected) {
      set({ socketError: "Reconnect to join a group call" });
      return;
    }
    if (call.callId || groupCallRequest) return;
    const room = groupCalls[conversation._id];
    set({
      groupCallRequest: {
        conversationId: conversation._id,
        name: conversation.name || "Group",
        type: room?.type ?? type,
        callId: room?.id,
      },
    });
  },

  closeGroupCall: () => set({ groupCallRequest: null }),

  fetchGroupCall: async (conversationId) => {
    const { socket, groupCalls } = get();
    try {
      const { data } = await api.get<GroupCallRoom | null>(
        "/chat/conversations/" + conversationId + "/group-call",
      );
      if (
        get().socket !== socket ||
        get().groupCalls[conversationId] !== groupCalls[conversationId]
      )
        return;
      set(({ groupCalls: current }) => {
        const next = { ...current };
        if (data) next[conversationId] = data;
        else delete next[conversationId];
        return { groupCalls: next };
      });
    } catch {
      /* Realtime updates continue if this lookup fails. */
    }
  },

  endCall: () => {
    const { socket, call } = get();
    if (socket?.connected && call.callId)
      socket.emit("endCall", { callId: call.callId });
    set({ call: idleCall });
  },
}));
