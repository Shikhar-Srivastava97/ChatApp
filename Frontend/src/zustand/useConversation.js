import { create } from "zustand";

const useConversation = create((set) => ({
  selectedConversation: null,
  setSelectedConversation: (selectedConversation) =>
    set((state) => {
      const nextUnread = { ...state.unreadByUser };
      if (selectedConversation?._id) {
        delete nextUnread[selectedConversation._id];
      }
      return {
        selectedConversation,
        unreadByUser: nextUnread,
      };
    }),
  messages: [],
  setMessage: (messages) => set({ messages }),
  appendMessage: (newMessage) =>
    set((state) => {
      if (state.messages.some((m) => m._id === newMessage._id)) {
        return state;
      }
      return { messages: [...state.messages, newMessage] };
    }),
  lastMessagesByUser: {},
  setLastMessage: (userId, message) =>
    set((state) => ({
      lastMessagesByUser: {
        ...state.lastMessagesByUser,
        [userId]: message,
      },
    })),
  unreadByUser: {},
  incrementUnread: (userId) =>
    set((state) => ({
      unreadByUser: {
        ...state.unreadByUser,
        [userId]: (state.unreadByUser[userId] || 0) + 1,
      },
    })),
  markUnread: (userId) =>
    set((state) => ({
      unreadByUser: {
        ...state.unreadByUser,
        [userId]: Math.max(1, state.unreadByUser[userId] || 1),
      },
    })),
  clearUnread: (userId) =>
    set((state) => {
      if (!state.unreadByUser[userId]) return state;
      const next = { ...state.unreadByUser };
      delete next[userId];
      return { unreadByUser: next };
    }),
  typingUsers: {},
  setTypingUser: (userId, isTyping) =>
    set((state) => ({
      typingUsers: {
        ...state.typingUsers,
        [userId]: isTyping,
      },
    })),
}));

export default useConversation;
