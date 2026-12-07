import { getAvatarGradient, getInitials } from "../../utils/chatHelpers";
import OnlineIndicator from "../presence/OnlineIndicator";

const SIZE_CLASSES = {
  xs: "w-7 h-7 text-[11px]",
  sm: "w-9 h-9 text-xs",
  md: "w-11 h-11 text-sm",
  lg: "w-14 h-14 text-base",
  xl: "w-20 h-20 text-xl",
};

function Avatar({
  name = "",
  id = "",
  isOnline = false,
  size = "md",
  showStatus = true,
  onClick,
  className = "",
}) {
  const initials = getInitials(name);
  const gradient = getAvatarGradient(id || name);
  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;

  return (
    <div
      onClick={onClick}
      className={`relative inline-flex shrink-0 select-none ${
        onClick ? "cursor-pointer group" : ""
      } ${className}`}
    >
      <div
        className={`${sizeClass} rounded-full bg-gradient-to-br ${gradient} flex items-center justify-center font-display font-semibold text-white tracking-tight ring-1 ring-white/15 shadow-sm transition-transform duration-200 ${
          onClick ? "group-hover:scale-105 group-hover:ring-[#7E69E8]/60" : ""
        }`}
      >
        {initials}
      </div>

      {showStatus && (
        <OnlineIndicator
          isOnline={isOnline}
          size={size}
          className="absolute -bottom-0.5 -right-0.5"
        />
      )}
    </div>
  );
}

export default Avatar;
