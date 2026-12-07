import mongoose from "mongoose";
import User from "../models/user.model.js";
import { getUserSocketIds } from "./presenceHandler.js";

// callId -> { callId, callerId, calleeId, callType, state, acceptedSocketId, callerSocketId }
const activeCalls = new Map();
// userId -> callId
const userCallMap = new Map();

function cleanupCall(callId) {
  const call = activeCalls.get(callId);
  if (!call) return null;
  if (userCallMap.get(call.callerId) === callId) {
    userCallMap.delete(call.callerId);
  }
  if (userCallMap.get(call.calleeId) === callId) {
    userCallMap.delete(call.calleeId);
  }
  activeCalls.delete(callId);
  return call;
}

function emitToUser(io, userId, event, payload, excludeSocketId = null) {
  const sids = getUserSocketIds(userId);
  for (const sid of sids) {
    if (excludeSocketId && sid === excludeSocketId) continue;
    io.to(sid).emit(event, payload);
  }
}

export const registerCallHandlers = (io, socket) => {
  const userId = String(socket.userId);

  socket.on("call:initiate", async ({ toUserId, callType = "audio", callId } = {}) => {
    try {
      if (!toUserId || !mongoose.Types.ObjectId.isValid(toUserId)) return;
      const targetId = String(toUserId);
      if (targetId === userId) return;

      const resolvedCallId =
        callId || `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const targetExists = await User.exists({ _id: targetId });
      if (!targetExists) {
        socket.emit("call:unavailable", {
          callId: resolvedCallId,
          toUserId: targetId,
          reason: "User not found",
        });
        return;
      }

      const targetSockets = getUserSocketIds(targetId);
      if (targetSockets.length === 0) {
        socket.emit("call:unavailable", {
          callId: resolvedCallId,
          toUserId: targetId,
          reason: "User is offline",
        });
        return;
      }

      if (userCallMap.has(targetId) || userCallMap.has(userId)) {
        socket.emit("call:busy", {
          callId: resolvedCallId,
          toUserId: targetId,
          reason: "User is already in another call",
        });
        return;
      }

      const normalizedType = callType === "video" ? "video" : "audio";
      const record = {
        callId: resolvedCallId,
        callerId: userId,
        calleeId: targetId,
        callType: normalizedType,
        state: "ringing",
        callerSocketId: socket.id,
        acceptedSocketId: null,
      };

      activeCalls.set(resolvedCallId, record);
      userCallMap.set(userId, resolvedCallId);
      userCallMap.set(targetId, resolvedCallId);

      emitToUser(io, targetId, "call:incoming", {
        callId: resolvedCallId,
        fromUserId: userId,
        fromName: socket.userFullname,
        callType: normalizedType,
      });
    } catch (err) {
      console.log("Error in call:initiate:", err.message);
    }
  });

  socket.on("call:accept", ({ callId, toUserId } = {}) => {
    const call = activeCalls.get(callId);
    if (!call || call.calleeId !== userId) return;
    if (toUserId && String(toUserId) !== call.callerId) return;

    call.state = "connected";
    call.acceptedSocketId = socket.id;

    // Notify caller on their initiating socket
    io.to(call.callerSocketId).emit("call:accept", {
      callId,
      fromUserId: userId,
    });

    // Stop ringing on callee's other tabs/devices
    emitToUser(io, userId, "call:handled-elsewhere", { callId }, socket.id);
  });

  socket.on("call:reject", ({ callId, toUserId, reason = "declined" } = {}) => {
    const call = activeCalls.get(callId);
    if (!call) return;
    if (call.calleeId !== userId && call.callerId !== userId) return;

    cleanupCall(callId);
    const peerId = call.callerId === userId ? call.calleeId : call.callerId;

    if (toUserId && String(toUserId) !== peerId) return;

    emitToUser(io, peerId, "call:reject", {
      callId,
      fromUserId: userId,
      reason,
    });
    emitToUser(io, userId, "call:handled-elsewhere", { callId }, socket.id);
  });

  socket.on("call:offer", ({ callId, toUserId, sdp } = {}) => {
    const call = activeCalls.get(callId);
    if (!call || !sdp) return;
    if (call.callerId !== userId && call.calleeId !== userId) return;
    const targetId = call.callerId === userId ? call.calleeId : call.callerId;
    if (toUserId && String(toUserId) !== targetId) return;

    if (call.acceptedSocketId && targetId === call.calleeId) {
      io.to(call.acceptedSocketId).emit("call:offer", {
        callId,
        fromUserId: userId,
        sdp,
      });
    } else {
      emitToUser(io, targetId, "call:offer", {
        callId,
        fromUserId: userId,
        sdp,
      });
    }
  });

  socket.on("call:answer", ({ callId, toUserId, sdp } = {}) => {
    const call = activeCalls.get(callId);
    if (!call || !sdp) return;
    if (call.callerId !== userId && call.calleeId !== userId) return;
    const targetId = call.callerId === userId ? call.calleeId : call.callerId;
    if (toUserId && String(toUserId) !== targetId) return;

    io.to(call.callerSocketId).emit("call:answer", {
      callId,
      fromUserId: userId,
      sdp,
    });
  });

  socket.on("call:ice-candidate", ({ callId, toUserId, candidate } = {}) => {
    const call = activeCalls.get(callId);
    if (!call || !candidate) return;
    if (call.callerId !== userId && call.calleeId !== userId) return;
    const targetId = call.callerId === userId ? call.calleeId : call.callerId;
    if (toUserId && String(toUserId) !== targetId) return;

    if (targetId === call.calleeId && call.acceptedSocketId) {
      io.to(call.acceptedSocketId).emit("call:ice-candidate", {
        callId,
        fromUserId: userId,
        candidate,
      });
    } else if (targetId === call.callerId) {
      io.to(call.callerSocketId).emit("call:ice-candidate", {
        callId,
        fromUserId: userId,
        candidate,
      });
    } else {
      emitToUser(io, targetId, "call:ice-candidate", {
        callId,
        fromUserId: userId,
        candidate,
      });
    }
  });

  socket.on("call:end", ({ callId } = {}) => {
    const activeId = callId || userCallMap.get(userId);
    if (!activeId) return;
    const call = activeCalls.get(activeId);
    if (!call) return;
    if (call.callerId !== userId && call.calleeId !== userId) return;

    cleanupCall(activeId);
    const peerId = call.callerId === userId ? call.calleeId : call.callerId;
    emitToUser(io, peerId, "call:end", {
      callId: activeId,
      fromUserId: userId,
      reason: "ended",
    });
    emitToUser(io, userId, "call:handled-elsewhere", { callId: activeId }, socket.id);
  });

  socket.on("disconnect", () => {
    const activeId = userCallMap.get(userId);
    if (!activeId) return;
    const call = activeCalls.get(activeId);
    if (!call) return;

    const isActiveCallerSocket = call.callerId === userId && call.callerSocketId === socket.id;
    const isActiveCalleeSocket =
      call.calleeId === userId &&
      (call.acceptedSocketId === socket.id || getUserSocketIds(userId).length <= 1);

    if (isActiveCallerSocket || isActiveCalleeSocket) {
      cleanupCall(activeId);
      const peerId = call.callerId === userId ? call.calleeId : call.callerId;
      emitToUser(io, peerId, "call:end", {
        callId: activeId,
        fromUserId: userId,
        reason: "disconnected",
      });
    }
  });
};
