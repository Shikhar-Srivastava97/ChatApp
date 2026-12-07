import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Phone,
  Video,
  Search,
  MoreVertical,
  X,
  Pin,
  Archive,
  User as UserIcon,
  Download,
  Lock,
  ShieldCheck,
  ShieldAlert,
} from "lucide-react";
import toast from "react-hot-toast";
import useConversation from "../../zustand/useConversation.js";
import useUIStore from "../../zustand/useUIStore.js";
import { useSocketContext } from "../../context/SocketContext.jsx";
import { useAuth } from "../../context/AuthProvider.jsx";
import Avatar from "../../components/ui/Avatar.jsx";
import LastSeen from "../../components/presence/LastSeen.jsx";
import { getSessionAndSafetyInfo } from "../../crypto/e2eeService.js";

function Chatuser() {
  const [authUser] = useAuth();
  const { selectedConversation, setSelectedConversation, messages, typingUsers } =
    useConversation();
  const {
    pinnedIds,
    togglePin,
    archivedIds,
    toggleArchive,
    setProfileModalUser,
    setSecurityModalUser,
    chatSearchOpen,
    setChatSearchOpen,
    chatSearchQuery,
    setChatSearchQuery,
    securityRevision,
  } = useUIStore();
  const { onlineUsers, presenceMap } = useSocketContext();

  const [menuOpen, setMenuOpen] = useState(false);
  const [securityInfo, setSecurityInfo] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [menuOpen]);

  useEffect(() => {
    let cancelled = false;
    if (!authUser?.user?._id || !selectedConversation?._id) {
      setSecurityInfo(null);
      return undefined;
    }
    getSessionAndSafetyInfo(authUser.user._id, selectedConversation._id)
      .then((info) => {
        if (!cancelled) setSecurityInfo(info);
      })
      .catch(() => {
        if (!cancelled) setSecurityInfo(null);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, selectedConversation, securityRevision]);

  if (!selectedConversation) return null;

  const presence = presenceMap[selectedConversation._id];
  const isOnline = presence
    ? Boolean(presence.isOnline && !presence.hidden)
    : onlineUsers.includes(selectedConversation._id);
  const lastSeen = presence?.lastSeen || null;
  const hidden = Boolean(presence?.hidden);
  const isTyping = typingUsers[selectedConversation._id];
  const isPinned = pinnedIds.includes(selectedConversation._id);
  const isArchived = archivedIds.includes(selectedConversation._id);

  const matchCount = chatSearchQuery.trim()
    ? messages.filter((m) =>
        (m.decryptedText ?? m.message ?? "")
          .toLowerCase()
          .includes(chatSearchQuery.toLowerCase())
      ).length
    : 0;

  const handleExportChat = () => {
    setMenuOpen(false);
    if (messages.length === 0) {
      toast("No messages to export yet.");
      return;
    }
    const lines = messages.map((m) => {
      const who =
        m.senderId === selectedConversation._id
          ? selectedConversation.fullname
          : "You";
      const content = m.decryptedText ?? m.message;
      return `[${new Date(m.createdAt).toLocaleString()}] ${who}: ${content}`;
    });
    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `chat-${selectedConversation.fullname
      .toLowerCase()
      .replace(/\s+/g, "-")}.txt`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Chat transcript exported");
  };

  return (
    <header className="shrink-0 bg-[var(--bg-secondary)]/90 backdrop-blur-md border-b border-[var(--border-subtle)] z-10">
      <div className="h-16 px-4 md:px-6 flex items-center justify-between gap-3">
        {/* Left: Back (mobile) + Contact Info */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setSelectedConversation(null)}
            aria-label="Back to conversations"
            className="md:hidden p-2 -ml-1 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setProfileModalUser(selectedConversation)}
            className="flex items-center gap-3 min-w-0 text-left group"
          >
            <Avatar
              name={selectedConversation.fullname}
              id={selectedConversation._id}
              isOnline={isOnline}
              size="md"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="font-display font-semibold text-sm md:text-base text-[var(--text-primary)] group-hover:text-[#7E69E8] transition-colors truncate">
                  {selectedConversation.fullname}
                </h2>
                {isPinned && (
                  <Pin className="w-3 h-3 text-[#7E69E8] shrink-0" />
                )}
              </div>
              <LastSeen
                isOnline={isOnline}
                lastSeen={lastSeen}
                hidden={hidden}
                isTyping={isTyping}
              />
            </div>
          </button>
        </div>

        {/* Right: E2EE Badge + Actions */}
        <div className="flex items-center gap-1 md:gap-1.5">
          {/* Genuine E2EE Status Pill */}
          <button
            type="button"
            onClick={() => setSecurityModalUser(selectedConversation)}
            title="View End-to-End Encryption & Safety Number"
            className={`hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
              securityInfo?.identityChanged
                ? "bg-[#F5A5A5]/15 text-[#F5A5A5] border-[#F5A5A5]/35"
                : securityInfo?.hasSession && securityInfo?.verified
                ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                : securityInfo?.hasSession
                ? "bg-[#7E69E8]/15 text-[#7E69E8] border-[#7E69E8]/30"
                : "bg-[var(--bg-card)] text-[var(--text-muted)] border-[var(--border-subtle)] hover:text-[var(--text-primary)]"
            }`}
          >
            {securityInfo?.identityChanged ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Key Changed</span>
              </>
            ) : securityInfo?.hasSession && securityInfo?.verified ? (
              <>
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verified</span>
              </>
            ) : securityInfo?.hasSession ? (
              <>
                <Lock className="w-3 h-3" />
                <span>Encrypted</span>
              </>
            ) : (
              <>
                <Lock className="w-3 h-3" />
                <span>E2EE</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() =>
              toast("Voice calls require WebRTC signaling on the backend.", {
                icon: "📞",
              })
            }
            title="Voice call (requires WebRTC backend)"
            className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Phone className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() =>
              toast("Video calls require WebRTC signaling on the backend.", {
                icon: "🎥",
              })
            }
            title="Video call (requires WebRTC backend)"
            className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Video className="w-[18px] h-[18px]" />
          </button>

          <button
            type="button"
            onClick={() => setChatSearchOpen(!chatSearchOpen)}
            title="Search in conversation"
            className={`p-2 rounded-xl transition-colors ${
              chatSearchOpen
                ? "bg-[#7E69E8]/15 text-[#7E69E8]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            }`}
          >
            <Search className="w-[18px] h-[18px]" />
          </button>

          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              title="More options"
              className="p-2 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              <MoreVertical className="w-[18px] h-[18px]" />
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, y: 6, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.95 }}
                  transition={{ duration: 0.14 }}
                  className="absolute right-0 mt-2 w-52 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-panel p-1.5 z-40"
                >
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setSecurityModalUser(selectedConversation);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    Encryption &amp; Safety
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      setProfileModalUser(selectedConversation);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                  >
                    <UserIcon className="w-3.5 h-3.5 text-[#7E69E8]" />
                    Contact profile
                  </button>
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      togglePin(selectedConversation._id);
                      toast.success(
                        isPinned ? "Conversation unpinned" : "Conversation pinned"
                      );
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                  >
                    <Pin className="w-3.5 h-3.5 text-[#7E69E8]" />
                    {isPinned ? "Unpin chat" : "Pin chat"}
                  </button>
                  <button
                    onClick={handleExportChat}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
                  >
                    <Download className="w-3.5 h-3.5 text-[#7E69E8]" />
                    Export transcript
                  </button>
                  <div className="my-1 border-t border-[var(--border-subtle)]/70" />
                  <button
                    onClick={() => {
                      setMenuOpen(false);
                      toggleArchive(selectedConversation._id);
                      toast.success(
                        isArchived ? "Chat unarchived" : "Chat archived"
                      );
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[#F5A5A5] hover:bg-[#F5A5A5]/10 transition-colors"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    {isArchived ? "Unarchive chat" : "Archive chat"}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Expandable Search-in-Conversation Bar */}
      <AnimatePresence>
        {chatSearchOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="overflow-hidden border-t border-[var(--border-subtle)]/70"
          >
            <div className="px-4 md:px-6 py-2.5 flex items-center gap-3 bg-[var(--bg-card)]/60">
              <Search className="w-4 h-4 text-[#7E69E8] shrink-0" />
              <input
                type="text"
                autoFocus
                value={chatSearchQuery}
                onChange={(e) => setChatSearchQuery(e.target.value)}
                placeholder="Find decrypted messages in this conversation..."
                className="flex-1 bg-transparent text-xs md:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none"
              />
              {chatSearchQuery.trim() && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[#7E69E8]/15 text-[#7E69E8]">
                  {matchCount} {matchCount === 1 ? "match" : "matches"}
                </span>
              )}
              <button
                type="button"
                onClick={() => setChatSearchOpen(false)}
                className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/5"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}

export default Chatuser;
