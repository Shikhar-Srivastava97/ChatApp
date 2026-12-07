import { motion, AnimatePresence } from "framer-motion";

function TypingIndicator({ typingUsersList = [], compact = false }) {
  if (!typingUsersList || typingUsersList.length === 0) return null;

  const names = typingUsersList.filter(Boolean);
  let label = "Typing";
  if (names.length === 1) {
    label = `${names[0]} is typing`;
  } else if (names.length === 2) {
    label = `${names[0]} and ${names[1]} are typing`;
  } else if (names.length > 2) {
    label = `${names[0]} and ${names.length - 1} others are typing`;
  }

  if (compact) {
    return (
      <span className="text-xs text-[#7E69E8] font-medium inline-flex items-center gap-1.5">
        <span>typing</span>
        <span className="inline-flex items-center gap-0.5">
          <span className="w-1 h-1 rounded-full bg-[#7E69E8] animate-bounce" />
          <span className="w-1 h-1 rounded-full bg-[#7E69E8] animate-bounce [animation-delay:0.15s]" />
          <span className="w-1 h-1 rounded-full bg-[#7E69E8] animate-bounce [animation-delay:0.3s]" />
        </span>
      </span>
    );
  }

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        transition={{ duration: 0.16 }}
        className="px-4 md:px-6 py-1.5 flex items-center gap-2.5"
      >
        <div className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-2xl rounded-bl-sm bg-[var(--bubble-incoming)] border border-[var(--bubble-incoming-border)] shadow-sm">
          <div className="flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#7E69E8] animate-bounce" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#7E69E8] animate-bounce [animation-delay:0.15s]" />
            <span className="w-1.5 h-1.5 rounded-full bg-[#7E69E8] animate-bounce [animation-delay:0.3s]" />
          </div>
          <span className="text-xs text-[var(--text-secondary)] font-medium">
            {label}...
          </span>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export default TypingIndicator;
