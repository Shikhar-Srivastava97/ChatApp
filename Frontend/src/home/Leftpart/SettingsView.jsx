import { useState, useEffect } from "react";
import {
  Palette,
  Volume2,
  VolumeX,
  Check,
  Keyboard,
  Layers,
  Shield,
  Eye,
  RefreshCw,
  KeyRound,
} from "lucide-react";
import axios from "axios";
import toast from "react-hot-toast";
import useUIStore from "../../zustand/useUIStore";
import usePresence from "../../hooks/usePresence";
import { useAuth } from "../../context/AuthProvider";
import { rotateSignedPreKey } from "../../crypto/e2eeService";

function SettingsView() {
  const [authUser] = useAuth();
  const {
    theme,
    setTheme,
    chatBackground,
    setChatBackground,
    soundEnabled,
    toggleSound,
    setCommandPaletteOpen,
    e2eeDeviceInfo,
  } = useUIStore();

  const { presencePrivacy, updatePresencePrivacy } = usePresence();
  const [updatingPrivacy, setUpdatingPrivacy] = useState(false);
  const [rotatingKey, setRotatingKey] = useState(false);
  const [keyStats, setKeyStats] = useState(null);

  useEffect(() => {
    if (!authUser?.user?._id) return;
    axios
      .get("/api/e2ee/keys/count?deviceId=1")
      .then((res) => setKeyStats(res.data))
      .catch(() => {});
  }, [authUser, rotatingKey]);

  const handlePrivacyChange = async (val) => {
    setUpdatingPrivacy(true);
    try {
      await updatePresencePrivacy(val);
      toast.success(`Presence visibility set to ${val}`);
    } catch {
      toast.error("Failed to update privacy setting");
    } finally {
      setUpdatingPrivacy(false);
    }
  };

  const handleRotateSignedPreKey = async () => {
    if (!authUser?.user?._id) return;
    setRotatingKey(true);
    try {
      await rotateSignedPreKey(authUser.user._id);
      toast.success("Signed prekey rotated cleanly");
    } catch {
      toast.error("Failed to rotate signed prekey");
    } finally {
      setRotatingKey(false);
    }
  };

  const themes = [
    {
      id: "dark",
      name: "Obsidian",
      desc: "Pure black & deep slate",
      swatch: "bg-[#09090D] border-[#292934]",
      dot: "bg-[#7E69E8]",
    },
    {
      id: "midnight",
      name: "Midnight Purple",
      desc: "Velvet indigo tint",
      swatch: "bg-[#100E1F] border-[#2D274D]",
      dot: "bg-[#7E69E8]",
    },
    {
      id: "light",
      name: "Daylight",
      desc: "Crisp neutral surface",
      swatch: "bg-[#F7F7FB] border-[#E2E2EC]",
      dot: "bg-[#7E69E8]",
    },
  ];

  const backgrounds = [
    { id: "glow", label: "Ambient Glow" },
    { id: "grid", label: "Subtle Grid" },
    { id: "dots", label: "Dot Matrix" },
    { id: "minimal", label: "Solid Clean" },
  ];

  const privacyOptions = [
    {
      id: "everyone",
      label: "Everyone",
      desc: "All users can view online & last seen",
    },
    {
      id: "contacts",
      label: "Contacts only",
      desc: "Only users you have messaged",
    },
    {
      id: "nobody",
      label: "Nobody",
      desc: "Hide online status and last seen",
    },
  ];

  const shortcuts = [
    { keys: "Ctrl + K", desc: "Open command palette" },
    { keys: "Ctrl + /", desc: "Focus search bar" },
    { keys: "Enter", desc: "Send encrypted message" },
    { keys: "Shift + Enter", desc: "Insert new line" },
    { keys: "Esc", desc: "Close modals / cancel reply" },
  ];

  return (
    <div className="p-4 space-y-5 overflow-y-auto custom-scrollbar h-full">
      {/* Privacy Settings: Online & Last Seen */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <Eye className="w-3.5 h-3.5 text-[#7E69E8]" />
          <span>Presence Privacy</span>
        </div>
        <div className="space-y-1.5">
          {privacyOptions.map((opt) => {
            const active = presencePrivacy === opt.id;
            return (
              <button
                key={opt.id}
                disabled={updatingPrivacy}
                onClick={() => handlePrivacyChange(opt.id)}
                className={`w-full flex items-center justify-between p-2.5 rounded-xl border transition-all text-left disabled:opacity-60 ${
                  active
                    ? "bg-[#7E69E8]/12 border-[#7E69E8]"
                    : "bg-[var(--bg-card)] border-[var(--border-subtle)] hover:border-[#7E69E8]/40"
                }`}
              >
                <div>
                  <p className="text-xs font-semibold text-[var(--text-primary)]">
                    {opt.label}
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    {opt.desc}
                  </p>
                </div>
                {active && (
                  <span className="w-5 h-5 rounded-full bg-[#7E69E8] text-white flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* End-to-End Encryption Device Status */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <Shield className="w-3.5 h-3.5 text-emerald-400" />
          <span>E2EE Security &amp; Keys</span>
        </div>
        <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-3.5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)] flex items-center gap-1.5">
              <KeyRound className="w-3.5 h-3.5 text-[#7E69E8]" />
              Signal Device #{e2eeDeviceInfo?.deviceId || 1}
            </span>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
              {e2eeDeviceInfo ? "Active" : "Initializing"}
            </span>
          </div>

          {e2eeDeviceInfo && (
            <div className="text-[11px] text-[var(--text-muted)] space-y-1">
              <p>Registration ID: {e2eeDeviceInfo.registrationId}</p>
              <p>
                One-time prekeys on server:{" "}
                <span className="text-[var(--text-primary)] font-medium">
                  {keyStats?.oneTimePreKeysCount ?? "—"}
                </span>
              </p>
              <p className="truncate font-mono text-[10px]">
                Identity: {e2eeDeviceInfo.identityPublicKey?.slice(0, 26)}…
              </p>
            </div>
          )}

          <button
            type="button"
            disabled={rotatingKey}
            onClick={handleRotateSignedPreKey}
            className="w-full py-2 px-3 rounded-lg bg-[var(--bg-secondary)] border border-[var(--border-subtle)] hover:border-[#7E69E8]/60 text-xs font-medium text-[var(--text-primary)] flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-[#7E69E8] ${
                rotatingKey ? "animate-spin" : ""
              }`}
            />
            {rotatingKey ? "Rotating Signed PreKey..." : "Rotate Signed PreKey"}
          </button>
        </div>
      </section>

      {/* Theme Switcher */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <Palette className="w-3.5 h-3.5 text-[#7E69E8]" />
          <span>Interface Theme</span>
        </div>
        <div className="space-y-2">
          {themes.map((t) => {
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                onClick={() => setTheme(t.id)}
                className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left ${
                  active
                    ? "bg-[#7E69E8]/12 border-[#7E69E8]"
                    : "bg-[var(--bg-card)] border-[var(--border-subtle)] hover:border-[#7E69E8]/40"
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-lg border flex items-center justify-center ${t.swatch}`}
                  >
                    <span className={`w-2.5 h-2.5 rounded-full ${t.dot}`} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold text-[var(--text-primary)]">
                      {t.name}
                    </p>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      {t.desc}
                    </p>
                  </div>
                </div>
                {active && (
                  <span className="w-5 h-5 rounded-full bg-[#7E69E8] text-white flex items-center justify-center">
                    <Check className="w-3 h-3" />
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Chat Background */}
      <section className="space-y-2.5">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
          <Layers className="w-3.5 h-3.5 text-[#7E69E8]" />
          <span>Chat Canvas</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {backgrounds.map((bg) => {
            const active = chatBackground === bg.id;
            return (
              <button
                key={bg.id}
                onClick={() => setChatBackground(bg.id)}
                className={`px-3 py-2.5 rounded-xl border text-xs font-medium text-left transition-all ${
                  active
                    ? "bg-[#7E69E8]/15 border-[#7E69E8] text-[var(--text-primary)]"
                    : "bg-[var(--bg-card)] border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                }`}
              >
                {bg.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Sound Preferences */}
      <section className="space-y-2">
        <button
          onClick={toggleSound}
          className="w-full flex items-center justify-between p-3 rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] hover:border-[#7E69E8]/40 transition-colors"
        >
          <div className="flex items-center gap-2.5">
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#7E69E8]" />
            ) : (
              <VolumeX className="w-4 h-4 text-[var(--text-muted)]" />
            )}
            <div className="text-left">
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Notification Sounds
              </p>
              <p className="text-[11px] text-[var(--text-muted)]">
                Play chime on incoming messages
              </p>
            </div>
          </div>
          <span
            className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
              soundEnabled ? "bg-[#7E69E8] justify-end" : "bg-zinc-700 justify-start"
            }`}
          >
            <span className="w-4 h-4 rounded-full bg-white shadow" />
          </span>
        </button>
      </section>

      {/* Keyboard Shortcuts */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            <Keyboard className="w-3.5 h-3.5 text-[#7E69E8]" />
            <span>Shortcuts</span>
          </div>
          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="text-[11px] text-[#7E69E8] hover:underline"
          >
            Open palette
          </button>
        </div>
        <div className="rounded-xl bg-[var(--bg-card)] border border-[var(--border-subtle)] divide-y divide-[var(--border-subtle)]/70">
          {shortcuts.map((s) => (
            <div
              key={s.keys}
              className="flex items-center justify-between px-3 py-2 text-xs"
            >
              <span className="text-[var(--text-secondary)]">{s.desc}</span>
              <kbd className="px-1.5 py-0.5 rounded bg-[var(--bg-secondary)] border border-[var(--border-subtle)] text-[10px] font-medium text-[var(--text-primary)]">
                {s.keys}
              </kbd>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default SettingsView;
