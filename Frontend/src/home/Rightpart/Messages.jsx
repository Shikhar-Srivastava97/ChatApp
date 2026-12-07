import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Lock, ShieldAlert } from "lucide-react";
import Message from "./Message";
import TypingIndicator from "../../components/chat/TypingIndicator.jsx";
import useGetMessage from "../../context/useGetMessage.js";
import useSendMessage from "../../context/useSendMessage.js";
import useConversation from "../../zustand/useConversation.js";
import useUIStore from "../../zustand/useUIStore.js";
import { useAuth } from "../../context/AuthProvider.jsx";
import Loading from "../../components/Loading.jsx";
import { getDateLabel } from "../../utils/chatHelpers.js";
import { getSessionAndSafetyInfo } from "../../crypto/e2eeService.js";

const STARTERS = ["Hey there! 👋", "How's your day going?", "Got a moment to chat?"];

function Messages() {
  const [authUser] = useAuth();
  const { loading, error, messages, refetchMessages } = useGetMessage();
  const { sendMessages } = useSendMessage();
  const { selectedConversation, typingUsers } = useConversation();
  const { chatSearchQuery, setSecurityModalUser, securityRevision } =
    useUIStore();

  const [identityChanged, setIdentityChanged] = useState(false);
  const bottomRef = useRef(null);
  const isTyping = selectedConversation
    ? typingUsers[selectedConversation._id]
    : false;

  useEffect(() => {
    let cancelled = false;
    if (!authUser?.user?._id || !selectedConversation?._id) {
      setIdentityChanged(false);
      return undefined;
    }
    getSessionAndSafetyInfo(authUser.user._id, selectedConversation._id)
      .then((info) => {
        if (!cancelled) setIdentityChanged(Boolean(info.identityChanged));
      })
      .catch(() => {
        if (!cancelled) setIdentityChanged(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authUser, selectedConversation, securityRevision]);

  const visibleMessages = useMemo(() => {
    if (!chatSearchQuery.trim()) return messages;
    const q = chatSearchQuery.toLowerCase();
    return messages.filter((m) =>
      (m.decryptedText ?? m.message ?? "").toLowerCase().includes(q)
    );
  }, [messages, chatSearchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 80);
    return () => clearTimeout(timer);
  }, [messages.length, isTyping, selectedConversation?._id]);

  if (loading) {
    return <Loading variant="messages" />;
  }

  if (error) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-sm rounded-2xl bg-[#F5A5A5]/10 border border-[#F5A5A5]/35 p-5 space-y-3">
          <p className="text-sm font-semibold text-[#F5A5A5]">
            Failed to load messages
          </p>
          <p className="text-xs text-[var(--text-secondary)]">{error}</p>
          <button
            type="button"
            onClick={refetchMessages}
            className="px-4 py-2 rounded-xl bg-[#7E69E8] hover:bg-[#6D56DE] text-white text-xs font-medium transition-colors"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col overflow-y-auto custom-scrollbar">
      {/* Identity Key Change Security Alert Banner */}
      {identityChanged && (
        <div className="mx-4 md:mx-6 mt-3 px-4 py-3 rounded-2xl bg-[#F5A5A5]/10 border border-[#F5A5A5]/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <ShieldAlert className="w-4 h-4 text-[#F5A5A5] shrink-0" />
            <p className="text-xs text-[#F5A5A5] truncate">
              {selectedConversation?.fullname}&apos;s security identity key changed.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSecurityModalUser(selectedConversation)}
            className="px-3 py-1 rounded-lg bg-[#F5A5A5] text-[#09090D] text-[11px] font-semibold shrink-0 hover:opacity-90"
          >
            Verify Key
          </button>
        </div>
      )}

      {messages.length === 0 ? (
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="max-w-sm rounded-3xl bg-[var(--bg-card)]/80 backdrop-blur-md border border-[var(--border-subtle)] p-6 shadow-panel"
          >
            <button
              type="button"
              onClick={() => setSecurityModalUser(selectedConversation)}
              className="w-12 h-12 rounded-2xl bg-[#7E69E8]/15 border border-[#7E69E8]/30 flex items-center justify-center mx-auto mb-4 hover:border-[#7E69E8] transition-colors"
              title="View E2EE details"
            >
              <Lock className="w-5 h-5 text-[#7E69E8]" />
            </button>
            <h3 className="font-display font-semibold text-base text-[var(--text-primary)]">
              End-to-End Encrypted Chat
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">
              Messages with {selectedConversation?.fullname} are secured with
              the Signal Protocol. Only you and {selectedConversation?.fullname}{" "}
              can read them.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {STARTERS.map((text) => (
                <button
                  key={text}
                  type="button"
                  onClick={() => sendMessages(text)}
                  className="px-3 py-1.5 rounded-full text-xs font-medium bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[#7E69E8] hover:bg-[#7E69E8]/15 transition-all active:scale-95"
                >
                  {text}
                </button>
              ))}
            </div>
          </motion.div>
        </div>
      ) : visibleMessages.length === 0 && chatSearchQuery.trim() ? (
        <div className="flex-1 flex items-center justify-center p-6 text-center">
          <div className="space-y-1">
            <p className="text-sm font-medium text-[var(--text-primary)]">
              No messages match &ldquo;{chatSearchQuery}&rdquo;
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              Try a different keyword or clear the search filter.
            </p>
          </div>
        </div>
      ) : (
        <div className="py-4 space-y-1">
          <div className="flex justify-center pb-2">
            <button
              type="button"
              onClick={() => setSecurityModalUser(selectedConversation)}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] bg-[var(--bg-card)]/90 border border-[var(--border-subtle)] text-[var(--text-muted)] hover:text-[#7E69E8] hover:border-[#7E69E8]/40 transition-colors"
            >
              <Lock className="w-3 h-3 text-[#7E69E8]" />
              Messages are end-to-end encrypted via Signal Protocol
            </button>
          </div>

          {(() => {
            let lastDateLabel = null;
            return visibleMessages.map((message) => {
              const label = getDateLabel(message.createdAt);
              const showSeparator = label && label !== lastDateLabel;
              if (label) lastDateLabel = label;

              return (
                <React.Fragment key={message._id}>
                  {showSeparator && (
                    <div className="flex items-center justify-center py-3">
                      <span className="px-3 py-1 rounded-full text-[11px] font-medium bg-[var(--bg-card)]/90 border border-[var(--border-subtle)] text-[var(--text-muted)] shadow-sm">
                        {label}
                      </span>
                    </div>
                  )}
                  <Message message={message} />
                </React.Fragment>
              );
            });
          })()}
        </div>
      )}

      {/* Real-time Typing Indicator */}
      {isTyping && (
        <TypingIndicator typingUsersList={[selectedConversation?.fullname]} />
      )}

      <div ref={bottomRef} className="h-1" />
    </div>
  );
}

export default Messages;
