import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Pin,
  Archive,
  ArchiveRestore,
  MailOpen,
  Mail,
  User as UserIcon,
  MoreHorizontal,
  ShieldCheck,
  UserMinus,
} from "lucide-react";
import useConversation from "../../zustand/useConversation.js";
import useUIStore from "../../zustand/useUIStore.js";
import { useSocketContext } from "../../context/SocketContext.jsx";
import Avatar from "../../components/ui/Avatar.jsx";
import TypingIndicator from "../../components/chat/TypingIndicator.jsx";
import { formatRelativeTime, parseReplyMessage } from "../../utils/chatHelpers.js";
import toast from "react-hot-toast";

function User({ user, onRemoveContact }) {
  const {
    selectedConversation,
    setSelectedConversation,
    lastMessagesByUser,
    unreadByUser,
    typingUsers,
    markUnread,
    clearUnread,
  } = useConversation();

  const {
    pinnedIds,
    togglePin,
    archivedIds,
    toggleArchive,
    setProfileModalUser,
    setSecurityModalUser,
  } = useUIStore();

  const { onlineUsers, presenceMap } = useSocketContext();
  const [menuPos, setMenuPos] = useState(null);
  const menuRef = useRef(null);

  const presence = presenceMap[user._id];
  const isOnline = presence
    ? Boolean(presence.isOnline && !presence.hidden)
    : onlineUsers.includes(user._id);
  const isSelected = selectedConversation?._id === user._id;
  const isPinned = pinnedIds.includes(user._id);
  const isArchived = archivedIds.includes(user._id);
  const unreadCount = unreadByUser[user._id] || 0;
  const isTyping = typingUsers[user._id];
  const lastMsg = lastMessagesByUser[user._id];

  useEffect(() => {
    if (!menuPos) return undefined;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuPos(null);
      }
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [menuPos]);

  const handleContextMenu = (e) => {
    e.preventDefault();
    const x = Math.min(e.clientX, window.innerWidth - 205);
    const y = Math.min(e.clientY, window.innerHeight - 340);
    setMenuPos({ x, y });
  };

  let previewText = "Saved contact";
  if (lastMsg) {
    const rawPreview =
      lastMsg.decryptedText ??
      (lastMsg.isEncrypted ? "🔒 Encrypted message" : lastMsg.message);
    if (rawPreview) {
      const parsed = parseReplyMessage(rawPreview);
      previewText = parsed.body || rawPreview;
    }
  }

  return (
    <div className="relative px-2.5">
      <div
        onClick={() => setSelectedConversation(user)}
        onContextMenu={handleContextMenu}
        className={`group relative flex items-center gap-3 px-3 py-3 rounded-xl cursor-pointer transition-all duration-200 ${
          isSelected
            ? "bg-[#7E69E8]/15 border border-[#7E69E8]/35"
            : "border border-transparent hover:bg-[var(--surface-hover)]"
        }`}
      >
        {isSelected && (
          <motion.span
            layoutId="activeChatBar"
            className="absolute left-0 top-2.5 bottom-2.5 w-1 rounded-r-full bg-[#7E69E8]"
          />
        )}

        <Avatar
          name={user.fullname}
          id={user._id}
          isOnline={isOnline}
          size="md"
          onClick={(e) => {
            e.stopPropagation();
            setProfileModalUser(user);
          }}
        />

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-w-0">
              <h3 className="text-sm font-semibold truncate text-[var(--text-primary)]">
                {user.fullname}
              </h3>
              {isPinned && (
                <Pin className="w-3 h-3 text-[#7E69E8] shrink-0 fill-[#7E69E8]/30" />
              )}
            </div>

            <span className="text-[11px] text-[var(--text-muted)] shrink-0">
              {lastMsg?.createdAt ? formatRelativeTime(lastMsg.createdAt) : ""}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 mt-0.5">
            {isTyping ? (
              <TypingIndicator typingUsersList={[user.fullname]} compact />
            ) : (
              <p
                className={`text-xs truncate ${
                  unreadCount > 0
                    ? "text-[var(--text-primary)] font-medium"
                    : "text-[var(--text-muted)]"
                }`}
              >
                {previewText}
              </p>
            )}

            <div className="flex items-center gap-1 shrink-0">
              {unreadCount > 0 && (
                <span className="min-w-[18px] h-[18px] px-1.5 rounded-full bg-[#F5A5A5] text-[#09090D] text-[10px] font-bold flex items-center justify-center">
                  {unreadCount}
                </span>
              )}

              <button
                type="button"
                aria-label="Conversation options"
                onClick={(e) => {
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  setMenuPos({
                    x: Math.min(rect.left, window.innerWidth - 205),
                    y: Math.min(rect.bottom + 6, window.innerHeight - 340),
                  });
                }}
                className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/10 transition-all"
              >
                <MoreHorizontal className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Context Menu */}
      <AnimatePresence>
        {menuPos && (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.12 }}
            style={{ top: menuPos.y, left: menuPos.x }}
            className="fixed w-48 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-panel p-1.5 z-50"
          >
            <button
              onClick={(e) => {
                e.stopPropagation();
                togglePin(user._id);
                toast.success(
                  isPinned ? `Unpinned ${user.fullname}` : `Pinned ${user.fullname}`
                );
                setMenuPos(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              <Pin className="w-3.5 h-3.5 text-[#7E69E8]" />
              {isPinned ? "Unpin conversation" : "Pin conversation"}
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                if (unreadCount > 0) {
                  clearUnread(user._id);
                } else {
                  markUnread(user._id);
                }
                setMenuPos(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              {unreadCount > 0 ? (
                <>
                  <MailOpen className="w-3.5 h-3.5 text-[#7E69E8]" />
                  Mark as read
                </>
              ) : (
                <>
                  <Mail className="w-3.5 h-3.5 text-[#F5A5A5]" />
                  Mark as unread
                </>
              )}
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                setProfileModalUser(user);
                setMenuPos(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              <UserIcon className="w-3.5 h-3.5 text-[#7E69E8]" />
              View profile
            </button>

            <button
              onClick={(e) => {
                e.stopPropagation();
                setSecurityModalUser(user);
                setMenuPos(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Encryption &amp; Safety
            </button>

            <div className="my-1 border-t border-[var(--border-subtle)]/70" />

            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleArchive(user._id);
                toast.success(
                  isArchived
                    ? `Restored ${user.fullname}`
                    : `Archived ${user.fullname}`
                );
                setMenuPos(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[#F5A5A5] hover:bg-[#F5A5A5]/10 transition-colors"
            >
              {isArchived ? (
                <>
                  <ArchiveRestore className="w-3.5 h-3.5" />
                  Unarchive chat
                </>
              ) : (
                <>
                  <Archive className="w-3.5 h-3.5" />
                  Archive chat
                </>
              )}
            </button>

            <div className="my-1 border-t border-[var(--border-subtle)]/70" />

            <button
              onClick={async (e) => {
                e.stopPropagation();
                setMenuPos(null);
                await onRemoveContact?.(user);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[#F5A5A5] hover:bg-[#F5A5A5]/10 transition-colors"
            >
              <UserMinus className="w-3.5 h-3.5" />
              Remove contact
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default User;
