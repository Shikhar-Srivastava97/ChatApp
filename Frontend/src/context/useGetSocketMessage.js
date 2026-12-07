import { useEffect } from "react";
import { useSocketContext } from "./SocketContext";
import { useAuth } from "./AuthProvider";
import useConversation from "../zustand/useConversation.js";
import useUIStore from "../zustand/useUIStore.js";
import sound from "../assets/notification.mp3";
import toast from "react-hot-toast";
import { parseReplyMessage } from "../utils/chatHelpers.js";
import { decryptIncomingMessage } from "../crypto/e2eeService.js";

const useGetSocketMessage = (allUsers = []) => {
  const { socket } = useSocketContext();
  const [authUser] = useAuth();

  useEffect(() => {
    if (!socket || !authUser?.user?._id) return undefined;

    const localUserId = authUser.user._id;

    const handleNewMessage = async (newMessage) => {
      const dec = await decryptIncomingMessage(localUserId, newMessage);
      const hydratedMessage = {
        ...newMessage,
        decryptedText: dec.text,
        encryptionStatus: dec.status,
        encryptionError: dec.error || null,
      };

      const {
        selectedConversation,
        appendMessage,
        setLastMessage,
        incrementUnread,
      } = useConversation.getState();

      const peerId =
        String(newMessage.senderId) === String(localUserId)
          ? newMessage.receiverId
          : newMessage.senderId;

      setLastMessage(peerId, hydratedMessage);

      // Ignore toast/unread if synced from another tab of our own account
      if (String(newMessage.senderId) === String(localUserId)) {
        if (selectedConversation?._id === newMessage.receiverId) {
          appendMessage(hydratedMessage);
        }
        return;
      }

      const { soundEnabled, bumpSecurityRevision } = useUIStore.getState();
      bumpSecurityRevision();

      if (soundEnabled) {
        try {
          const notification = new Audio(sound);
          notification.play().catch(() => {});
        } catch {
          // ignore autoplay restriction
        }
      }

      if (selectedConversation?._id === newMessage.senderId) {
        appendMessage(hydratedMessage);
      } else {
        incrementUnread(newMessage.senderId);
        const sender = allUsers.find((u) => u._id === newMessage.senderId);
        const senderName = sender?.fullname || "New message";
        const previewSource =
          dec.text ||
          (dec.status === "identity_changed"
            ? "Security key changed — tap to verify"
            : "Encrypted message");
        const preview = parseReplyMessage(previewSource).body;
        const shortPreview =
          preview.length > 52 ? `${preview.slice(0, 52)}…` : preview;
        toast(`${senderName}: ${shortPreview}`, {
          icon: "🔒",
          duration: 3500,
        });
      }
    };

    socket.on("newMessage", handleNewMessage);
    return () => {
      socket.off("newMessage", handleNewMessage);
    };
  }, [socket, authUser, allUsers]);
};

export default useGetSocketMessage;
