import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Mail,
  Copy,
  Pin,
  Archive,
  MessageSquare,
  Calendar,
  ExternalLink,
  Link2,
  ShieldCheck,
} from "lucide-react";
import toast from "react-hot-toast";
import Avatar from "../ui/Avatar";
import LastSeen from "../presence/LastSeen";
import useUIStore from "../../zustand/useUIStore";
import useConversation from "../../zustand/useConversation";
import { useSocketContext } from "../../context/SocketContext";
import { extractSharedLinks } from "../../utils/chatHelpers";

function ProfileCardModal() {
  const {
    profileModalUser,
    setProfileModalUser,
    setSecurityModalUser,
    pinnedIds,
    togglePin,
    archivedIds,
    toggleArchive,
    starredMessages,
  } = useUIStore();
  const { selectedConversation, setSelectedConversation, messages } =
    useConversation();
  const { onlineUsers, presenceMap } = useSocketContext();

  if (!profileModalUser) return null;

  const isSelf = Boolean(profileModalUser.isSelf);
  const presence = presenceMap[profileModalUser._id];
  const isOnline = isSelf
    ? true
    : presence
    ? Boolean(presence.isOnline && !presence.hidden)
    : onlineUsers.includes(profileModalUser._id);
  const lastSeen = presence?.lastSeen || null;
  const hidden = Boolean(presence?.hidden);

  const isPinned = pinnedIds.includes(profileModalUser._id);
  const isArchived = archivedIds.includes(profileModalUser._id);

  const isViewingActiveChat =
    selectedConversation?._id === profileModalUser._id;
  const hydratedMessages = isViewingActiveChat
    ? messages.map((m) => ({
        ...m,
        message: m.decryptedText ?? m.message,
      }))
    : [];
  const sharedLinks = isViewingActiveChat
    ? extractSharedLinks(hydratedMessages)
    : [];

  const starredForUser = Object.values(starredMessages || {}).filter(
    (m) => m.peerUser?._id === profileModalUser._id
  ).length;

  const joinedDate = profileModalUser.createdAt
    ? new Date(profileModalUser.createdAt).toLocaleDateString([], {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : null;

  const copyEmail = () => {
    if (!profileModalUser.email) return;
    navigator.clipboard.writeText(profileModalUser.email);
    toast.success("Email copied");
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setProfileModalUser(null)}
        className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.94, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.94, y: 12 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-3xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-panel overflow-hidden"
        >
          {/* Header Banner */}
          <div className="relative h-24 bg-gradient-to-br from-[#7E69E8]/35 via-[#181820] to-[#F5A5A5]/15 border-b border-[var(--border-subtle)]">
            <button
              type="button"
              onClick={() => setProfileModalUser(null)}
              aria-label="Close profile"
              className="absolute top-3 right-3 p-2 rounded-xl bg-black/40 text-white/80 hover:text-white hover:bg-black/60 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-6 pb-6 -mt-10 relative">
            <div className="flex items-end justify-between gap-4">
              <Avatar
                name={profileModalUser.fullname}
                id={profileModalUser._id}
                isOnline={isOnline}
                size="xl"
                className="ring-4 ring-[var(--bg-secondary)] rounded-full"
              />
              <div className="px-2.5 py-1 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)]">
                {isSelf ? (
                  <span className="text-[11px] font-semibold text-emerald-400">
                    ● Online
                  </span>
                ) : (
                  <LastSeen
                    isOnline={isOnline}
                    lastSeen={lastSeen}
                    hidden={hidden}
                  />
                )}
              </div>
            </div>

            <div className="mt-3">
              <h2 className="font-display font-bold text-xl text-[var(--text-primary)]">
                {profileModalUser.fullname}
                {isSelf && (
                  <span className="ml-2 text-xs font-medium text-[#7E69E8]">
                    (You)
                  </span>
                )}
              </h2>
              <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                <Mail className="w-3.5 h-3.5 text-[#7E69E8]" />
                <span className="truncate">{profileModalUser.email}</span>
                <button
                  type="button"
                  onClick={copyEmail}
                  title="Copy email"
                  className="p-1 rounded hover:bg-white/5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                >
                  <Copy className="w-3 h-3" />
                </button>
              </div>
              {joinedDate && (
                <div className="mt-1 flex items-center gap-2 text-xs text-[var(--text-muted)]">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Joined {joinedDate}</span>
                </div>
              )}
            </div>

            {/* Quick Actions */}
            {!isSelf && (
              <div className="mt-5 grid grid-cols-4 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedConversation(profileModalUser);
                    setProfileModalUser(null);
                  }}
                  className="flex flex-col items-center gap-1.5 py-2.5 rounded-2xl bg-[#7E69E8] hover:bg-[#6D56DE] text-white text-[11px] font-medium transition-colors"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Message</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const user = profileModalUser;
                    setProfileModalUser(null);
                    setSecurityModalUser(user);
                  }}
                  className="flex flex-col items-center gap-1.5 py-2.5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-emerald-400 text-[11px] font-medium transition-colors"
                >
                  <ShieldCheck className="w-4 h-4" />
                  <span>Safety</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    togglePin(profileModalUser._id);
                    toast.success(isPinned ? "Unpinned" : "Pinned");
                  }}
                  className={`flex flex-col items-center gap-1.5 py-2.5 rounded-2xl border text-[11px] font-medium transition-colors ${
                    isPinned
                      ? "bg-[#7E69E8]/15 border-[#7E69E8] text-[#7E69E8]"
                      : "bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Pin className="w-4 h-4" />
                  <span>{isPinned ? "Pinned" : "Pin"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleArchive(profileModalUser._id);
                    toast.success(isArchived ? "Unarchived" : "Archived");
                  }}
                  className={`flex flex-col items-center gap-1.5 py-2.5 rounded-2xl border text-[11px] font-medium transition-colors ${
                    isArchived
                      ? "bg-[#F5A5A5]/15 border-[#F5A5A5] text-[#F5A5A5]"
                      : "bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  }`}
                >
                  <Archive className="w-4 h-4" />
                  <span>{isArchived ? "Archived" : "Archive"}</span>
                </button>
              </div>
            )}

            {/* Shared Media & Links Section */}
            {!isSelf && (
              <div className="mt-5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-[#7E69E8]" />
                    Shared Links &amp; Stats
                  </span>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    {starredForUser} starred
                  </span>
                </div>

                {isViewingActiveChat ? (
                  sharedLinks.length > 0 ? (
                    <div className="space-y-1.5 max-h-28 overflow-y-auto custom-scrollbar">
                      {sharedLinks.slice(0, 5).map((item, idx) => (
                        <a
                          key={`${item.messageId}-${idx}`}
                          href={item.url}
                          target="_blank"
                          rel="noreferrer"
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-xs text-[#7E69E8] hover:underline"
                        >
                          <span className="truncate">{item.url}</span>
                          <ExternalLink className="w-3 h-3 shrink-0" />
                        </a>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-[var(--text-muted)]">
                      No links shared in this conversation yet ({messages.length}{" "}
                      {messages.length === 1 ? "message" : "messages"} loaded).
                    </p>
                  )
                ) : (
                  <p className="text-xs text-[var(--text-muted)]">
                    Open this conversation to inspect shared links and message
                    history.
                  </p>
                )}
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default ProfileCardModal;
