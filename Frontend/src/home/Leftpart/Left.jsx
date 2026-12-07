import {
  SquarePen,
  MessageSquare,
  BellDot,
  Archive,
  Star,
  Users as UsersIcon,
  Settings,
  LogOut,
} from "lucide-react";
import axios from "axios";
import Cookies from "js-cookie";
import toast from "react-hot-toast";
import Search from "./Search";
import Users from "./Users";
import SettingsView from "./SettingsView";
import useUIStore from "../../zustand/useUIStore";
import useConversation from "../../zustand/useConversation";
import { useSocketContext } from "../../context/SocketContext";
import { useAuth } from "../../context/AuthProvider";

const TITLES = {
  all: "Messages",
  unread: "Unread",
  archived: "Archived",
  starred: "Starred",
  groups: "Groups",
  settings: "Settings & Privacy",
};

function Left({
  allUsers = [],
  loading = false,
  error = null,
  refreshContacts,
}) {
  const { activeNav, setActiveNav, setNewChatModalOpen, setProfileModalUser } =
    useUIStore();
  const { unreadByUser } = useConversation();
  const { onlineUsers, presenceMap } = useSocketContext();
  const [authUser, setAuthUser] = useAuth();

  const totalUnread = Object.values(unreadByUser).reduce(
    (sum, n) => sum + (n || 0),
    0
  );
  const onlineCount = allUsers.filter((u) => {
    const p = presenceMap[u._id];
    if (p) return Boolean(p.isOnline && !p.hidden);
    return onlineUsers.includes(u._id);
  }).length;

  const handleMobileLogout = async () => {
    try {
      await axios.post("/api/user/logout");
      localStorage.removeItem("ChatApp");
      Cookies.remove("jwt");
      toast.success("Logged out successfully");
      setAuthUser(undefined);
      window.location.reload();
    } catch {
      toast.error("Error in logging out");
    }
  };

  const mobileTabs = [
    { id: "all", icon: MessageSquare, label: "Chats" },
    { id: "unread", icon: BellDot, label: "Unread", badge: totalUnread },
    { id: "starred", icon: Star, label: "Starred" },
    { id: "archived", icon: Archive, label: "Archived" },
    { id: "groups", icon: UsersIcon, label: "Groups" },
    { id: "settings", icon: Settings, label: "Settings" },
  ];

  return (
    <div className="flex flex-col h-full w-full md:w-[330px] lg:w-[355px] shrink-0 bg-[var(--bg-secondary)] border-r border-[var(--border-subtle)]">
      {/* Section Header */}
      <div className="h-16 px-4 flex items-center justify-between border-b border-[var(--border-subtle)]/70 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="font-display font-bold text-lg tracking-tight text-[var(--text-primary)] truncate">
            {TITLES[activeNav] || "Messages"}
          </h1>
          {activeNav === "all" && (
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              {onlineCount} online
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setNewChatModalOpen(true)}
            title="Add contact or start a conversation"
            aria-label="Add contact or start a conversation"
            className="p-2 rounded-xl bg-[#7E69E8]/15 text-[#7E69E8] hover:bg-[#7E69E8] hover:text-white border border-[#7E69E8]/30 transition-all active:scale-95"
          >
            <SquarePen className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (authUser?.user) {
                setProfileModalUser({ ...authUser.user, isSelf: true });
              }
            }}
            title="Your profile"
            className="md:hidden w-8 h-8 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-bold text-[#7E69E8] flex items-center justify-center"
          >
            {authUser?.user?.fullname?.[0]?.toUpperCase() || "U"}
          </button>
          <button
            type="button"
            onClick={handleMobileLogout}
            title="Sign out"
            className="md:hidden p-2 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[#F5A5A5]"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Search & Filter Bar */}
      {activeNav !== "settings" && <Search unreadCount={totalUnread} />}

      {/* Main List or Settings */}
      <div className="flex-1 overflow-y-auto custom-scrollbar">
        {activeNav === "settings" ? (
          <SettingsView />
        ) : (
          <Users
            allUsers={allUsers}
            loading={loading}
            error={error}
            refreshContacts={refreshContacts}
            onAddContact={() => setNewChatModalOpen(true)}
          />
        )}
      </div>

      {/* Mobile Bottom Navigation Bar */}
      <div className="md:hidden flex items-center justify-around px-2 py-1.5 bg-[#000000] border-t border-[var(--border-subtle)] shrink-0">
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeNav === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveNav(tab.id)}
              className={`relative flex flex-col items-center gap-0.5 px-2.5 py-1.5 rounded-xl text-[10px] font-medium transition-colors ${
                isActive ? "text-[#7E69E8]" : "text-zinc-400"
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="absolute top-0.5 right-1.5 min-w-[14px] h-[14px] px-1 rounded-full bg-[#F5A5A5] text-[#09090D] text-[9px] font-bold flex items-center justify-center">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default Left;
