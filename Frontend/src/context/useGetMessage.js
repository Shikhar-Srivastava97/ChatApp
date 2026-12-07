import { useEffect, useState, useCallback } from "react";
import useConversation from "../zustand/useConversation.js";
import useUIStore from "../zustand/useUIStore.js";
import axios from "axios";
import { useAuth } from "./AuthProvider.jsx";
import { decryptIncomingMessage } from "../crypto/e2eeService.js";

const useGetMessage = () => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const { messages, setMessage, selectedConversation, setLastMessage } =
    useConversation();
  const [authUser] = useAuth();
  const identityApprovedRevision = useUIStore(
    (s) => s.identityApprovedRevision
  );

  const selectedId = selectedConversation?._id || null;
  const localUserId = authUser?.user?._id || null;

  const fetchMessages = useCallback(async () => {
    void identityApprovedRevision;
    if (!selectedId || !localUserId) {
      setMessage([]);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const res = await axios.get(`/api/message/get/${selectedId}`);
      const rawList = Array.isArray(res.data) ? res.data : [];

      // Decrypt sequentially to preserve Double Ratchet chain order
      const decryptedList = [];
      for (const msg of rawList) {
        const dec = await decryptIncomingMessage(localUserId, msg);
        decryptedList.push({
          ...msg,
          decryptedText: dec.text,
          encryptionStatus: dec.status,
          encryptionError: dec.error || null,
        });
      }

      // Only update if user is still viewing the same conversation
      if (useConversation.getState().selectedConversation?._id === selectedId) {
        setMessage(decryptedList);
        if (decryptedList.length > 0) {
          setLastMessage(selectedId, decryptedList[decryptedList.length - 1]);
        }
        useUIStore.getState().bumpSecurityRevision();
      }
    } catch (err) {
      console.log("Error in getting messages", err?.message);
      setError(err?.response?.data?.error || "Failed to load messages");
      setMessage([]);
    } finally {
      setLoading(false);
    }
  }, [selectedId, localUserId, identityApprovedRevision, setMessage, setLastMessage]);

  useEffect(() => {
    fetchMessages();
  }, [fetchMessages]);

  return { loading, error, messages, refetchMessages: fetchMessages };
};

export default useGetMessage;
