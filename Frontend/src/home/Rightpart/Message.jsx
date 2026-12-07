import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Reply,
  Copy,
  Forward,
  Star,
  SmilePlus,
  CheckCheck,
  Lock,
  ShieldAlert,
} from "lucide-react";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthProvider";
import useUIStore from "../../zustand/useUIStore";
import useConversation from "../../zustand/useConversation";
import { formatMessageTime, parseReplyMessage } from "../../utils/chatHelpers";

const QUICK_EMOJIS = ["👍", "❤️", "😂", "😮", "🔥", "🎉"];

function HighlightText({ text, query }) {
  if (!query || !query.trim()) return text;
  const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const parts = text.split(new RegExp(`(${escaped})`, "gi"));
  return parts.map((part, i) =>
    part.toLowerCase() === query.toLowerCase() ? (
      <mark
        key={i}
        className="bg-[#F5A5A5]/40 text-white rounded px-0.5 font-medium"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

function Message({ message }) {
  const [authUser] = useAuth();
  const { selectedConversation } = useConversation();
  const {
    starredMessages,
    toggleStarMessage,
    reactions,
    toggleReaction,
    setReplyingTo,
    setForwardingMessage,
    setSecurityModalUser,
    chatSearchQuery,
  } = useUIStore();

  const [showReactBar, setShowReactBar] = useState(false);
  const [contextMenu, setContextMenu] = useState(null);
  const menuRef = useRef(null);

  const senderIdStr = String(message.senderId?._id || message.senderId || "");
  const itsMe = senderIdStr === String(authUser?.user?._id || "");
  const isStarred = Boolean(starredMessages[message._id]);
  const msgReactions = reactions[message._id] || [];

  const isFailed =
    message.encryptionStatus === "decryption_failed" ||
    message.encryptionStatus === "identity_changed";
  const isOtherDevice = message.encryptionStatus === "sent_other_device";

  const hasDecryptedText =
    typeof message.decryptedText === "string" &&
    message.decryptedText.length > 0;
  const fallbackPlain =
    !message.isEncrypted &&
    typeof message.message === "string" &&
    message.message !== "[E2EE]"
      ? message.message
      : "";

  const displayRaw = hasDecryptedText ? message.decryptedText : fallbackPlain;
  const isUnreadableEncrypted =
    !isFailed && !isOtherDevice && message.isEncrypted && !displayRaw;

  const { replyAuthor, replySnippet, body } = parseReplyMessage(displayRaw);

  const formattedTime = formatMessageTime(message.createdAt);

  useEffect(() => {
    if (!contextMenu) return undefined;
    const close = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setContextMenu(null);
      }
    };
    window.addEventListener("mousedown", close);
    window.addEventListener("scroll", close, true);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("scroll", close, true);
    };
  }, [contextMenu]);

  const handleCopy = () => {
    if (!body) return;
    navigator.clipboard.writeText(body);
    toast.success("Copied to clipboard");
    setContextMenu(null);
  };

  const handleContextMenu = (e) => {
    e.preventDefault();
    if (isFailed || isOtherDevice || isUnreadableEncrypted) return;
    const x = Math.min(e.clientX, window.innerWidth - 205);
    const y = Math.min(e.clientY, window.innerHeight - 260);
    setContextMenu({ x, y });
  };

  const starPayload = { ...message, message: body || displayRaw };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.18, ease: "easeOut" }}
      onContextMenu={handleContextMenu}
      className={`group flex flex-col px-4 md:px-6 py-1 ${
        itsMe ? "items-end" : "items-start"
      }`}
    >
      <div
        className={`relative flex items-end gap-2 max-w-[82%] sm:max-w-[70%] lg:max-w-[60%] ${
          itsMe ? "flex-row-reverse" : "flex-row"
        }`}
      >
        {/* Bubble */}
        <div
          className={`relative px-4 py-2.5 rounded-2xl text-sm leading-relaxed break-words whitespace-pre-wrap shadow-sm transition-shadow ${
            isFailed
              ? "bg-[#F5A5A5]/10 text-[#F5A5A5] border border-[#F5A5A5]/35 rounded-bl-sm"
              : itsMe
              ? "bg-[#7E69E8] text-white rounded-br-sm shadow-[#7E69E8]/15"
              : "bg-[var(--bubble-incoming)] text-[var(--text-primary)] border border-[var(--bubble-incoming-border)] rounded-bl-sm"
          }`}
        >
          {replyAuthor && !isFailed && !isOtherDevice && (
            <div
              className={`mb-2 px-2.5 py-1.5 rounded-xl border-l-2 text-xs ${
                itsMe
                  ? "bg-black/20 border-white/70 text-white/90"
                  : "bg-[var(--bg-secondary)] border-[#7E69E8] text-[var(--text-secondary)]"
              }`}
            >
              <p className="font-semibold text-[11px] mb-0.5">{replyAuthor}</p>
              <p className="line-clamp-2 opacity-85">{replySnippet}</p>
            </div>
          )}

          {isFailed ? (
            <div className="flex items-start gap-2 text-xs">
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">
                  {message.encryptionStatus === "identity_changed"
                    ? "Sender security key changed"
                    : "Unable to decrypt message"}
                </p>
                <p className="opacity-85 mt-0.5">
                  {message.encryptionStatus === "identity_changed"
                    ? "Verify the updated safety number before continuing."
                    : "Ciphertext authentication failed or session keys were reset."}
                </p>
                {message.encryptionStatus === "identity_changed" && (
                  <button
                    type="button"
                    onClick={() => setSecurityModalUser(selectedConversation)}
                    className="mt-1.5 underline font-semibold"
                  >
                    Review security key
                  </button>
                )}
              </div>
            </div>
          ) : isOtherDevice ? (
            <p className="text-xs italic opacity-75">
              Encrypted message sent from another browser/session.
            </p>
          ) : isUnreadableEncrypted ? (
            <p className="text-xs italic opacity-75">
              Encrypted message (unable to read in this session).
            </p>
          ) : body ? (
            <div>
              <HighlightText text={body} query={chatSearchQuery} />
            </div>
          ) : (
            <p className="text-xs italic opacity-65">Empty message</p>
          )}

          {/* Footer: Lock + Time + Star + Delivered Check */}
          <div
            className={`mt-1 flex items-center gap-1.5 text-[10px] ${
              isFailed
                ? "justify-end text-[#F5A5A5]/80"
                : itsMe
                ? "justify-end text-white/75"
                : "justify-end text-[var(--text-muted)]"
            }`}
          >
            {message.isEncrypted && !isFailed && (
              <Lock className="w-2.5 h-2.5 opacity-75" title="End-to-end encrypted" />
            )}
            {isStarred && (
              <Star className="w-2.5 h-2.5 fill-[#F5A5A5] text-[#F5A5A5]" />
            )}
            <span>{formattedTime}</span>
            {itsMe && <CheckCheck className="w-3 h-3 opacity-85" />}
          </div>
        </div>

        {/* Hover Quick Actions (only for readable messages) */}
        {!isFailed && !isOtherDevice && !isUnreadableEncrypted && (
          <div
            className={`opacity-0 group-hover:opacity-100 focus-within:opacity-100 flex items-center gap-0.5 p-1 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-sm transition-opacity shrink-0 ${
              showReactBar ? "opacity-100" : ""
            }`}
          >
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowReactBar((v) => !v)}
                title="React"
                className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[#7E69E8] hover:bg-white/5 transition-colors"
              >
                <SmilePlus className="w-3.5 h-3.5" />
              </button>

              <AnimatePresence>
                {showReactBar && (
                  <motion.div
                    initial={{ opacity: 0, y: 6, scale: 0.9 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.9 }}
                    className={`absolute bottom-full mb-1.5 ${
                      itsMe ? "right-0" : "left-0"
                    } flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-panel z-30`}
                  >
                    {QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => {
                          toggleReaction(message._id, emoji);
                          setShowReactBar(false);
                        }}
                        className="text-sm hover:scale-125 transition-transform px-0.5"
                      >
                        {emoji}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <button
              type="button"
              onClick={() => setReplyingTo(message)}
              title="Reply"
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/5 transition-colors"
            >
              <Reply className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                toggleStarMessage(starPayload, selectedConversation);
                toast.success(isStarred ? "Removed star" : "Message starred");
              }}
              title={isStarred ? "Unstar" : "Star message"}
              className={`p-1.5 rounded-lg hover:bg-white/5 transition-colors ${
                isStarred
                  ? "text-[#F5A5A5]"
                  : "text-[var(--text-muted)] hover:text-[#F5A5A5]"
              }`}
            >
              <Star className={`w-3.5 h-3.5 ${isStarred ? "fill-[#F5A5A5]" : ""}`} />
            </button>
          </div>
        )}
      </div>

      {/* Reactions */}
      {msgReactions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 mt-1 px-1">
          {msgReactions.map((emoji) => (
            <motion.button
              key={emoji}
              initial={{ scale: 0.7, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              type="button"
              onClick={() => toggleReaction(message._id, emoji)}
              className="text-xs px-2 py-0.5 rounded-full bg-[var(--bg-card)] border border-[#7E69E8]/40 hover:border-[#7E69E8] transition-colors shadow-sm"
              title="Click to remove reaction"
            >
              {emoji}
            </motion.button>
          ))}
        </div>
      )}

      {/* Context Menu */}
      <AnimatePresence>
        {contextMenu && (
          <motion.div
            ref={menuRef}
            initial={{ opacity: 0, scale: 0.94 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.94 }}
            transition={{ duration: 0.12 }}
            style={{ top: contextMenu.y, left: contextMenu.x }}
            className="fixed w-48 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-panel p-1.5 z-50"
          >
            <div className="flex items-center justify-between px-2 py-1.5 mb-1 border-b border-[var(--border-subtle)]/70">
              {QUICK_EMOJIS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => {
                    toggleReaction(message._id, emoji);
                    setContextMenu(null);
                  }}
                  className="text-sm hover:scale-125 transition-transform"
                >
                  {emoji}
                </button>
              ))}
            </div>

            <button
              onClick={() => {
                setReplyingTo(message);
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              <Reply className="w-3.5 h-3.5 text-[#7E69E8]" />
              Reply
            </button>

            <button
              onClick={handleCopy}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              <Copy className="w-3.5 h-3.5 text-[#7E69E8]" />
              Copy message
            </button>

            <button
              onClick={() => {
                setForwardingMessage(message);
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              <Forward className="w-3.5 h-3.5 text-[#7E69E8]" />
              Forward
            </button>

            <button
              onClick={() => {
                toggleStarMessage(starPayload, selectedConversation);
                toast.success(isStarred ? "Removed star" : "Message starred");
                setContextMenu(null);
              }}
              className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  isStarred ? "fill-[#F5A5A5] text-[#F5A5A5]" : "text-[#F5A5A5]"
                }`}
              />
              {isStarred ? "Unstar message" : "Star message"}
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default Message;
