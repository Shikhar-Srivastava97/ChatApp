function OnlineIndicator({ isOnline = false, size = "md", className = "" }) {
  const sizeClass =
    size === "xs"
      ? "w-2 h-2"
      : size === "sm"
      ? "w-2.5 h-2.5"
      : size === "lg"
      ? "w-3.5 h-3.5"
      : size === "xl"
      ? "w-4 h-4"
      : "w-3 h-3";

  return (
    <span
      className={`relative inline-flex rounded-full ring-2 ring-[var(--bg-secondary)] transition-colors ${sizeClass} ${
        isOnline ? "bg-emerald-400" : "bg-zinc-600"
      } ${className}`}
      title={isOnline ? "Online" : "Offline"}
    >
      {isOnline && (
        <span className="absolute inset-0 rounded-full bg-emerald-400 animate-ping opacity-60" />
      )}
    </span>
  );
}

export default OnlineIndicator;
