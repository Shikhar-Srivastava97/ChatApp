import { formatLastSeenLabel } from "../../utils/chatHelpers";

function LastSeen({ isOnline = false, lastSeen = null, hidden = false, isTyping = false }) {
  if (isTyping) {
    return (
      <span className="text-xs text-[#7E69E8] font-medium truncate">
        Typing...
      </span>
    );
  }

  if (hidden) {
    return (
      <span className="text-xs text-[var(--text-muted)] truncate">
        Offline
      </span>
    );
  }

  if (isOnline) {
    return (
      <span className="text-xs text-emerald-400 font-medium truncate">
        Online
      </span>
    );
  }

  return (
    <span className="text-xs text-[var(--text-muted)] truncate">
      {formatLastSeenLabel(lastSeen)}
    </span>
  );
}

export default LastSeen;
