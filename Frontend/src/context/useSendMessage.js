import { useState, useEffect, useCallback } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import useConversation from "../zustand/useConversation.js";
import useUIStore from "../zustand/useUIStore.js";
import { useAuth } from "./AuthProvider.jsx";
import { useSocketContext } from "./SocketContext.jsx";
import { formatReplyPayload } from "../utils/chatHelpers.js";
import {
  encryptForRecipient,
  cacheSentPlaintext,
  IdentityKeyChangedError,
} from "../crypto/e2eeService.js";
import { getSignalStore } from "../crypto/signalStorage.js";

function createClientMessageId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `msg_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

const useSendMessage = () => {
  const [loading, setLoading] = useState(false);
  const { appendMessage, selectedConversation, setLastMessage } =
    useConversation();
  const [authUser] = useAuth();
  const { connected } = useSocketContext();

  const flushOutbox = useCallback(async () => {
    const localUserId = authUser?.user?._id;
    if (!localUserId) return;
    const store = getSignalStore(localUserId);
    const pending = await store.listOutbox();
    for (const item of pending) {
      try {
        const res = await axios.post(`/api/message/send/${item.receiverId}`, {
          isEncrypted: true,
          messageType: item.messageType,
          ciphertext: item.ciphertext,
          senderDeviceId: item.senderDeviceId,
          receiverDeviceId: item.receiverDeviceId,
          clientMessageId: item.clientMessageId,
        });
        await cacheSentPlaintext(localUserId, {
          messageId: res.data._id,
          clientMessageId: item.clientMessageId,
          plaintext: item.plaintext,
        });
        await store.removeOutbox(item.clientMessageId);

        const hydrated = {
          ...res.data,
          decryptedText: item.plaintext,
          encryptionStatus: "decrypted",
        };
        setLastMessage(item.receiverId, hydrated);
        if (useConversation.getState().selectedConversation?._id === item.receiverId) {
          appendMessage(hydrated);
        }
      } catch {
        break;
      }
    }
  }, [authUser, appendMessage, setLastMessage]);

  useEffect(() => {
    if (connected) {
      flushOutbox();
    }
  }, [connected, flushOutbox]);

  const sendMessages = async (rawMessage) => {
    const trimmed = rawMessage?.trim();
    const localUserId = authUser?.user?._id;
    if (!trimmed || !selectedConversation?._id || !localUserId) return false;

    const { replyingTo, setReplyingTo, setSecurityModalUser, bumpSecurityRevision } =
      useUIStore.getState();

    let payload = trimmed;
    if (replyingTo) {
      const replyAuthorName =
        replyingTo.senderId === localUserId
          ? authUser?.user?.fullname || "You"
          : selectedConversation.fullname;
      const quotedSource =
        replyingTo.decryptedText ?? replyingTo.message ?? "";
      payload = formatReplyPayload(replyAuthorName, quotedSource, trimmed);
    }

    setLoading(true);
    const clientMessageId = createClientMessageId();

    try {
      const encryptedEnvelope = await encryptForRecipient(
        localUserId,
        selectedConversation._id,
        payload
      );

      await cacheSentPlaintext(localUserId, {
        clientMessageId,
        plaintext: payload,
      });

      try {
        const res = await axios.post(
          `/api/message/send/${selectedConversation._id}`,
          {
            ...encryptedEnvelope,
            clientMessageId,
          }
        );

        await cacheSentPlaintext(localUserId, {
          messageId: res.data._id,
          clientMessageId,
          plaintext: payload,
        });

        const hydrated = {
          ...res.data,
          decryptedText: payload,
          encryptionStatus: "decrypted",
        };
        appendMessage(hydrated);
        setLastMessage(selectedConversation._id, hydrated);
        bumpSecurityRevision();
        if (replyingTo) setReplyingTo(null);
        return true;
      } catch (networkErr) {
        if (!networkErr.response) {
          // Offline retry queue with already-encrypted Signal payload
          const store = getSignalStore(localUserId);
          await store.enqueueOutbox({
            clientMessageId,
            receiverId: selectedConversation._id,
            ...encryptedEnvelope,
            plaintext: payload,
            createdAt: Date.now(),
          });
          toast("Offline — encrypted message queued for delivery.", {
            icon: "⏳",
          });
          if (replyingTo) setReplyingTo(null);
          return true;
        }
        throw networkErr;
      }
    } catch (error) {
      if (error instanceof IdentityKeyChangedError || error?.code === "IDENTITY_KEY_CHANGED") {
        bumpSecurityRevision();
        setSecurityModalUser(selectedConversation);
        toast.error(
          `${selectedConversation.fullname}'s security key changed. Please verify before sending.`
        );
        return false;
      }
      toast.error(
        error?.response?.data?.error ||
          error?.message ||
          "Failed to encrypt or send message."
      );
      return false;
    } finally {
      setLoading(false);
    }
  };

  const forwardMessageToUser = async (targetUser, rawMessage) => {
    const trimmed = rawMessage?.trim();
    const localUserId = authUser?.user?._id;
    if (!trimmed || !targetUser?._id || !localUserId) return false;

    const clientMessageId = createClientMessageId();
    try {
      const encryptedEnvelope = await encryptForRecipient(
        localUserId,
        targetUser._id,
        trimmed
      );
      const res = await axios.post(`/api/message/send/${targetUser._id}`, {
        ...encryptedEnvelope,
        clientMessageId,
      });
      await cacheSentPlaintext(localUserId, {
        messageId: res.data._id,
        clientMessageId,
        plaintext: trimmed,
      });
      const hydrated = {
        ...res.data,
        decryptedText: trimmed,
        encryptionStatus: "decrypted",
      };
      setLastMessage(targetUser._id, hydrated);
      if (selectedConversation?._id === targetUser._id) {
        appendMessage(hydrated);
      }
      return true;
    } catch (error) {
      if (error instanceof IdentityKeyChangedError || error?.code === "IDENTITY_KEY_CHANGED") {
        useUIStore.getState().setSecurityModalUser(targetUser);
        toast.error(`${targetUser.fullname}'s security key changed. Verify first.`);
        return false;
      }
      toast.error(
        error?.response?.data?.error ||
          error?.message ||
          "Failed to forward encrypted message."
      );
      return false;
    }
  };

  return { loading, sendMessages, forwardMessageToUser, flushOutbox };
};

export default useSendMessage;
