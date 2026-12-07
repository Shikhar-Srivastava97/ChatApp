import { useEffect, useCallback } from "react";
import axios from "axios";
import { useAuth } from "../context/AuthProvider";
import { useSocketContext } from "../context/SocketContext";
import useUIStore from "../zustand/useUIStore";

export function usePresence() {
  const [authUser] = useAuth();
  const { socket, presenceMap, setPresenceMap } = useSocketContext();
  const { presencePrivacy, setPresencePrivacy } = useUIStore();

  const refreshPresence = useCallback(async () => {
    if (!authUser) return;
    try {
      const [presenceRes, settingsRes] = await Promise.all([
        axios.get("/api/presence"),
        axios.get("/api/presence/settings"),
      ]);
      if (presenceRes.data?.presence) {
        setPresenceMap(presenceRes.data.presence);
      }
      if (settingsRes.data?.presencePrivacy) {
        setPresencePrivacy(settingsRes.data.presencePrivacy);
      }
    } catch {
      // fallback to socket events if request fails
    }
  }, [authUser, setPresenceMap, setPresencePrivacy]);

  useEffect(() => {
    refreshPresence();
  }, [refreshPresence]);

  useEffect(() => {
    if (!socket) return undefined;
    const onConnect = () => {
      socket.emit("requestPresenceSync");
      refreshPresence();
    };
    socket.on("connect", onConnect);
    return () => {
      socket.off("connect", onConnect);
    };
  }, [socket, refreshPresence]);

  const updatePresencePrivacy = useCallback(
    async (nextPrivacy) => {
      const res = await axios.patch("/api/presence/settings", {
        presencePrivacy: nextPrivacy,
      });
      if (res.data?.presencePrivacy) {
        setPresencePrivacy(res.data.presencePrivacy);
      }
      return res.data?.presencePrivacy;
    },
    [setPresencePrivacy]
  );

  return {
    presenceMap,
    presencePrivacy,
    updatePresencePrivacy,
    refreshPresence,
  };
}

export default usePresence;
