import { Search as SearchIcon, X } from "lucide-react";
import useUIStore from "../../zustand/useUIStore";

function Search({ unreadCount = 0 }) {
  const {
    searchQuery,
    setSearchQuery,
    chatFilter,
    setChatFilter,
    activeNav,
    setActiveNav,
  } = useUIStore();

  const filters = [
    { id: "all", label: "All" },
    {
      id: "unread",
      label: "Unread",
      count: unreadCount > 0 ? unreadCount : null,
    },
    { id: "groups", label: "Groups" },
  ];

  return (
    <div className="px-4 pt-3 pb-2 space-y-3 border-b border-[var(--border-subtle)]/70">
      <div className="relative flex items-center">
        <SearchIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 pointer-events-none" />
        <input
          type="text"
          id="chat-search-input"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search conversations..."
          className="w-full pl-10 pr-9 py-2.5 text-sm rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] outline-none focus:border-[#7E69E8] focus:ring-2 focus:ring-[#7E69E8]/20 transition-all"
        />
        {searchQuery && (
          <button
            type="button"
            onClick={() => setSearchQuery("")}
            aria-label="Clear search"
            className="absolute right-2.5 p-1 rounded-md text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/5 transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Filter Pills */}
      {(activeNav === "all" || activeNav === "unread" || activeNav === "groups") && (
        <div className="flex items-center gap-1.5">
          {filters.map((filter) => {
            const isActive =
              (filter.id === "groups" && activeNav === "groups") ||
              (activeNav !== "groups" &&
                ((filter.id === "unread" &&
                  (activeNav === "unread" || chatFilter === "unread")) ||
                  (filter.id === "all" &&
                    activeNav === "all" &&
                    chatFilter === "all")));

            return (
              <button
                key={filter.id}
                type="button"
                onClick={() => {
                  if (filter.id === "groups") {
                    setActiveNav("groups");
                  } else if (filter.id === "unread") {
                    setActiveNav("all");
                    setChatFilter("unread");
                  } else {
                    setActiveNav("all");
                    setChatFilter("all");
                  }
                }}
                className={`px-3 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1.5 ${
                  isActive
                    ? "bg-[#7E69E8] text-white shadow-sm"
                    : "bg-[var(--bg-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-[var(--border-subtle)]"
                }`}
              >
                <span>{filter.label}</span>
                {filter.count && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-[#F5A5A5]/15 text-[#F5A5A5]"
                    }`}
                  >
                    {filter.count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default Search;
