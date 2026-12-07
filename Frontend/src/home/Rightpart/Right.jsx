import { useEffect } from "react";
import { motion } from "framer-motion";
import { Command, MessageSquare, Sparkles } from "lucide-react";
import Chatuser from "./Chatuser";
import Messages from "./Messages";
import Typesend from "./Typesend";
import Avatar from "../../components/ui/Avatar";
import useConversation from "../../zustand/useConversation.js";
import useUIStore from "../../zustand/useUIStore.js";
import { useAuth } from "../../context/AuthProvider.jsx";
import { useSocketContext } from "../../context/SocketContext.jsx";

function Right({ allUsers = [] }) {
  const { selectedConversation, setSelectedConversation } = useConversation();
  const { chatBackground } = useUIStore();

  useEffect(() => {
    return () => setSelectedConversation(null);
  }, [setSelectedConversation]);

  const bgClass = `chat-bg-${chatBackground || "glow"}`;

  return (
    <main
      className={`flex-1 flex flex-col h-full min-w-0 relative overflow-hidden ${bgClass}`}
    >
      {!selectedConversation ? (
        <NoChatSelected allUsers={allUsers} />
      ) : (
        <>
          <Chatuser />
          <Messages />
          <Typesend />
        </>
      )}
    </main>
  );
}

export default Right;

const NoChatSelected = ({ allUsers = [] }) => {
  const [authUser] = useAuth();
  const { onlineUsers, presenceMap } = useSocketContext();
  const { setSelectedConversation } = useConversation();
  const { setCommandPaletteOpen } = useUIStore();

  const quickContacts = allUsers.slice(0, 4);

  return (
    <div className="flex-1 flex items-center justify-center p-6 md:p-10">
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="max-w-md w-full text-center space-y-6"
      >
        {/* Minimal Geometric Hero Graphic */}
        <div className="relative w-20 h-20 mx-auto">
          <div className="absolute inset-0 rounded-3xl bg-[#7E69E8]/20 blur-xl" />
          <div className="relative w-20 h-20 rounded-3xl bg-[var(--bg-card)] border border-[var(--border-subtle)] flex items-center justify-center shadow-panel">
            <MessageSquare className="w-8 h-8 text-[#7E69E8]" />
            <span className="absolute -top-1.5 -right-1.5 w-6 h-6 rounded-full bg-[#F5A5A5]/20 border border-[#F5A5A5]/40 flex items-center justify-center">
              <Sparkles className="w-3 h-3 text-[#F5A5A5]" />
            </span>
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#7E69E8]">
            Welcome back
          </p>
          <h1 className="font-display text-2xl md:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
            {authUser?.user?.fullname || "Designer"}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
            Select a conversation from the list or press{" "}
            <button
              type="button"
              onClick={() => setCommandPaletteOpen(true)}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--bg-card)] border border-[var(--border-subtle)] text-xs font-medium text-[var(--text-primary)] hover:border-[#7E69E8] transition-colors"
            >
              <Command className="w-3 h-3 text-[#7E69E8]" /> Ctrl+K
            </button>{" "}
            to jump straight into any chat.
          </p>
        </div>

        {quickContacts.length > 0 && (
          <div className="pt-2 space-y-2.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
              Quick connect
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {quickContacts.map((user) => (
                <button
                  key={user._id}
                  type="button"
                  onClick={() => setSelectedConversation(user)}
                  className="flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-full bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[#7E69E8]/60 hover:bg-[#7E69E8]/10 transition-all group"
                >
                  <Avatar
                    name={user.fullname}
                    id={user._id}
                    isOnline={
                      presenceMap[user._id]
                        ? Boolean(
                            presenceMap[user._id].isOnline &&
                              !presenceMap[user._id].hidden
                          )
                        : onlineUsers.includes(user._id)
                    }
                    size="xs"
                  />
                  <span className="text-xs font-medium text-[var(--text-primary)] group-hover:text-[#7E69E8] transition-colors">
                    {user.fullname}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </motion.div>
    </div>
  );
};
