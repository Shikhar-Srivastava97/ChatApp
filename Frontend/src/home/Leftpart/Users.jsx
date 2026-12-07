import { useMemo } from "react";
import { motion } from "framer-motion";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Star,
  Users as UsersIcon,
  Archive,
  MessageSquareDashed,
  ArrowUpRight,
  Trash2,
} from "lucide-react";
import User from "./User";
import Loading from "../../components/Loading";
import useUIStore from "../../zustand/useUIStore";
import useConversation from "../../zustand/useConversation";
import { useSocketContext } from "../../context/SocketContext";
import { formatRelativeTime, parseReplyMessage } from "../../utils/chatHelpers";

function Users({
  allUsers = [],
  loading = false,
  error = null,
  refreshContacts,
  onAddContact,
}) {
  const {
    activeNav,
    chatFilter,
    searchQuery,
    pinnedIds,
    archivedIds,
    starredMessages,
    toggleStarMessage,
    setActiveNav,
  } = useUIStore();
  const { unreadByUser, lastMessagesByUser, setSelectedConversation } =
    useConversation();
  const { onlineUsers } = useSocketContext();

  const filteredUsers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    let list = allUsers.filter((u) => {
      const isArchived = archivedIds.includes(u._id);
      if (activeNav === "archived") return isArchived;
      if (isArchived) return false;

      if (activeNav === "unread" || chatFilter === "unread") {
        if (!(unreadByUser[u._id] > 0)) return false;
      }
      return true;
    });

    if (query) {
      list = list.filter(
        (u) =>
          u.fullname?.toLowerCase().includes(query) ||
          u.email?.toLowerCase().includes(query)
      );
    }

    // Sort: Pinned first -> Latest message timestamp -> Online status -> Alphabetical
    return [...list].sort((a, b) => {
      const aPinned = pinnedIds.indexOf(a._id);
      const bPinned = pinnedIds.indexOf(b._id);
      if (aPinned !== -1 || bPinned !== -1) {
        if (aPinned === -1) return 1;
        if (bPinned === -1) return -1;
        return aPinned - bPinned;
      }

      const aTime = lastMessagesByUser[a._id]?.createdAt
        ? new Date(lastMessagesByUser[a._id].createdAt).getTime()
        : 0;
      const bTime = lastMessagesByUser[b._id]?.createdAt
        ? new Date(lastMessagesByUser[b._id].createdAt).getTime()
        : 0;
      if (aTime !== bTime) return bTime - aTime;

      const aOnline = onlineUsers.includes(a._id) ? 1 : 0;
      const bOnline = onlineUsers.includes(b._id) ? 1 : 0;
      if (aOnline !== bOnline) return bOnline - aOnline;

      return (a.fullname || "").localeCompare(b.fullname || "");
    });
  }, [
    allUsers,
    activeNav,
    chatFilter,
    searchQuery,
    pinnedIds,
    archivedIds,
    unreadByUser,
    lastMessagesByUser,
    onlineUsers,
  ]);

  if (activeNav === "groups") {
    return (
      <div className="p-6 flex flex-col items-center justify-center text-center h-full">
        <div className="w-12 h-12 rounded-2xl bg-[#7E69E8]/15 border border-[#7E69E8]/30 flex items-center justify-center mb-4">
          <UsersIcon className="w-6 h-6 text-[#7E69E8]" />
        </div>
        <h3 className="text-sm font-display font-semibold text-[var(--text-primary)]">
          Group Conversations
        </h3>
        <p className="text-xs text-[var(--text-secondary)] mt-2 leading-relaxed max-w-[240px]">
          Your current backend supports direct 1-to-1 conversations. Group rooms
          will appear here once multi-member group endpoints are connected.
        </p>
        <div className="mt-4 w-full rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-3 text-left text-[11px] text-[var(--text-muted)] space-y-1">
          <p className="font-semibold text-[var(--text-secondary)]">
            Required backend support:
          </p>
          <p>• Group name &amp; admin fields in Conversation model</p>
          <p>• POST /api/conversation/group &amp; Socket room joins</p>
        </div>
        <button
          onClick={() => setActiveNav("all")}
          className="mt-4 px-4 py-2 rounded-xl bg-[#7E69E8] hover:bg-[#6D56DE] text-white text-xs font-medium transition-colors"
        >
          Back to Direct Chats
        </button>
      </div>
    );
  }

  if (activeNav === "starred") {
    const items = Object.values(starredMessages || {}).filter((item) => {
      if (!searchQuery.trim()) return true;
      const q = searchQuery.toLowerCase();
      return (
        item.message?.toLowerCase().includes(q) ||
        item.peerUser?.fullname?.toLowerCase().includes(q)
      );
    });

    if (items.length === 0) {
      return (
        <div className="p-6 flex flex-col items-center justify-center text-center h-full">
          <div className="w-12 h-12 rounded-2xl bg-[#7E69E8]/15 border border-[#7E69E8]/30 flex items-center justify-center mb-4">
            <Star className="w-6 h-6 text-[#7E69E8]" />
          </div>
          <h3 className="text-sm font-display font-semibold text-[var(--text-primary)]">
            No starred messages
          </h3>
          <p className="text-xs text-[var(--text-secondary)] mt-1.5 max-w-[220px]">
            Right-click or hover any message in a chat and choose Star to save
            it here for quick reference.
          </p>
        </div>
      );
    }

    return (
      <div className="p-3 space-y-2">
        {items.map((item) => {
          const parsed = parseReplyMessage(item.message);
          const matchedUser =
            allUsers.find((u) => u._id === item.peerUser?._id) || item.peerUser;

          return (
            <motion.div
              key={item._id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className="p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[#7E69E8]/40 transition-colors group"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                  {matchedUser?.fullname || "Conversation"}
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">
                  {formatRelativeTime(item.createdAt)}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] line-clamp-3 leading-relaxed">
                {parsed.body}
              </p>
              <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-[var(--border-subtle)]/60">
                <button
                  onClick={() => {
                    if (matchedUser) {
                      setSelectedConversation(matchedUser);
                    }
                  }}
                  className="text-[11px] font-medium text-[#7E69E8] hover:underline flex items-center gap-1"
                >
                  Open chat <ArrowUpRight className="w-3 h-3" />
                </button>
                <button
                  onClick={() => toggleStarMessage(item)}
                  title="Remove star"
                  className="text-[11px] text-[var(--text-muted)] hover:text-[#F5A5A5] flex items-center gap-1 transition-colors"
                >
                  <Trash2 className="w-3 h-3" /> Unstar
                </button>
              </div>
            </motion.div>
          );
        })}
      </div>
    );
  }

  if (loading && allUsers.length === 0) {
    return <Loading variant="users" />;
  }

  if (error && allUsers.length === 0) {
    return (
      <div className="p-6 flex flex-col items-center justify-center text-center h-full">
        <p className="text-sm text-[var(--text-primary)]">Contacts couldn’t load</p>
        <p className="text-xs text-[var(--text-muted)] mt-1">{error}</p>
        <button
          type="button"
          onClick={refreshContacts}
          className="mt-3 px-3 py-1.5 rounded-lg bg-[#7E69E8] text-white text-xs"
        >
          Try again
        </button>
      </div>
    );
  }

  if (filteredUsers.length === 0) {
    return (
      <div className="p-6 flex flex-col items-center justify-center text-center h-full">
        <div className="w-12 h-12 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-center mb-3">
          {activeNav === "archived" ? (
            <Archive className="w-5 h-5 text-[var(--text-muted)]" />
          ) : (
            <MessageSquareDashed className="w-5 h-5 text-[var(--text-muted)]" />
          )}
        </div>
        <h3 className="text-sm font-medium text-[var(--text-primary)]">
          {searchQuery
            ? "No matching contacts"
            : activeNav === "archived"
            ? "No archived chats"
            : activeNav === "unread" || chatFilter === "unread"
            ? "You're all caught up"
            : "No contacts yet"}
        </h3>
        <p className="text-xs text-[var(--text-muted)] mt-1 max-w-[210px]">
          {searchQuery
            ? `Try searching for another name or email.`
            : activeNav === "archived"
            ? "Right-click any conversation to archive it."
            : activeNav === "unread" || chatFilter === "unread"
            ? "New unread messages will appear here automatically."
            : "Search for a registered user and add them to start chatting."}
        </p>
        {!searchQuery && activeNav === "all" && (
          <button
            type="button"
            onClick={onAddContact}
            className="mt-4 px-3.5 py-2 rounded-xl bg-[#7E69E8] hover:bg-[#6D56DE] text-white text-xs font-medium transition-colors"
          >
            Add Contact
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="py-2 space-y-0.5">
      {filteredUsers.map((user) => (
        <User
          key={user._id}
          user={user}
          onRemoveContact={async (contact) => {
            try {
              await axios.delete(`/api/contacts/${contact.contactId}`);
              await refreshContacts?.();
              toast.success(`${contact.fullname} removed from contacts`);
            } catch (error) {
              toast.error(
                error?.response?.data?.error || "Failed to remove contact"
              );
            }
          }}
        />
      ))}
    </div>
  );
}

export default Users;
