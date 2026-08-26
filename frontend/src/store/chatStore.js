import { create } from 'zustand';

const useChatStore = create((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messages: {},          // { [convId]: Message[] }
  hasMore:  {},          // { [convId]: boolean }
  typingUsers: {},       // { [convId]: Set<userId> }
  unreadCounts: {},      // { [convId]: number }
  users: [],
  currentView: 'chat',   // 'chat' | 'users'

  setCurrentView: (view) => set({ currentView: view }),

  // ── Conversations ─────────────────────────────────
  setConversations: (conversations) => set((state) => {
    const unread = { ...state.unreadCounts };
    conversations.forEach(c => {
      if (c.unreadCount !== undefined) {
        unread[c._id] = c.unreadCount;
      }
    });
    return { conversations, unreadCounts: unread };
  }),

  upsertConversation: (conv) => set((state) => {
    const exists = state.conversations.find((c) => c._id === conv._id);
    const updated = exists
      ? state.conversations.map((c) => (c._id === conv._id ? { ...c, ...conv } : c))
      : [conv, ...state.conversations];
    return {
      conversations: updated.sort(
        (a, b) => new Date(b.updatedAt || b.lastMessage?.createdAt || 0) -
                  new Date(a.updatedAt || a.lastMessage?.createdAt || 0)
      ),
    };
  }),

  removeConversation: (convId) => set((state) => {
    const newMessages = { ...state.messages };
    const newUnread = { ...state.unreadCounts };
    delete newMessages[convId];
    delete newUnread[convId];
    return {
      conversations: state.conversations.filter((c) => c._id !== convId),
      activeConversationId: state.activeConversationId === convId ? null : state.activeConversationId,
      messages: newMessages,
      unreadCounts: newUnread,
    };
  }),

  setActiveConversation: (id) => set((state) => ({
    activeConversationId: id,
    // Clear unread when opening conversation
    unreadCounts: { ...state.unreadCounts, [id]: 0 },
  })),

  // ── Messages ──────────────────────────────────────
  setMessages: (convId, messages, hasMore = false) =>
    set((state) => ({
      messages: { ...state.messages, [convId]: messages },
      hasMore:  { ...state.hasMore,  [convId]: hasMore  },
    })),

  prependMessages: (convId, messages, hasMore) =>
    set((state) => ({
      messages: { ...state.messages, [convId]: [...messages, ...(state.messages[convId] || [])] },
      hasMore:  { ...state.hasMore,  [convId]: hasMore },
    })),

  appendMessage: (convId, message) =>
    set((state) => {
      const existing = state.messages[convId] || [];
      // Deduplicate by _id
      if (existing.some((m) => m._id === message._id)) return {};
      return { messages: { ...state.messages, [convId]: [...existing, message] } };
    }),

  incrementUnread: (convId) =>
    set((state) => {
      if (state.activeConversationId === convId) return {};
      return {
        unreadCounts: {
          ...state.unreadCounts,
          [convId]: (state.unreadCounts[convId] || 0) + 1,
        },
      };
    }),

  clearUnread: (convId) =>
    set((state) => ({ unreadCounts: { ...state.unreadCounts, [convId]: 0 } })),

  updateMessageSeen: (convId, messageId, userId, seenAt) =>
    set((state) => {
      const msgs = state.messages[convId] || [];
      return {
        messages: {
          ...state.messages,
          [convId]: msgs.map((m) =>
            m._id === messageId && !m.seenBy?.some((s) => (s.userId?._id || s.userId || '').toString() === userId.toString())
              ? { ...m, seenBy: [...(m.seenBy || []), { userId, seenAt }] }
              : m
          ),
        },
      };
    }),

  markAllMessagesSeen: (convId, userId, seenAt) =>
    set((state) => {
      const msgs = state.messages[convId] || [];
      return {
        messages: {
          ...state.messages,
          [convId]: msgs.map((m) => {
            const already = m.seenBy?.some((s) => (s.userId?._id || s.userId || '').toString() === userId.toString());
            return already ? m : { ...m, seenBy: [...(m.seenBy || []), { userId, seenAt }] };
          }),
        },
      };
    }),

  // ── Typing ────────────────────────────────────────
  setTyping: (convId, userId, isTyping) =>
    set((state) => {
      const cur = new Set(state.typingUsers[convId] || []);
      isTyping ? cur.add(userId) : cur.delete(userId);
      return { typingUsers: { ...state.typingUsers, [convId]: cur } };
    }),

  // ── Users ─────────────────────────────────────────
  setUsers: (users) => set({ users }),

  updateUserPresence: (userId, isOnline, lastSeenAt) =>
    set((state) => ({
      users: state.users.map((u) =>
        u._id === userId ? { ...u, isOnline, lastSeenAt } : u
      ),
      conversations: state.conversations.map((conv) => ({
        ...conv,
        members: conv.members?.map((m) =>
          m._id === userId ? { ...m, isOnline, lastSeenAt } : m
        ),
      })),
    })),
}));

export default useChatStore;
