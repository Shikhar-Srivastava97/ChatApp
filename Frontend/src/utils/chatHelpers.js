export function getInitials(name = "") {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const AVATAR_GRADIENTS = [
  "from-[#7E69E8] to-[#4E3CC8]",
  "from-[#6366F1] to-[#4338CA]",
  "from-[#8B5CF6] to-[#6D28D9]",
  "from-[#EC4899]/80 to-[#7E69E8]",
  "from-[#3B82F6] to-[#4F46E5]",
  "from-[#14B8A6]/85 to-[#0F766E]",
  "from-[#F5A5A5]/90 to-[#BE5A78]",
];

export function getAvatarGradient(seed = "") {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = seed.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % AVATAR_GRADIENTS.length;
  return AVATAR_GRADIENTS[index];
}

export function formatMessageTime(dateInput) {
  if (!dateInput) return "";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelativeTime(dateInput) {
  if (!dateInput) return "";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isSameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isSameDay) {
    return formatMessageTime(date);
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isYesterday) return "Yesterday";

  return date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
}

export function getDateLabel(dateInput) {
  if (!dateInput) return "";
  const date = new Date(dateInput);
  if (Number.isNaN(date.getTime())) return "";

  const now = new Date();
  const isSameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isSameDay) return "Today";

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isYesterday) return "Yesterday";

  return date.toLocaleDateString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
  });
}

const REPLY_PREFIX_REGEX = /^↩\s+([^:\n]+):\s+"([\s\S]*?)"\n\n([\s\S]*)$/;

export function formatReplyPayload(senderName, quotedText, body) {
  const cleanSnippet = (quotedText || "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);
  const suffix = (quotedText || "").trim().length > 90 ? "…" : "";
  return `↩ ${senderName}: "${cleanSnippet}${suffix}"\n\n${body}`;
}

export function parseReplyMessage(rawText = "") {
  const safeText = typeof rawText === "string" ? rawText : "";
  const match = safeText.match(REPLY_PREFIX_REGEX);
  if (!match) {
    return { replyAuthor: null, replySnippet: null, body: safeText };
  }
  return {
    replyAuthor: match[1],
    replySnippet: match[2],
    body: match[3],
  };
}

export function formatLastSeenLabel(lastSeen) {
  if (!lastSeen) return "Offline";
  const date = new Date(lastSeen);
  if (Number.isNaN(date.getTime())) return "Offline";

  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  if (diffMs < 60 * 1000) return "Last seen just now";

  const timeStr = date.toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });

  const isSameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear();

  if (isSameDay) {
    return `Last seen today at ${timeStr}`;
  }

  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday =
    date.getDate() === yesterday.getDate() &&
    date.getMonth() === yesterday.getMonth() &&
    date.getFullYear() === yesterday.getFullYear();

  if (isYesterday) {
    return `Last seen yesterday at ${timeStr}`;
  }

  const dateStr = date.toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });
  return `Last seen ${dateStr} at ${timeStr}`;
}

export function extractSharedLinks(messages = []) {
  const urlRegex = /(https?:\/\/[^\s]+)/gi;
  const links = [];
  for (const msg of messages) {
    const matches = (msg.message || "").match(urlRegex);
    if (matches) {
      for (const url of matches) {
        links.push({
          url,
          messageId: msg._id,
          createdAt: msg.createdAt,
        });
      }
    }
  }
  return links.reverse();
}
