import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Search, MessageSquarePlus } from "lucide-react";
import Avatar from "../ui/Avatar";
import useUIStore from "../../zustand/useUIStore";
import useConversation from "../../zustand/useConversation";
import { useSocketContext } from "../../context/SocketContext";

function NewChatModal({ allUsers = [] }) {
  const { newChatModalOpen, setNewChatModalOpen, setActiveNav } = useUIStore();
  const { setSelectedConversation } = useConversation();
  const { onlineUsers, presenceMap } = useSocketContext();
  const [query, setQuery] = useState("");

  if (!newChatModalOpen) return null;

  const filtered = allUsers.filter(
    (u) =>
      u.fullname?.toLowerCase().includes(query.toLowerCase()) ||
      u.email?.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setNewChatModalOpen(false)}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-3xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-panel overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquarePlus className="w-4 h-4 text-[#7E69E8]" />
              <h3 className="font-display font-semibold text-sm text-[var(--text-primary)]">
                New Conversation
              </h3>
            </div>
            <button
              onClick={() => setNewChatModalOpen(false)}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-4 space-y-3">
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3" />
              <input
                type="text"
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search registered users..."
                className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[#7E69E8]"
              />
            </div>

            <div className="max-h-72 overflow-y-auto custom-scrollbar space-y-1">
              {filtered.map((user) => {
                const p = presenceMap[user._id];
                const isOnline = p
                  ? Boolean(p.isOnline && !p.hidden)
                  : onlineUsers.includes(user._id);
                return (
                  <button
                    key={user._id}
                    onClick={() => {
                      setSelectedConversation(user);
                      setActiveNav("all");
                      setNewChatModalOpen(false);
                    }}
                    className="w-full flex items-center justify-between p-2.5 rounded-xl hover:bg-[var(--surface-hover)] transition-colors text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar
                        name={user.fullname}
                        id={user._id}
                        isOnline={isOnline}
                        size="sm"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                          {user.fullname}
                        </p>
                        <p className="text-[11px] text-[var(--text-muted)] truncate">
                          {user.email}
                        </p>
                      </div>
                    </div>
                    <span
                      className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${
                        isOnline
                          ? "bg-emerald-500/15 text-emerald-400"
                          : "bg-[var(--bg-card)] text-[var(--text-muted)]"
                      }`}
                    >
                      {isOnline ? "Online" : "Offline"}
                    </span>
                  </button>
                );
              })}
              {filtered.length === 0 && (
                <p className="text-center text-xs text-[var(--text-muted)] py-8">
                  No matching users found.
                </p>
              )}
            </div>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default NewChatModal;
