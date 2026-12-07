import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Send,
  Smile,
  Paperclip,
  Mic,
  X,
  Reply,
  Loader2,
  Lock,
} from "lucide-react";
import toast from "react-hot-toast";
import useSendMessage from "../../context/useSendMessage.js";
import useUIStore from "../../zustand/useUIStore.js";
import useConversation from "../../zustand/useConversation.js";
import { useAuth } from "../../context/AuthProvider.jsx";
import { parseReplyMessage } from "../../utils/chatHelpers.js";
import useTypingIndicator from "../../hooks/useTypingIndicator.js";

const EMOJIS = [
  "😀", "😂", "🥹", "😍", "🤩", "😎", "🥳", "🤔",
  "👍", "👏", "🙌", "🔥", "✨", "💜", "❤️", "🎉",
  "🚀", "💯", "🙏", "☕", "💡", "⚡", "👀", "✅",
];

function Typesend() {
  const [message, setMessage] = useState("");
  const [emojiOpen, setEmojiOpen] = useState(false);
  const { loading, sendMessages } = useSendMessage();
  const { replyingTo, setReplyingTo } = useUIStore();
  const { selectedConversation } = useConversation();
  const [authUser] = useAuth();

  const { handleTypingActivity, stopTypingNow } = useTypingIndicator(
    selectedConversation?._id
  );

  const textareaRef = useRef(null);
  const emojiRef = useRef(null);

  useEffect(() => {
    if (!emojiOpen) return undefined;
    const handleOutside = (e) => {
      if (emojiRef.current && !emojiRef.current.contains(e.target)) {
        setEmojiOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, [emojiOpen]);

  useEffect(() => {
    if (replyingTo) {
      textareaRef.current?.focus();
    }
  }, [replyingTo]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [message]);

  const handleChange = (e) => {
    const next = e.target.value;
    setMessage(next);
    if (next.trim().length > 0) {
      handleTypingActivity();
    } else {
      stopTypingNow();
    }
  };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (!message.trim() || loading) return;
    const textToSend = message;
    stopTypingNow();
    setMessage("");
    const ok = await sendMessages(textToSend);
    if (!ok) {
      setMessage(textToSend);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const insertEmoji = (emoji) => {
    setMessage((prev) => prev + emoji);
    handleTypingActivity();
    textareaRef.current?.focus();
  };

  const replyAuthorName = replyingTo
    ? replyingTo.senderId === authUser?.user?._id
      ? "You"
      : selectedConversation?.fullname
    : "";

  const replyPreviewBody = replyingTo
    ? parseReplyMessage(replyingTo.decryptedText ?? replyingTo.message ?? "").body
    : "";

  return (
    <div className="shrink-0 px-3 md:px-6 pb-3 md:pb-5 pt-2 bg-gradient-to-t from-[var(--bg-app)] via-[var(--bg-app)]/95 to-transparent">
      {/* Reply Preview Banner */}
      <AnimatePresence>
        {replyingTo && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.15 }}
            className="mb-2 flex items-center justify-between gap-3 px-4 py-2.5 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] border-l-4 border-l-[#7E69E8]"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Reply className="w-4 h-4 text-[#7E69E8] shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#7E69E8] truncate">
                  Replying to {replyAuthorName}
                </p>
                <p className="text-xs text-[var(--text-secondary)] truncate">
                  {replyPreviewBody}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setReplyingTo(null)}
              aria-label="Cancel reply"
              className="p-1 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Composer Card */}
      <form
        onSubmit={handleSubmit}
        className="relative flex items-end gap-2 p-2 rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] focus-within:border-[#7E69E8]/70 focus-within:ring-2 focus-within:ring-[#7E69E8]/15 shadow-panel transition-all"
      >
        {/* Emoji Picker Trigger */}
        <div ref={emojiRef} className="relative">
          <button
            type="button"
            onClick={() => setEmojiOpen((v) => !v)}
            title="Insert emoji"
            className={`p-2.5 rounded-xl transition-colors ${
              emojiOpen
                ? "bg-[#7E69E8]/15 text-[#7E69E8]"
                : "text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)]"
            }`}
          >
            <Smile className="w-[18px] h-[18px]" />
          </button>

          <AnimatePresence>
            {emojiOpen && (
              <motion.div
                initial={{ opacity: 0, y: 8, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 6, scale: 0.95 }}
                transition={{ duration: 0.14 }}
                className="absolute bottom-full left-0 mb-3 w-64 rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] shadow-panel p-3 z-40"
              >
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mb-2">
                  Quick Emoji
                </p>
                <div className="grid grid-cols-6 gap-1">
                  {EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => insertEmoji(emoji)}
                      className="h-9 rounded-lg hover:bg-[var(--surface-hover)] text-lg flex items-center justify-center transition-transform hover:scale-110 active:scale-95"
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Attachment */}
        <button
          type="button"
          onClick={() =>
            toast("Media & file uploads require a backend storage endpoint.", {
              icon: "📎",
            })
          }
          title="Attach file (requires backend media upload)"
          className="hidden sm:flex p-2.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
        >
          <Paperclip className="w-[18px] h-[18px]" />
        </button>

        {/* Textarea */}
        <textarea
          ref={textareaRef}
          rows={1}
          value={message}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          placeholder={`Encrypted message to ${selectedConversation?.fullname || ""}...`}
          className="flex-1 max-h-32 py-2.5 px-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none resize-none custom-scrollbar leading-relaxed"
        />

        {/* Subtle E2EE indicator inside composer */}
        <span
          title="Encrypted on device with Signal Protocol"
          className="hidden md:flex items-center gap-1 px-2 py-2 text-[10px] text-[var(--text-muted)] select-none"
        >
          <Lock className="w-3 h-3 text-[#7E69E8]" />
        </span>

        {/* Voice Note */}
        {!message.trim() && (
          <button
            type="button"
            onClick={() =>
              toast("Voice notes require audio upload support on the backend.", {
                icon: "🎙️",
              })
            }
            title="Voice note (requires audio backend)"
            className="p-2.5 rounded-xl text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
          >
            <Mic className="w-[18px] h-[18px]" />
          </button>
        )}

        {/* Animated Send Button */}
        <motion.button
          type="submit"
          whileHover={{ scale: message.trim() ? 1.04 : 1 }}
          whileTap={{ scale: message.trim() ? 0.94 : 1 }}
          disabled={!message.trim() || loading}
          aria-label="Send encrypted message"
          className={`p-2.5 rounded-xl flex items-center justify-center transition-all ${
            message.trim()
              ? "bg-[#7E69E8] hover:bg-[#6D56DE] text-white shadow-glow"
              : "bg-[var(--bg-card)] text-[var(--text-muted)] cursor-not-allowed"
          }`}
        >
          {loading ? (
            <Loader2 className="w-[18px] h-[18px] animate-spin" />
          ) : (
            <Send className="w-[18px] h-[18px]" />
          )}
        </motion.button>
      </form>
    </div>
  );
}

export default Typesend;
