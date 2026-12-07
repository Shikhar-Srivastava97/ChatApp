import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Lock,
  ShieldCheck,
  ShieldAlert,
  Copy,
  CheckCircle2,
  RefreshCw,
  KeyRound,
} from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import toast from "react-hot-toast";
import { useAuth } from "../../context/AuthProvider";
import useUIStore from "../../zustand/useUIStore";
import {
  getSessionAndSafetyInfo,
  setContactVerified,
  approveIdentityChange,
} from "../../crypto/e2eeService";

function SecurityModal() {
  const [authUser] = useAuth();
  const {
    securityModalUser,
    setSecurityModalUser,
    securityRevision,
    bumpSecurityRevision,
    bumpIdentityApprovedRevision,
  } = useUIStore();

  const [info, setInfo] = useState(null);
  const [loading, setLoading] = useState(false);

  const loadInfo = useCallback(async () => {
    if (!authUser?.user?._id || !securityModalUser?._id) return;
    setLoading(true);
    try {
      const data = await getSessionAndSafetyInfo(
        authUser.user._id,
        securityModalUser._id,
        undefined,
        { includeFingerprint: true }
      );
      setInfo(data);
    } catch {
      setInfo(null);
    } finally {
      setLoading(false);
    }
  }, [authUser, securityModalUser]);

  useEffect(() => {
    if (securityModalUser) {
      loadInfo();
    } else {
      setInfo(null);
    }
  }, [securityModalUser, securityRevision, loadInfo]);

  if (!securityModalUser) return null;

  const handleToggleVerified = async () => {
    if (!authUser?.user?._id || !info?.hasRemoteIdentity) return;
    const nextVal = !info.verified;
    await setContactVerified(authUser.user._id, securityModalUser._id, nextVal);
    bumpSecurityRevision();
    toast.success(
      nextVal
        ? `Marked ${securityModalUser.fullname} as verified`
        : "Verification cleared"
    );
  };

  const handleApproveKeyChange = async () => {
    if (!authUser?.user?._id) return;
    await approveIdentityChange(authUser.user._id, securityModalUser._id);
    bumpSecurityRevision();
    bumpIdentityApprovedRevision();
    toast.success("Updated security identity key accepted");
    setSecurityModalUser(null);
  };

  const handleCopySafety = () => {
    if (!info?.formattedSafetyNumber) return;
    navigator.clipboard.writeText(info.formattedSafetyNumber);
    toast.success("Safety number copied");
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={() => setSecurityModalUser(null)}
        className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 10 }}
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-3xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] shadow-panel overflow-hidden"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {info?.identityChanged ? (
                <ShieldAlert className="w-5 h-5 text-[#F5A5A5]" />
              ) : info?.verified && info?.hasSession ? (
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
              ) : (
                <Lock className="w-4 h-4 text-[#7E69E8]" />
              )}
              <div>
                <h3 className="font-display font-semibold text-sm text-[var(--text-primary)]">
                  End-to-End Encryption
                </h3>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Signal Protocol (X3DH + Double Ratchet)
                </p>
              </div>
            </div>
            <button
              onClick={() => setSecurityModalUser(null)}
              className="p-1.5 rounded-lg text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-5 space-y-4 max-h-[80vh] overflow-y-auto custom-scrollbar">
            {/* Identity Key Change Warning */}
            {info?.identityChanged && (
              <div className="rounded-2xl bg-[#F5A5A5]/10 border border-[#F5A5A5]/35 p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#F5A5A5]">
                  <ShieldAlert className="w-4 h-4 shrink-0" />
                  <span>Security Identity Key Changed</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                  {securityModalUser.fullname}&apos;s identity key changed (for
                  example, after signing in on a new browser or resetting keys).
                  Compare the safety number below before trusting the new key.
                </p>
                <button
                  type="button"
                  onClick={handleApproveKeyChange}
                  className="w-full py-2 px-3 rounded-xl bg-[#F5A5A5] text-[#09090D] text-xs font-semibold hover:opacity-90 transition-opacity flex items-center justify-center gap-1.5"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  Accept New Security Key
                </button>
              </div>
            )}

            {/* Session Status Summary */}
            <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Session with {securityModalUser.fullname}
                </span>
                <span
                  className={`text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                    info?.identityChanged
                      ? "bg-[#F5A5A5]/15 text-[#F5A5A5] border-[#F5A5A5]/30"
                      : info?.hasSession && info?.verified
                      ? "bg-emerald-500/15 text-emerald-400 border-emerald-500/30"
                      : info?.hasSession
                      ? "bg-[#7E69E8]/15 text-[#7E69E8] border-[#7E69E8]/30"
                      : "bg-zinc-800 text-zinc-400 border-zinc-700"
                  }`}
                >
                  {info?.identityChanged
                    ? "Key Changed"
                    : info?.hasSession && info?.verified
                    ? "Verified Session"
                    : info?.hasSession
                    ? "Active Session"
                    : info?.hasRemoteIdentity
                    ? "Ready to Establish"
                    : "Keys Pending"}
                </span>
              </div>
              <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
                Messages in this conversation are encrypted on your device using
                the Signal Double Ratchet protocol before transmission. The
                server stores only ciphertext and cannot read your messages.
              </p>
              {info && (
                <div className="pt-1 flex items-center gap-4 text-[11px] text-[var(--text-muted)]">
                  <span>Your device: #{info.localDeviceId}</span>
                  <span>Peer device: #{info.remoteDeviceId}</span>
                </div>
              )}
            </div>

            {/* Safety Number & QR Verification */}
            {loading && !info ? (
              <div className="py-8 text-center text-xs text-[var(--text-muted)]">
                Computing cryptographic fingerprint...
              </div>
            ) : info?.formattedSafetyNumber ? (
              <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-primary)] flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#7E69E8]" />
                    Safety Number Verification
                  </span>
                  <button
                    type="button"
                    onClick={handleCopySafety}
                    className="text-[11px] text-[#7E69E8] hover:underline flex items-center gap-1"
                  >
                    <Copy className="w-3 h-3" /> Copy
                  </button>
                </div>

                {/* QR Code */}
                <div className="flex justify-center">
                  <div className="p-3 rounded-2xl bg-white shadow-sm">
                    <QRCodeSVG
                      value={info.qrPayload || info.safetyNumber}
                      size={148}
                      level="M"
                      fgColor="#09090D"
                      bgColor="#FFFFFF"
                    />
                  </div>
                </div>

                {/* 60-Digit Signal Safety Number Grid */}
                <div className="grid grid-cols-4 gap-2 px-2 py-2.5 rounded-xl bg-[var(--bg-secondary)] border border-[var(--border-subtle)] font-mono text-xs text-center text-[var(--text-primary)] tracking-wider">
                  {info.formattedSafetyNumber.split(" ").map((chunk, i) => (
                    <span key={i}>{chunk}</span>
                  ))}
                </div>

                <p className="text-[11px] text-[var(--text-muted)] leading-relaxed text-center">
                  Compare these 60 digits or scan the QR code with{" "}
                  {securityModalUser.fullname} to confirm your connection is
                  verified.
                </p>

                {!info.identityChanged && (
                  <button
                    type="button"
                    onClick={handleToggleVerified}
                    className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                      info.verified
                        ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/35 hover:bg-emerald-500/20"
                        : "bg-[#7E69E8] hover:bg-[#6D56DE] text-white shadow-glow"
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    {info.verified ? "Verified (Click to Clear)" : "Mark as Verified"}
                  </button>
                )}
              </div>
            ) : (
              <div className="rounded-2xl bg-[var(--bg-card)] border border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                Safety number will become available once{" "}
                {securityModalUser.fullname} signs in and publishes their public
                identity key.
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}

export default SecurityModal;
