import mongoose from "mongoose";
import Conversation from "../models/conversation.model.js";
import User from "../models/user.model.js";
import Contact from "../models/contact.model.js";

// Deterministic room name for 1-to-1 chats
export const getDirectRoomName = (userIdA, userIdB) => {
  const sorted = [String(userIdA), String(userIdB)].sort();
  return `conv:${sorted[0]}:${sorted[1]}`;
};

// Map<socketId, Map<roomName, NodeJS.Timeout>>
const socketTypingTimers = new Map();
const isObjectId = (value) =>
  typeof value === "string" &&
  /^[a-f\d]{24}$/i.test(value) &&
  mongoose.Types.ObjectId.isValid(value);

const clearSocketRoomTimer = (socketId, room) => {
  const roomMap = socketTypingTimers.get(socketId);
  if (!roomMap) return;
  const timer = roomMap.get(room);
  if (timer) {
    clearTimeout(timer);
    roomMap.delete(room);
  }
};

const resolveAuthorizedRoom = async (socketUserId, { peerId, conversationId }) => {
  if (conversationId) {
    if (!isObjectId(conversationId)) return null;
    const convo = await Conversation.findOne({
      _id: conversationId,
      members: socketUserId,
    }).select("_id");
    if (!convo) return null;
    return `room:${String(convo._id)}`;
  }

  if (peerId) {
    if (!isObjectId(peerId)) return null;
    if (String(peerId) === String(socketUserId)) return null;
    const [peerExists, conversationExists, isSavedContact] = await Promise.all([
      User.exists({ _id: peerId }),
      Conversation.exists({
        members: { $all: [socketUserId, peerId] },
      }),
      Contact.exists({ ownerId: socketUserId, contactUserId: peerId }),
    ]);
    if (!peerExists || (!conversationExists && !isSavedContact)) return null;
    // Room always binds authenticated socketUserId with validated peerId
    return getDirectRoomName(socketUserId, peerId);
  }

  return null;
};

export const registerTypingHandlers = (io, socket) => {
  const userId = String(socket.userId);
  socketTypingTimers.set(socket.id, new Map());

  socket.on("joinConversation", async (payload = {}) => {
    try {
      const room = await resolveAuthorizedRoom(userId, payload);
      if (!room) return;
      socket.join(room);
    } catch (err) {
      console.log("Error in joinConversation:", err.message);
    }
  });

  socket.on("leaveConversation", async (payload = {}) => {
    try {
      const room = await resolveAuthorizedRoom(userId, payload);
      if (!room) return;
      clearSocketRoomTimer(socket.id, room);
      socket.to(room).emit("stopTyping", {
        senderId: userId,
        room,
      });
      socket.leave(room);
    } catch (err) {
      console.log("Error in leaveConversation:", err.message);
    }
  });

  socket.on("typing", async (payload = {}) => {
    try {
      const room = await resolveAuthorizedRoom(userId, payload);
      if (!room) return;
      socket.join(room);

      const roomMap = socketTypingTimers.get(socket.id);
      if (roomMap) {
        const existing = roomMap.get(room);
        if (existing) clearTimeout(existing);

        // Server-side safety fallback so stale indicators expire even if client drops
        const timer = setTimeout(() => {
          roomMap.delete(room);
          socket.to(room).emit("stopTyping", {
            senderId: userId,
            room,
          });
        }, 4000);
        roomMap.set(room, timer);
      }

      socket.to(room).emit("typing", {
        senderId: userId,
        senderName: socket.userFullname,
        room,
      });
    } catch (err) {
      console.log("Error in typing event:", err.message);
    }
  });

  socket.on("stopTyping", async (payload = {}) => {
    try {
      const room = await resolveAuthorizedRoom(userId, payload);
      if (!room) return;
      clearSocketRoomTimer(socket.id, room);
      socket.to(room).emit("stopTyping", {
        senderId: userId,
        room,
      });
    } catch (err) {
      console.log("Error in stopTyping event:", err.message);
    }
  });

  socket.on("disconnect", () => {
    const roomMap = socketTypingTimers.get(socket.id);
    if (roomMap) {
      for (const [room, timer] of roomMap.entries()) {
        clearTimeout(timer);
        socket.to(room).emit("stopTyping", {
          senderId: userId,
          room,
        });
      }
      roomMap.clear();
      socketTypingTimers.delete(socket.id);
    }
  });
};
