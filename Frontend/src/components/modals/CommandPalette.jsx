import { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Search,
  MessageSquare,
  BellDot,
  Archive,
  Star,
  Settings,
  Palette,
  PanelLeft,
  ArrowRight,
} from "lucide-react";
import Avatar from "../ui/Avatar";
import useUIStore from "../../zustand/useUIStore";
import useConversation from "../../zustand/useConversation";
import { useSocketContext } from "../../context/SocketContext";

function CommandPalette({ allUsers = [] }) {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActiveNav,
    setTheme,
    toggleSidebar,
  } = useUIStore();
  const { setSelectedConversation } = useConversation();
  const { onlineUsers, presenceMap } = useSocketContext();

  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    if (commandPaletteOpen) {
      setQuery("");
      setActiveIndex(0);
    }
  }, [commandPaletteOpen]);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();

    const contactItems = allUsers.map((user) => ({
      id: `user-${user._id}`,
      group: "Conversations",
      label: user.fullname,
      sublabel: user.email,
      user,
      action: () => {
        setSelectedConversation(user);
        setActiveNav("all");
      },
    }));

    const navItems = [
      {
        id: "nav-all",
        group: "Navigation",
        label: "All Chats",
        icon: MessageSquare,
        action: () => setActiveNav("all"),
      },
      {
        id: "nav-unread",
        group: "Navigation",
        label: "Unread Messages",
        icon: BellDot,
        action: () => setActiveNav("unread"),
      },
      {
        id: "nav-starred",
        group: "Navigation",
        label: "Starred Messages",
        icon: Star,
        action: () => setActiveNav("starred"),
      },
      {
        id: "nav-archived",
        group: "Navigation",
        label: "Archived Chats",
        icon: Archive,
        action: () => setActiveNav("archived"),
      },
      {
        id: "nav-settings",
        group: "Navigation",
        label: "Settings & Appearance",
        icon: Settings,
        action: () => setActiveNav("settings"),
      },
      {
        id: "act-sidebar",
        group: "Actions",
        label: "Toggle Sidebar",
        icon: PanelLeft,
        action: () => toggleSidebar(),
      },
      {
        id: "act-theme-dark",
        group: "Theme",
        label: "Switch to Obsidian Dark Theme",
        icon: Palette,
        action: () => setTheme("dark"),
      },
      {
        id: "act-theme-midnight",
        group: "Theme",
        label: "Switch to Midnight Purple Theme",
        icon: Palette,
        action: () => setTheme("midnight"),
      },
      {
        id: "act-theme-light",
        group: "Theme",
        label: "Switch to Daylight Theme",
        icon: Palette,
        action: () => setTheme("light"),
      },
    ];

    const combined = [...contactItems, ...navItems];
    if (!q) return combined.slice(0, 10);
    return combined.filter(
      (item) =>
        item.label.toLowerCase().includes(q) ||
        item.sublabel?.toLowerCase().includes(q) ||
        item.group.toLowerCase().includes(q)
    );
  }, [allUsers, query, setSelectedConversation, setActiveNav, setTheme, toggleSidebar]);

  useEffect(() => {
    if (!commandPaletteOpen) return;
    const handleKey = (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setActiveIndex((prev) => (items.length ? (prev + 1) % items.length : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setActiveIndex((prev) =>
          items.length ? (prev - 1 + items.length) % items.length : 0
        );
      } else if (e.key === "Enter" && items[activeIndex]) {
        e.preventDefault();
        items[activeIndex].action();
        setCommandPaletteOpen(false);
      } else if (e.key === "Escape") {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [commandPaletteOpen, items, activeIndex, setCommandPaletteOpen]);

  if (!commandPaletteOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setCommandPaletteOpen(false)}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[14vh] px-4 z-50"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: -10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -10 }}
          transition={{ duration: 0.15 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-lg rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-panel overflow-hidden"
        >
          <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[var(--border-subtle)]">
            <Search className="w-4 h-4 text-[#7E69E8] shrink-0" />
            <input
              type="text"
              autoFocus
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActiveIndex(0);
              }}
              placeholder="Jump to conversation, view, or theme..."
              className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
            />
            <kbd className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-muted)]">
              ESC
            </kbd>
          </div>

          <div className="max-h-80 overflow-y-auto custom-scrollbar p-2 space-y-0.5">
            {items.length === 0 ? (
              <p className="text-center text-xs text-[var(--text-muted)] py-8">
                No matching commands or contacts.
              </p>
            ) : (
              items.map((item, idx) => {
                const Icon = item.icon;
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      item.action();
                      setCommandPaletteOpen(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-left transition-colors ${
                      isActive
                        ? "bg-[#7E69E8]/15 text-[var(--text-primary)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {item.user ? (
                        <Avatar
                          name={item.user.fullname}
                          id={item.user._id}
                          isOnline={
                            presenceMap[item.user._id]
                              ? Boolean(
                                  presenceMap[item.user._id].isOnline &&
                                    !presenceMap[item.user._id].hidden
                                )
                              : onlineUsers.includes(item.user._id)
                          }
                          size="xs"
                        />
                      ) : (
                        <div className="w-7 h-7 rounded-lg bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0">
                          <Icon className="w-3.5 h-3.5 text-[#7E69E8]" />
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-[var(--text-primary)] truncate">
                          {item.label}
                        </p>
                        {item.sublabel && (
                          <p className="text-[11px] text-[var(--text-muted)] truncate">
                            {item.sublabel}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-[10px] text-[var(--text-muted)]">
                        {item.group}
                      </span>
                      {isActive && (
                        <ArrowRight className="w-3.5 h-3.5 text-[#7E69E8]" />
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default CommandPalette;
