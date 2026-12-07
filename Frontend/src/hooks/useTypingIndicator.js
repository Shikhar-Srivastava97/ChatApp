import { useEffect, useRef, useCallback } from "react";
import { useSocketContext } from "../context/SocketContext";

const TYPING_INACTIVITY_MS = 1500;

export function useTypingIndicator(peerId) {
  const { socket } = useSocketContext();
  const isTypingRef = useRef(false);
  const timeoutRef = useRef(null);
  const activePeerRef = useRef(peerId);

  const emitStopTyping = useCallback(
    (targetPeerId) => {
      const id = targetPeerId || activePeerRef.current;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
        timeoutRef.current = null;
      }
      if (isTypingRef.current && socket && id) {
        socket.emit("stopTyping", { peerId: id });
      }
      isTypingRef.current = false;
    },
    [socket]
  );

  // Join conversation room on selection and clean up on switch/unmount
  useEffect(() => {
    activePeerRef.current = peerId;
    if (!socket || !peerId) return undefined;

    socket.emit("joinConversation", { peerId });

    return () => {
      emitStopTyping(peerId);
      socket.emit("leaveConversation", { peerId });
    };
  }, [socket, peerId, emitStopTyping]);

  // Emit typing only on idle -> typing transition, debounced stop after inactivity
  const handleTypingActivity = useCallback(() => {
    if (!socket || !activePeerRef.current) return;

    if (!isTypingRef.current) {
      isTypingRef.current = true;
      socket.emit("typing", { peerId: activePeerRef.current });
    }

    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    timeoutRef.current = setTimeout(() => {
      emitStopTyping(activePeerRef.current);
    }, TYPING_INACTIVITY_MS);
  }, [socket, emitStopTyping]);

  return {
    handleTypingActivity,
    stopTypingNow: () => emitStopTyping(activePeerRef.current),
  };
}

export default useTypingIndicator;
