function Loading({ variant = "messages" }) {
  if (variant === "users") {
    return (
      <div className="space-y-2 px-3 py-2">
        {[1, 2, 3, 4, 5, 6].map((item) => (
          <div
            key={item}
            className="flex items-center gap-3 rounded-xl px-3 py-3 bg-[var(--bg-card)]/40 animate-pulse"
          >
            <div className="w-11 h-11 rounded-full bg-[var(--bg-elevated)] shrink-0" />
            <div className="flex-1 space-y-2">
              <div className="h-3.5 w-28 rounded bg-[var(--bg-elevated)]" />
              <div className="h-2.5 w-40 rounded bg-[var(--bg-elevated)]/70" />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col justify-end gap-4 p-6">
      <div className="flex items-end gap-2.5 max-w-[65%] animate-pulse">
        <div className="w-7 h-7 rounded-full bg-[var(--bg-elevated)] shrink-0" />
        <div className="h-11 w-52 rounded-2xl rounded-bl-sm bg-[var(--bg-card)] border border-[var(--border-subtle)]" />
      </div>
      <div className="flex justify-end animate-pulse">
        <div className="h-10 w-44 rounded-2xl rounded-br-sm bg-[#7E69E8]/25" />
      </div>
      <div className="flex items-end gap-2.5 max-w-[65%] animate-pulse">
        <div className="w-7 h-7 rounded-full bg-[var(--bg-elevated)] shrink-0" />
        <div className="h-16 w-64 rounded-2xl rounded-bl-sm bg-[var(--bg-card)] border border-[var(--border-subtle)]" />
      </div>
      <div className="flex justify-end animate-pulse">
        <div className="h-10 w-56 rounded-2xl rounded-br-sm bg-[#7E69E8]/25" />
      </div>
    </div>
  );
}

export default Loading;
