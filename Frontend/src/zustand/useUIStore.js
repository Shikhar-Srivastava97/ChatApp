import { create } from "zustand";

const PREFS_KEY = "pulse_ui_prefs_v1";

function loadPrefs() {
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function savePrefs(prefs) {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage quota errors
  }
}

const initialPrefs = loadPrefs();
const initialTheme = initialPrefs.theme || "dark";
if (typeof document !== "undefined") {
  document.documentElement.setAttribute("data-app-theme", initialTheme);
}

const useUIStore = create((set, get) => ({
  // Navigation & layout
  activeNav: "all", // 'all' | 'unread' | 'archived' | 'starred' | 'groups' | 'settings'
  setActiveNav: (activeNav) => set({ activeNav }),

  chatFilter: "all", // 'all' | 'unread' | 'online'
  setChatFilter: (chatFilter) => set({ chatFilter }),

  sidebarCollapsed: Boolean(initialPrefs.sidebarCollapsed),
  toggleSidebar: () =>
    set((state) => {
      const sidebarCollapsed = !state.sidebarCollapsed;
      savePrefs({ ...loadPrefs(), sidebarCollapsed });
      return { sidebarCollapsed };
    }),

  // Appearance preferences
  theme: initialTheme, // 'dark' | 'midnight' | 'light'
  setTheme: (theme) => {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-app-theme", theme);
    }
    savePrefs({ ...loadPrefs(), theme });
    set({ theme });
  },

  chatBackground: initialPrefs.chatBackground || "glow", // 'minimal' | 'grid' | 'dots' | 'glow'
  setChatBackground: (chatBackground) => {
    savePrefs({ ...loadPrefs(), chatBackground });
    set({ chatBackground });
  },

  soundEnabled:
    initialPrefs.soundEnabled !== undefined ? initialPrefs.soundEnabled : true,
  toggleSound: () =>
    set((state) => {
      const soundEnabled = !state.soundEnabled;
      savePrefs({ ...loadPrefs(), soundEnabled });
      return { soundEnabled };
    }),

  // Client-persisted conversation metadata
  pinnedIds: initialPrefs.pinnedIds || [],
  togglePin: (userId) =>
    set((state) => {
      const exists = state.pinnedIds.includes(userId);
      const pinnedIds = exists
        ? state.pinnedIds.filter((id) => id !== userId)
        : [userId, ...state.pinnedIds];
      savePrefs({ ...loadPrefs(), pinnedIds });
      return { pinnedIds };
    }),

  archivedIds: initialPrefs.archivedIds || [],
  toggleArchive: (userId) =>
    set((state) => {
      const exists = state.archivedIds.includes(userId);
      const archivedIds = exists
        ? state.archivedIds.filter((id) => id !== userId)
        : [...state.archivedIds, userId];
      savePrefs({ ...loadPrefs(), archivedIds });
      return { archivedIds };
    }),

  starredMessages: initialPrefs.starredMessages || {},
  toggleStarMessage: (message, peerUser) =>
    set((state) => {
      const next = { ...state.starredMessages };
      if (next[message._id]) {
        delete next[message._id];
      } else {
        next[message._id] = {
          ...message,
          peerUser: peerUser
            ? {
                _id: peerUser._id,
                fullname: peerUser.fullname,
                email: peerUser.email,
              }
            : null,
        };
      }
      savePrefs({ ...loadPrefs(), starredMessages: next });
      return { starredMessages: next };
    }),

  reactions: initialPrefs.reactions || {},
  toggleReaction: (messageId, emoji) =>
    set((state) => {
      const current = state.reactions[messageId] || [];
      const exists = current.includes(emoji);
      const updatedList = exists
        ? current.filter((e) => e !== emoji)
        : [...current, emoji];
      const next = { ...state.reactions };
      if (updatedList.length === 0) {
        delete next[messageId];
      } else {
        next[messageId] = updatedList;
      }
      savePrefs({ ...loadPrefs(), reactions: next });
      return { reactions: next };
    }),

  // Session presence tracking
  lastSeenMap: {},
  recordLastSeen: (userIds) =>
    set((state) => {
      const now = new Date().toISOString();
      const next = { ...state.lastSeenMap };
      userIds.forEach((id) => {
        next[id] = now;
      });
      return { lastSeenMap: next };
    }),

  // Transient UI modals & composer context
  searchQuery: "",
  setSearchQuery: (searchQuery) => set({ searchQuery }),

  chatSearchOpen: false,
  setChatSearchOpen: (chatSearchOpen) =>
    set({
      chatSearchOpen,
      chatSearchQuery: chatSearchOpen ? get().chatSearchQuery : "",
    }),
  chatSearchQuery: "",
  setChatSearchQuery: (chatSearchQuery) => set({ chatSearchQuery }),

  replyingTo: null,
  setReplyingTo: (replyingTo) => set({ replyingTo }),

  forwardingMessage: null,
  setForwardingMessage: (forwardingMessage) => set({ forwardingMessage }),

  profileModalUser: null,
  setProfileModalUser: (profileModalUser) => set({ profileModalUser }),

  commandPaletteOpen: false,
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),

  newChatModalOpen: false,
  setNewChatModalOpen: (newChatModalOpen) => set({ newChatModalOpen }),

  // Presence privacy & E2EE security UI state
  presencePrivacy: "everyone",
  setPresencePrivacy: (presencePrivacy) => set({ presencePrivacy }),

  securityModalUser: null,
  setSecurityModalUser: (securityModalUser) => set({ securityModalUser }),

  securityRevision: 0,
  bumpSecurityRevision: () =>
    set((state) => ({ securityRevision: state.securityRevision + 1 })),

  identityApprovedRevision: 0,
  bumpIdentityApprovedRevision: () =>
    set((state) => ({
      identityApprovedRevision: state.identityApprovedRevision + 1,
    })),

  e2eeDeviceInfo: null,
  setE2eeDeviceInfo: (e2eeDeviceInfo) => set({ e2eeDeviceInfo }),
}));

export default useUIStore;
