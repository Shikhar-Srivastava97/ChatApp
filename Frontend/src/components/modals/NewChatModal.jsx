import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Search,
  MessageSquarePlus,
  UserPlus,
  MessageSquare,
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";
import Avatar from "../ui/Avatar";
import useUIStore from "../../zustand/useUIStore";
import useConversation from "../../zustand/useConversation";
import { useSocketContext } from "../../context/SocketContext";

function NewChatModal({ allUsers = [], refreshContacts }) {
  const { newChatModalOpen, setNewChatModalOpen, setActiveNav } = useUIStore();
  const { setSelectedConversation } = useConversation();
  const { onlineUsers, presenceMap } = useSocketContext();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState(null);
  const [addingUserId, setAddingUserId] = useState(null);

  const savedUserIds = new Set(allUsers.map((user) => user._id));

  useEffect(() => {
    let active = true;
    const trimmedQuery = query.trim();
    if (!newChatModalOpen || trimmedQuery.length < 2) {
      setResults([]);
      setSearchError(null);
      setSearchLoading(false);
      return () => {
        active = false;
      };
    }

    setSearchLoading(true);
    setSearchError(null);
    setResults([]);
    const timeoutId = setTimeout(async () => {
      try {
        const response = await axios.get("/api/users/search", {
          params: { q: trimmedQuery },
        });
        if (active) {
          setResults(Array.isArray(response.data) ? response.data : []);
        }
      } catch (error) {
        console.log("Error searching users:", error?.message);
        if (active) {
          setSearchError(error?.response?.data?.error || "Search failed");
          setResults([]);
        }
      } finally {
        if (active) setSearchLoading(false);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timeoutId);
    };
  }, [query, newChatModalOpen]);

  const addContact = async (user) => {
    setAddingUserId(user._id);
    try {
      await axios.post("/api/contacts", { contactUserId: user._id });
      await refreshContacts?.();
      toast.success(`${user.fullname} added to contacts`);
    } catch (error) {
      toast.error(error?.response?.data?.error || "Failed to add contact");
    } finally {
      setAddingUserId(null);
    }
  };

  const startConversation = (user) => {
    if (!savedUserIds.has(user._id)) return;
    setSelectedConversation(user);
    setActiveNav("all");
    setNewChatModalOpen(false);
  };

  if (!newChatModalOpen) return null;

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
                placeholder="Search registered users by name or email..."
                className="w-full pl-9 pr-3 py-2.5 text-xs rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[#7E69E8]"
              />
            </div>

            <div className="max-h-72 overflow-y-auto custom-scrollbar space-y-1">
              {results.map((user) => {
                const p = presenceMap[user._id];
                const isOnline = p
                  ? Boolean(p.isOnline && !p.hidden)
                  : onlineUsers.includes(user._id);
                const isSaved = savedUserIds.has(user._id);
                return (
                  <div
                    key={user._id}
                    className="w-full flex items-center justify-between gap-2 p-2.5 rounded-xl hover:bg-[var(--surface-hover)] transition-colors"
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
                          {isSaved ? "Saved contact" : "Pulse user"}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-[10px] font-medium ${
                          isOnline ? "text-emerald-400" : "text-[var(--text-muted)]"
                        }`}
                      >
                        {isOnline ? "Online" : "Offline"}
                      </span>
                      {isSaved ? (
                        <button
                          type="button"
                          onClick={() => startConversation(user)}
                          className="p-2 rounded-lg text-[#7E69E8] hover:bg-[#7E69E8]/15"
                          title="Start conversation"
                          aria-label={`Start conversation with ${user.fullname}`}
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => addContact(user)}
                          disabled={addingUserId === user._id}
                          className="p-2 rounded-lg text-[#7E69E8] hover:bg-[#7E69E8]/15 disabled:opacity-50"
                          title="Add contact"
                          aria-label={`Add ${user.fullname} as a contact`}
                        >
                          <UserPlus className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
              {searchLoading && (
                <p className="text-center text-xs text-[var(--text-muted)] py-5">
                  Searching users...
                </p>
              )}
              {searchError && (
                <p className="text-center text-xs text-rose-300 py-5">
                  {searchError}
                </p>
              )}
              {!searchLoading && !searchError && query.trim().length < 2 && (
                <p className="text-center text-xs text-[var(--text-muted)] py-8">
                  Enter at least 2 characters to search.
                </p>
              )}
              {!searchLoading &&
                !searchError &&
                query.trim().length >= 2 &&
                results.length === 0 && (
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
