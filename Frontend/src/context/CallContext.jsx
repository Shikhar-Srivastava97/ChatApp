import {
  createContext,
  useContext,
  useState,
  useRef,
  useEffect,
  useCallback,
} from "react";
import axios from "axios";
import toast from "react-hot-toast";
import { useSocketContext } from "./SocketContext";

const CallContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useCall = () => useContext(CallContext);

const FALLBACK_ICE_SERVERS = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
];

export const CallProvider = ({ children, allUsers = [] }) => {
  const { socket } = useSocketContext();

  const [callState, setCallState] = useState("idle"); // idle | outgoing | incoming | connecting | connected
  const [callType, setCallType] = useState("audio"); // audio | video
  const [peerUser, setPeerUser] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [videoDevices, setVideoDevices] = useState([]);
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState("new");

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const activeCallIdRef = useRef(null);
  const peerUserIdRef = useRef(null);
  const pendingCandidatesRef = useRef([]);
  const currentCameraIndexRef = useRef(0);

  const cleanupCall = useCallback(() => {
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.oniceconnectionstatechange = null;
        pcRef.current.close();
      } catch {
        // ignore close errors
      }
      pcRef.current = null;
    }

    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }

    pendingCandidatesRef.current = [];
    activeCallIdRef.current = null;
    peerUserIdRef.current = null;

    setLocalStream(null);
    setRemoteStream(null);
    setCallState("idle");
    setPeerUser(null);
    setIsMuted(false);
    setIsCameraOff(false);
    setDurationSeconds(0);
    setConnectionStatus("new");
  }, []);

  // Live call duration timer
  useEffect(() => {
    if (callState !== "connected") return undefined;
    const timer = setInterval(() => {
      setDurationSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [callState]);

  const fetchIceServers = useCallback(async () => {
    try {
      const res = await axios.get("/api/calls/ice-servers");
      if (Array.isArray(res.data?.iceServers) && res.data.iceServers.length > 0) {
        return res.data.iceServers;
      }
    } catch {
      // fallback to STUN
    }
    return FALLBACK_ICE_SERVERS;
  }, []);

  const requestUserMedia = useCallback(async (type) => {
    if (!navigator.mediaDevices?.getUserMedia) {
      throw new Error("WebRTC media devices are not supported in this browser");
    }
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: true,
      video: type === "video" ? { facingMode: "user" } : false,
    });
    localStreamRef.current = stream;
    setLocalStream(stream);

    if (type === "video" && navigator.mediaDevices.enumerateDevices) {
      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        setVideoDevices(devices.filter((d) => d.kind === "videoinput"));
      } catch {
        setVideoDevices([]);
      }
    }
    return stream;
  }, []);

  const createPeerConnection = useCallback(
    async (targetUserId, callId, stream) => {
      const iceServers = await fetchIceServers();
      const pc = new RTCPeerConnection({ iceServers });
      pcRef.current = pc;

      const remote = new MediaStream();
      setRemoteStream(remote);

      stream.getTracks().forEach((track) => {
        pc.addTrack(track, stream);
      });

      pc.ontrack = (event) => {
        event.streams?.[0]?.getTracks().forEach((track) => {
          remote.addTrack(track);
        });
        if (!event.streams?.[0] && event.track) {
          remote.addTrack(event.track);
        }
      };

      pc.onicecandidate = (event) => {
        if (event.candidate && socket) {
          socket.emit("call:ice-candidate", {
            callId,
            toUserId: targetUserId,
            candidate: event.candidate.toJSON(),
          });
        }
      };

      pc.oniceconnectionstatechange = () => {
        const state = pc.iceConnectionState;
        setConnectionStatus(state);
        if (state === "connected" || state === "completed") {
          setCallState("connected");
        } else if (state === "disconnected") {
          if (typeof pc.restartIce === "function") {
            pc.restartIce();
          }
        } else if (state === "failed") {
          toast.error("Call connection failed. Check network or TURN config.");
          if (socket && activeCallIdRef.current) {
            socket.emit("call:end", { callId: activeCallIdRef.current });
          }
          cleanupCall();
        }
      };

      return pc;
    },
    [fetchIceServers, socket, cleanupCall]
  );

  const flushPendingCandidates = useCallback(async (pc) => {
    const queued = [...pendingCandidatesRef.current];
    pendingCandidatesRef.current = [];
    for (const candidate of queued) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(candidate));
      } catch {
        // ignore stale ICE candidate
      }
    }
  }, []);

  const startCall = useCallback(
    async (targetUser, type = "audio") => {
      if (!socket) {
        toast.error("Socket connection is offline");
        return;
      }
      if (callState !== "idle") {
        toast("Already in an active call");
        return;
      }

      try {
        const stream = await requestUserMedia(type);
        const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        activeCallIdRef.current = callId;
        peerUserIdRef.current = targetUser._id;

        setPeerUser(targetUser);
        setCallType(type);
        setCallState("outgoing");
        setConnectionStatus("calling");

        socket.emit("call:initiate", {
          toUserId: targetUser._id,
          callType: type,
          callId,
        });

        // Pre-initialize PeerConnection so it's ready as soon as callee accepts
        await createPeerConnection(targetUser._id, callId, stream);
      } catch (err) {
        cleanupCall();
        if (err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError") {
          toast.error("Microphone/camera permission denied");
        } else if (err?.name === "NotFoundError") {
          toast.error("No microphone or camera device found");
        } else {
          toast.error(err?.message || "Unable to start call");
        }
      }
    },
    [socket, callState, requestUserMedia, createPeerConnection, cleanupCall]
  );

  const acceptCall = useCallback(async () => {
    if (!socket || callState !== "incoming" || !activeCallIdRef.current) return;
    const callId = activeCallIdRef.current;
    const callerId = peerUserIdRef.current;

    try {
      const stream = await requestUserMedia(callType);
      setCallState("connecting");
      setConnectionStatus("connecting");
      await createPeerConnection(callerId, callId, stream);

      socket.emit("call:accept", {
        callId,
        toUserId: callerId,
      });
    } catch (err) {
      socket.emit("call:reject", {
        callId,
        toUserId: callerId,
        reason: "permission_denied",
      });
      cleanupCall();
      toast.error(
        err?.name === "NotAllowedError"
          ? "Microphone/camera permission denied"
          : "Unable to access media devices"
      );
    }
  }, [socket, callState, callType, requestUserMedia, createPeerConnection, cleanupCall]);

  const rejectCall = useCallback(() => {
    if (socket && activeCallIdRef.current && peerUserIdRef.current) {
      socket.emit("call:reject", {
        callId: activeCallIdRef.current,
        toUserId: peerUserIdRef.current,
        reason: "declined",
      });
    }
    cleanupCall();
  }, [socket, cleanupCall]);

  const endCall = useCallback(() => {
    if (socket && activeCallIdRef.current) {
      socket.emit("call:end", {
        callId: activeCallIdRef.current,
        toUserId: peerUserIdRef.current,
      });
    }
    cleanupCall();
  }, [socket, cleanupCall]);

  const toggleMute = useCallback(() => {
    if (!localStreamRef.current) return;
    const nextMuted = !isMuted;
    localStreamRef.current.getAudioTracks().forEach((t) => {
      t.enabled = !nextMuted;
    });
    setIsMuted(nextMuted);
  }, [isMuted]);

  const toggleCamera = useCallback(() => {
    if (!localStreamRef.current) return;
    const nextOff = !isCameraOff;
    localStreamRef.current.getVideoTracks().forEach((t) => {
      t.enabled = !nextOff;
    });
    setIsCameraOff(nextOff);
  }, [isCameraOff]);

  const switchCamera = useCallback(async () => {
    if (videoDevices.length < 2 || !localStreamRef.current) return;
    const nextIndex = (currentCameraIndexRef.current + 1) % videoDevices.length;
    const nextDevice = videoDevices[nextIndex];
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        video: { deviceId: { exact: nextDevice.deviceId } },
      });
      const newTrack = newStream.getVideoTracks()[0];
      const oldTrack = localStreamRef.current.getVideoTracks()[0];

      if (pcRef.current) {
        const sender = pcRef.current
          .getSenders()
          .find((s) => s.track && s.track.kind === "video");
        if (sender) {
          await sender.replaceTrack(newTrack);
        }
      }

      if (oldTrack) {
        localStreamRef.current.removeTrack(oldTrack);
        oldTrack.stop();
      }
      localStreamRef.current.addTrack(newTrack);
      setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      currentCameraIndexRef.current = nextIndex;
    } catch {
      toast.error("Could not switch camera");
    }
  }, [videoDevices]);

  // Socket.IO signaling listeners
  useEffect(() => {
    if (!socket) return undefined;

    const onIncoming = ({ callId, fromUserId, fromName, callType: type }) => {
      if (activeCallIdRef.current) {
        socket.emit("call:reject", { callId, toUserId: fromUserId, reason: "busy" });
        return;
      }
      const matched = allUsers.find((u) => u._id === fromUserId) || {
        _id: fromUserId,
        fullname: fromName || "Contact",
      };
      activeCallIdRef.current = callId;
      peerUserIdRef.current = fromUserId;
      setPeerUser(matched);
      setCallType(type === "video" ? "video" : "audio");
      setCallState("incoming");
      setConnectionStatus("ringing");
    };

    const onAccept = async ({ callId, fromUserId }) => {
      if (callId !== activeCallIdRef.current || !pcRef.current) return;
      try {
        setCallState("connecting");
        setConnectionStatus("connecting");
        const offer = await pcRef.current.createOffer();
        await pcRef.current.setLocalDescription(offer);
        socket.emit("call:offer", {
          callId,
          toUserId: fromUserId,
          sdp: pcRef.current.localDescription,
        });
      } catch {
        toast.error("Failed to create WebRTC offer");
        endCall();
      }
    };

    const onOffer = async ({ callId, fromUserId, sdp }) => {
      if (callId !== activeCallIdRef.current || !pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingCandidates(pcRef.current);
        const answer = await pcRef.current.createAnswer();
        await pcRef.current.setLocalDescription(answer);
        socket.emit("call:answer", {
          callId,
          toUserId: fromUserId,
          sdp: pcRef.current.localDescription,
        });
      } catch {
        toast.error("Failed to handle WebRTC offer");
        endCall();
      }
    };

    const onAnswer = async ({ callId, sdp }) => {
      if (callId !== activeCallIdRef.current || !pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(sdp));
        await flushPendingCandidates(pcRef.current);
      } catch {
        toast.error("Failed to complete call handshake");
        endCall();
      }
    };

    const onIceCandidate = async ({ callId, candidate }) => {
      if (callId !== activeCallIdRef.current || !candidate) return;
      if (pcRef.current?.remoteDescription) {
        try {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
        } catch {
          // ignore
        }
      } else {
        pendingCandidatesRef.current.push(candidate);
      }
    };

    const onReject = ({ callId, reason }) => {
      if (callId !== activeCallIdRef.current) return;
      toast(reason === "busy" ? "User is busy" : "Call declined", { icon: "📵" });
      cleanupCall();
    };

    const onBusy = ({ callId }) => {
      if (callId !== activeCallIdRef.current) return;
      toast("Contact is currently on another call", { icon: "📵" });
      cleanupCall();
    };

    const onUnavailable = ({ callId, reason }) => {
      if (callId !== activeCallIdRef.current) return;
      toast(reason || "Contact is offline", { icon: "📵" });
      cleanupCall();
    };

    const onEnd = ({ callId, reason }) => {
      if (callId !== activeCallIdRef.current) return;
      toast(reason === "disconnected" ? "Call disconnected" : "Call ended", {
        icon: "📞",
      });
      cleanupCall();
    };

    const onHandledElsewhere = ({ callId }) => {
      if (callId === activeCallIdRef.current) {
        cleanupCall();
      }
    };

    socket.on("call:incoming", onIncoming);
    socket.on("call:accept", onAccept);
    socket.on("call:offer", onOffer);
    socket.on("call:answer", onAnswer);
    socket.on("call:ice-candidate", onIceCandidate);
    socket.on("call:reject", onReject);
    socket.on("call:busy", onBusy);
    socket.on("call:unavailable", onUnavailable);
    socket.on("call:end", onEnd);
    socket.on("call:handled-elsewhere", onHandledElsewhere);

    return () => {
      socket.off("call:incoming", onIncoming);
      socket.off("call:accept", onAccept);
      socket.off("call:offer", onOffer);
      socket.off("call:answer", onAnswer);
      socket.off("call:ice-candidate", onIceCandidate);
      socket.off("call:reject", onReject);
      socket.off("call:busy", onBusy);
      socket.off("call:unavailable", onUnavailable);
      socket.off("call:end", onEnd);
      socket.off("call:handled-elsewhere", onHandledElsewhere);
    };
  }, [socket, allUsers, cleanupCall, flushPendingCandidates, endCall]);

  useEffect(() => {
    return () => cleanupCall();
  }, [cleanupCall]);

  return (
    <CallContext.Provider
      value={{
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
        startCall,
        acceptCall,
        rejectCall,
        endCall,
        toggleMute,
        toggleCamera,
        switchCamera,
      }}
    >
      {children}
    </CallContext.Provider>
  );
};
