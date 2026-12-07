import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useAuth } from "./AuthProvider";
import io from "socket.io-client";
import useUIStore from "../zustand/useUIStore";
import useConversation from "../zustand/useConversation";
import toast from "react-hot-toast";
import { getSignalStore } from "../crypto/signalStorage";
import { base64ToArrayBuffer } from "../crypto/encoding";

const socketContext = createContext();

// eslint-disable-next-line react-refresh/only-export-components
export const useSocketContext = () => {
  return useContext(socketContext);
};

export const SocketProvider = ({ children }) => {
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [presenceMap, setPresenceMap] = useState({});
  const [authUser] = useAuth();

  const applyPresenceUpdate = useCallback((payload) => {
    if (!payload?.userId) return;
    setPresenceMap((prev) => ({
      ...prev,
      [payload.userId]: payload,
    }));
    setOnlineUsers((prev) => {
      const set = new Set(prev);
      if (payload.isOnline && !payload.hidden) {
        set.add(payload.userId);
      } else {
        set.delete(payload.userId);
      }
      return Array.from(set);
    });
  }, []);

  useEffect(() => {
    if (!authUser?.user?._id) {
      setSocket((prev) => {
        if (prev) prev.close();
        return null;
      });
      setConnected(false);
      setOnlineUsers([]);
      setPresenceMap({});
      return undefined;
    }

    const socketUrl = import.meta.env.VITE_API_URL || "/";
    const nextSocket = io(socketUrl, {
      withCredentials: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
    setSocket(nextSocket);

    nextSocket.on("connect", () => {
      setConnected(true);
      nextSocket.emit("requestPresenceSync");
    });

    nextSocket.on("disconnect", () => {
      setConnected(false);
    });

    nextSocket.on("presenceSnapshot", (snapshot) => {
      if (!snapshot) return;
      setPresenceMap(snapshot);
      const online = Object.values(snapshot)
        .filter((p) => p.isOnline && !p.hidden)
        .map((p) => p.userId);
      setOnlineUsers(online);
    });

    nextSocket.on("getOnlineUsers", (users) => {
      if (Array.isArray(users)) {
        setOnlineUsers(users);
      }
    });

    nextSocket.on("presenceUpdate", applyPresenceUpdate);
    nextSocket.on("userOnline", applyPresenceUpdate);
    nextSocket.on("userOffline", applyPresenceUpdate);

    nextSocket.on("typing", ({ senderId }) => {
      if (senderId) useConversation.getState().setTypingUser(senderId, true);
    });

    nextSocket.on("stopTyping", ({ senderId }) => {
      if (senderId) useConversation.getState().setTypingUser(senderId, false);
    });

    nextSocket.on("e2eeIdentityChanged", async ({ userId, identityKey }) => {
      if (!userId || userId === authUser.user._id || !identityKey) return;
      try {
        const store = getSignalStore(authUser.user._id);
        await store.isTrustedIdentity(userId, base64ToArrayBuffer(identityKey));
        useUIStore.getState().bumpSecurityRevision();
        toast("A contact's security key changed. Review verification before messaging.", {
          icon: "🛡️",
          duration: 4500,
        });
      } catch {
        // ignore
      }
    });

    return () => {
      nextSocket.close();
      setSocket(null);
      setConnected(false);
    };
  }, [authUser, applyPresenceUpdate]);

  return (
    <socketContext.Provider
      value={{
        socket,
        connected,
        onlineUsers,
        presenceMap,
        setPresenceMap,
      }}
    >
      {children}
    </socketContext.Provider>
  );
};
