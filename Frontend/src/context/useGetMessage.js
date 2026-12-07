import { useEffect, useState } from "react";
import useConversation from "../zustand/useConversation.js";
import useUIStore from "../zustand/useUIStore.js";
import axios from "axios";
import { useAuth } from "./AuthProvider.jsx";
import { decryptIncomingMessage } from "../crypto/e2eeService.js";

const useGetMessage = () => {
  const [loading, setLoading] = useState(false);
  const { messages, setMessage, selectedConversation, setLastMessage } =
    useConversation();
  const [authUser] = useAuth();
  const securityRevision = useUIStore((s) => s.securityRevision);

  useEffect(() => {
    let cancelled = false;
    const getMessages = async () => {
      if (!selectedConversation || !selectedConversation._id || !authUser?.user?._id) {
        setMessage([]);
        return;
      }
      setLoading(true);
      try {
        const res = await axios.get(
          `/api/message/get/${selectedConversation._id}`
        );
        const rawList = Array.isArray(res.data) ? res.data : [];

        // Decrypt sequentially to preserve Double Ratchet chain order
        const decryptedList = [];
        for (const msg of rawList) {
          const dec = await decryptIncomingMessage(authUser.user._id, msg);
          decryptedList.push({
            ...msg,
            decryptedText: dec.text,
            encryptionStatus: dec.status,
            encryptionError: dec.error || null,
          });
        }

        if (!cancelled) {
          setMessage(decryptedList);
          if (decryptedList.length > 0) {
            setLastMessage(
              selectedConversation._id,
              decryptedList[decryptedList.length - 1]
            );
          }
          useUIStore.getState().bumpSecurityRevision();
        }
      } catch (error) {
        console.log("Error in getting messages", error?.message);
        if (!cancelled) setMessage([]);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    getMessages();
    return () => {
      cancelled = true;
    };
  }, [selectedConversation, authUser, securityRevision, setMessage, setLastMessage]);

  return { loading, messages };
};

export default useGetMessage;
