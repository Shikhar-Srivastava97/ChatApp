import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  SwitchCamera,
  ShieldCheck,
} from "lucide-react";
import Avatar from "../ui/Avatar";
import { useCall } from "../../context/CallContext";

function formatDuration(totalSeconds) {
  const mins = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const secs = (totalSeconds % 60).toString().padStart(2, "0");
  return `${mins}:${secs}`;
}

function CallModal() {
  const {
    callState,
    callType,
    peerUser,
    localStream,
    remoteStream,
    isMuted,
    isCameraOff,
    videoDevices,
    durationSeconds,
    connectionStatus,
    acceptCall,
    rejectCall,
    endCall,
    toggleMute,
    toggleCamera,
    switchCamera,
  } = useCall();

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);
  const remoteAudioRef = useRef(null);

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, callState]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
    }
  }, [remoteStream, callState]);

  if (callState === "idle") return null;

  const isVideo = callType === "video";

  // Incoming Call Notification Card
  if (callState === "incoming") {
    return (
      <AnimatePresence>
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 16 }}
            className="w-full max-w-sm rounded-3xl bg-[#121218] border border-[#292934] p-7 text-center shadow-panel space-y-6"
          >
            <div className="relative w-20 h-20 mx-auto">
              <span className="absolute inset-0 rounded-full bg-[#7E69E8]/30 animate-ping" />
              <Avatar
                name={peerUser?.fullname}
                id={peerUser?._id}
                isOnline={true}
                size="xl"
                showStatus={false}
              />
            </div>

            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-widest text-[#7E69E8]">
                Incoming {isVideo ? "Video" : "Voice"} Call
              </p>
              <h3 className="font-display font-bold text-xl text-white">
                {peerUser?.fullname || "Contact"}
              </h3>
              <p className="text-xs text-[#A1A1AA] flex items-center justify-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                WebRTC DTLS-SRTP Media
              </p>
            </div>

            <div className="flex items-center justify-center gap-6 pt-2">
              <button
                type="button"
                onClick={rejectCall}
                aria-label="Decline call"
                className="w-14 h-14 rounded-full bg-[#F5A5A5] text-[#09090D] hover:opacity-90 flex items-center justify-center shadow-lg transition-transform active:scale-95"
              >
                <PhoneOff className="w-6 h-6" />
              </button>
              <button
                type="button"
                onClick={acceptCall}
                aria-label="Accept call"
                className="w-14 h-14 rounded-full bg-emerald-500 text-white hover:bg-emerald-400 flex items-center justify-center shadow-lg transition-transform active:scale-95"
              >
                {isVideo ? (
                  <Video className="w-6 h-6" />
                ) : (
                  <Phone className="w-6 h-6" />
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      </AnimatePresence>
    );
  }

  const statusLabel =
    callState === "outgoing"
      ? "Ringing..."
      : callState === "connecting"
      ? `Connecting (${connectionStatus})...`
      : formatDuration(durationSeconds);

  // Active / Outgoing Call Overlay
  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-[#09090D]/95 backdrop-blur-md flex flex-col items-center justify-between p-4 md:p-6 z-50"
      >
        {/* Audio stream playback for voice & video calls */}
        <audio ref={remoteAudioRef} autoPlay className="hidden" />

        {/* Top Bar */}
        <div className="w-full max-w-4xl flex items-center justify-between px-4 py-3 rounded-2xl bg-[#121218]/90 border border-[#292934] z-10">
          <div className="flex items-center gap-3">
            <Avatar
              name={peerUser?.fullname}
              id={peerUser?._id}
              isOnline={true}
              size="sm"
              showStatus={false}
            />
            <div>
              <h3 className="font-display font-semibold text-sm text-white">
                {peerUser?.fullname}
              </h3>
              <p className="text-xs text-[#A1A1AA]">{statusLabel}</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium bg-[#7E69E8]/15 text-[#7E69E8] border border-[#7E69E8]/30">
            <ShieldCheck className="w-3.5 h-3.5" />
            DTLS-SRTP
          </span>
        </div>

        {/* Center Stage */}
        <div className="relative flex-1 w-full max-w-4xl my-4 rounded-3xl bg-[#121218] border border-[#292934] overflow-hidden flex items-center justify-center">
          {isVideo ? (
            <>
              <video
                ref={remoteVideoRef}
                autoPlay
                playsInline
                className="w-full h-full object-cover"
              />
              {callState !== "connected" && (
                <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#09090D]/60">
                  <Avatar
                    name={peerUser?.fullname}
                    id={peerUser?._id}
                    size="xl"
                    showStatus={false}
                  />
                  <p className="mt-3 text-sm text-[#A1A1AA]">{statusLabel}</p>
                </div>
              )}

              {/* Local PiP Camera Preview */}
              <div className="absolute bottom-4 right-4 w-32 sm:w-44 aspect-video rounded-2xl overflow-hidden bg-[#181820] border border-[#292934] shadow-panel">
                <video
                  ref={localVideoRef}
                  muted
                  autoPlay
                  playsInline
                  className={`w-full h-full object-cover ${
                    isCameraOff ? "hidden" : ""
                  }`}
                />
                {isCameraOff && (
                  <div className="w-full h-full flex items-center justify-center text-xs text-[#71717A]">
                    Camera off
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex flex-col items-center text-center space-y-4 p-6">
              <div className="relative">
                {callState === "connected" && (
                  <span className="absolute -inset-2 rounded-full bg-[#7E69E8]/20 animate-pulse" />
                )}
                <Avatar
                  name={peerUser?.fullname}
                  id={peerUser?._id}
                  size="xl"
                  showStatus={false}
                />
              </div>
              <div>
                <h2 className="font-display font-bold text-xl text-white">
                  {peerUser?.fullname}
                </h2>
                <p className="text-sm text-[#A1A1AA] mt-1">{statusLabel}</p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Call Controls */}
        <div className="flex items-center gap-3 px-5 py-3 rounded-2xl bg-[#121218] border border-[#292934] shadow-panel">
          <button
            type="button"
            onClick={toggleMute}
            title={isMuted ? "Unmute microphone" : "Mute microphone"}
            className={`p-3.5 rounded-xl transition-colors ${
              isMuted
                ? "bg-[#F5A5A5]/20 text-[#F5A5A5] border border-[#F5A5A5]/35"
                : "bg-[#181820] text-white hover:bg-[#20202b] border border-[#292934]"
            }`}
          >
            {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
          </button>

          {isVideo && (
            <button
              type="button"
              onClick={toggleCamera}
              title={isCameraOff ? "Turn camera on" : "Turn camera off"}
              className={`p-3.5 rounded-xl transition-colors ${
                isCameraOff
                  ? "bg-[#F5A5A5]/20 text-[#F5A5A5] border border-[#F5A5A5]/35"
                  : "bg-[#181820] text-white hover:bg-[#20202b] border border-[#292934]"
              }`}
            >
              {isCameraOff ? (
                <VideoOff className="w-5 h-5" />
              ) : (
                <Video className="w-5 h-5" />
              )}
            </button>
          )}

          {isVideo && videoDevices.length > 1 && (
            <button
              type="button"
              onClick={switchCamera}
              title="Switch camera"
              className="p-3.5 rounded-xl bg-[#181820] text-white hover:bg-[#20202b] border border-[#292934] transition-colors"
            >
              <SwitchCamera className="w-5 h-5" />
            </button>
          )}

          <button
            type="button"
            onClick={endCall}
            title="End call"
            className="px-6 py-3.5 rounded-xl bg-[#F5A5A5] text-[#09090D] hover:opacity-90 font-semibold text-sm flex items-center gap-2 transition-opacity"
          >
            <PhoneOff className="w-5 h-5" />
            <span className="hidden sm:inline">End Call</span>
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}

export default CallModal;
