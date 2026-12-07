import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  MessageSquare,
  BellDot,
  Archive,
  Star,
  Users,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  LogOut,
  User as UserIcon,
  Palette,
  Command,
  ChevronUp,
} from "lucide-react";
import axios from "axios";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import Avatar from "../ui/Avatar";
import { useAuth } from "../../context/AuthProvider";
import useUIStore from "../../zustand/useUIStore";
import useConversation from "../../zustand/useConversation";

function Sidebar({ allUsers = [] }) {
  const [authUser, setAuthUser] = useAuth();
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const menuRef = useRef(null);

  const {
    activeNav,
    setActiveNav,
    sidebarCollapsed,
    toggleSidebar,
    archivedIds,
    starredMessages,
    setCommandPaletteOpen,
    setProfileModalUser,
  } = useUIStore();

  const { unreadByUser } = useConversation();

  const totalUnread = Object.values(unreadByUser).reduce(
    (sum, n) => sum + (n || 0),
    0
  );
  const starredCount = Object.keys(starredMessages || {}).length;
  const archivedCount = archivedIds.length;
  const activeChatsCount = Math.max(
    0,
    allUsers.length - archivedIds.filter((id) => allUsers.some((u) => u._id === id)).length
  );

  useEffect(() => {
    const handleOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setProfileMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await axios.post("/api/user/logout");
      localStorage.removeItem("ChatApp");
      Cookies.remove("jwt");
      toast.success("Logged out successfully");
      setAuthUser(undefined);
      window.location.reload();
    } catch (error) {
      console.log("Error in Logout", error);
      toast.error("Error in logging out");
      setLoggingOut(false);
    }
  };

  const navItems = [
    {
      id: "all",
      label: "All Chats",
      icon: MessageSquare,
      badge: activeChatsCount > 0 ? activeChatsCount : null,
      badgeType: "neutral",
    },
    {
      id: "unread",
      label: "Unread",
      icon: BellDot,
      badge: totalUnread > 0 ? totalUnread : null,
      badgeType: "coral",
    },
    {
      id: "archived",
      label: "Archived",
      icon: Archive,
      badge: archivedCount > 0 ? archivedCount : null,
      badgeType: "neutral",
    },
    {
      id: "starred",
      label: "Starred",
      icon: Star,
      badge: starredCount > 0 ? starredCount : null,
      badgeType: "neutral",
    },
    {
      id: "groups",
      label: "Groups",
      icon: Users,
      badge: null,
      badgeType: "neutral",
    },
    {
      id: "settings",
      label: "Settings",
      icon: Settings,
      badge: null,
      badgeType: "neutral",
    },
  ];

  const currentUser = authUser?.user;

  return (
    <motion.aside
      initial={false}
      animate={{ width: sidebarCollapsed ? 76 : 236 }}
      transition={{ type: "spring", stiffness: 320, damping: 32 }}
      className="hidden md:flex flex-col h-full shrink-0 bg-[#000000] border-r border-[var(--border-subtle)] select-none z-20"
    >
      {/* Top Brand Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--border-subtle)]/70">
        <div className="flex items-center gap-2.5 overflow-hidden">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7E69E8] to-[#5B45D6] flex items-center justify-center shadow-glow shrink-0">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="w-5 h-5 text-white"
              stroke="currentColor"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
            </svg>
          </div>
          {!sidebarCollapsed && (
            <motion.div
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0 }}
              className="min-w-0"
            >
              <span className="font-display font-bold text-base tracking-tight text-white">
                Pulse
              </span>
              <span className="ml-1.5 text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-[#7E69E8]/15 text-[#7E69E8] border border-[#7E69E8]/25">
                Pro
              </span>
            </motion.div>
          )}
        </div>

        <button
          onClick={toggleSidebar}
          title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-white hover:bg-white/5 transition-colors shrink-0"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="w-4 h-4" />
          ) : (
            <PanelLeftClose className="w-4 h-4" />
          )}
        </button>
      </div>

      {/* Quick Command Palette Trigger */}
      <div className="px-3 pt-3 pb-1">
        <button
          onClick={() => setCommandPaletteOpen(true)}
          title="Quick Search & Commands (Ctrl+K)"
          className={`w-full flex items-center ${
            sidebarCollapsed ? "justify-center px-0" : "justify-between px-3"
          } py-2 rounded-xl bg-[#121218] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-white hover:border-[#7E69E8]/50 transition-all group`}
        >
          <span className="flex items-center gap-2 text-xs">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] group-hover:text-[#7E69E8] transition-colors" />
            {!sidebarCollapsed && <span>Quick jump...</span>}
          </span>
          {!sidebarCollapsed && (
            <kbd className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#181820] border border-[var(--border-subtle)] text-[var(--text-muted)]">
              Ctrl K
            </kbd>
          )}
        </button>
      </div>

      {/* Main Navigation */}
      <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto custom-scrollbar">
        {!sidebarCollapsed && (
          <p className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Workspace
          </p>
        )}
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeNav === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveNav(item.id)}
              title={sidebarCollapsed ? item.label : undefined}
              className={`relative w-full flex items-center ${
                sidebarCollapsed ? "justify-center px-2" : "justify-between px-3"
              } py-2.5 rounded-xl text-sm font-medium transition-colors ${
                isActive
                  ? "text-white"
                  : "text-[var(--text-secondary)] hover:text-white hover:bg-white/[0.04]"
              }`}
            >
              {isActive && (
                <motion.div
                  layoutId="sidebarActivePill"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-[#7E69E8]/15 border border-[#7E69E8]/30"
                />
              )}

              <span className="relative z-10 flex items-center gap-3 min-w-0">
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                    isActive ? "text-[#7E69E8]" : ""
                  }`}
                />
                {!sidebarCollapsed && (
                  <span className="truncate">{item.label}</span>
                )}
              </span>

              {!sidebarCollapsed && item.badge !== null && (
                <span
                  className={`relative z-10 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                    item.badgeType === "coral"
                      ? "bg-[#F5A5A5]/15 text-[#F5A5A5] border border-[#F5A5A5]/30"
                      : "bg-[#181820] text-[var(--text-secondary)] border border-[var(--border-subtle)]"
                  }`}
                >
                  {item.badge}
                </span>
              )}

              {sidebarCollapsed &&
                item.badge !== null &&
                item.badgeType === "coral" && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#F5A5A5]" />
                )}
            </button>
          );
        })}
      </nav>

      {/* Bottom User Profile with Dropdown */}
      <div
        ref={menuRef}
        className="relative p-3 border-t border-[var(--border-subtle)]/80"
      >
        <AnimatePresence>
          {profileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, y: 8, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 6, scale: 0.96 }}
              transition={{ duration: 0.15 }}
              className={`absolute bottom-full mb-2 ${
                sidebarCollapsed ? "left-3 w-56" : "left-3 right-3"
              } rounded-2xl bg-[#181820] border border-[var(--border-subtle)] shadow-panel p-1.5 z-50`}
            >
              <div className="px-3 py-2 border-b border-[var(--border-subtle)]/70 mb-1">
                <p className="text-xs font-semibold text-white truncate">
                  {currentUser?.fullname}
                </p>
                <p className="text-[11px] text-[var(--text-muted)] truncate">
                  {currentUser?.email}
                </p>
              </div>
              <button
                onClick={() => {
                  setProfileMenuOpen(false);
                  if (currentUser) {
                    setProfileModalUser({ ...currentUser, isSelf: true });
                  }
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:text-white hover:bg-white/5 transition-colors"
              >
                <UserIcon className="w-3.5 h-3.5 text-[#7E69E8]" />
                Profile details
              </button>
              <button
                onClick={() => {
                  setProfileMenuOpen(false);
                  setActiveNav("settings");
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:text-white hover:bg-white/5 transition-colors"
              >
                <Palette className="w-3.5 h-3.5 text-[#7E69E8]" />
                Themes & preferences
              </button>
              <button
                onClick={() => {
                  setProfileMenuOpen(false);
                  setCommandPaletteOpen(true);
                }}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[var(--text-secondary)] hover:text-white hover:bg-white/5 transition-colors"
              >
                <Command className="w-3.5 h-3.5 text-[#7E69E8]" />
                Command palette
              </button>
              <div className="my-1 border-t border-[var(--border-subtle)]/70" />
              <button
                onClick={handleLogout}
                disabled={loggingOut}
                className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs text-[#F5A5A5] hover:bg-[#F5A5A5]/10 transition-colors disabled:opacity-50"
              >
                <LogOut className="w-3.5 h-3.5" />
                {loggingOut ? "Signing out..." : "Sign out"}
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <button
          onClick={() => setProfileMenuOpen((v) => !v)}
          className={`w-full flex items-center ${
            sidebarCollapsed ? "justify-center p-1.5" : "justify-between p-2"
          } rounded-xl hover:bg-white/[0.05] transition-colors`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <Avatar
              name={currentUser?.fullname}
              id={currentUser?._id}
              isOnline={true}
              size="sm"
            />
            {!sidebarCollapsed && (
              <div className="text-left min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {currentUser?.fullname}
                </p>
                <p className="text-[11px] text-emerald-400 flex items-center gap-1">
                  Active now
                </p>
              </div>
            )}
          </div>
          {!sidebarCollapsed && (
            <ChevronUp
              className={`w-4 h-4 text-[var(--text-muted)] transition-transform ${
                profileMenuOpen ? "rotate-180" : ""
              }`}
            />
          )}
        </button>
      </div>
    </motion.aside>
  );
}

export default Sidebar;
