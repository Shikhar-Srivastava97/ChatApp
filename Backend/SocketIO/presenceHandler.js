import User from "../models/user.model.js";
import Conversation from "../models/conversation.model.js";
import Contact from "../models/contact.model.js";

// Map<userIdString, Set<socketIdString>>
const userSockets = new Map();

export const isUserOnline = (userId) => {
  const sockets = userSockets.get(String(userId));
  return Boolean(sockets && sockets.size > 0);
};

export const getUserSocketIds = (userId) => {
  const sockets = userSockets.get(String(userId));
  return sockets ? Array.from(sockets) : [];
};

export const getReceiverSocketId = (receiverId) => {
  const ids = getUserSocketIds(receiverId);
  return ids.length > 0 ? ids[0] : undefined;
};

export const canViewerSeePresence = async (targetUser, viewerId, conversationPartnerSet = null) => {
  if (!targetUser || !viewerId) return false;
  const targetId = String(targetUser._id);
  const viewerStr = String(viewerId);
  if (targetId === viewerStr) return true;

  const privacy = targetUser.presencePrivacy || "everyone";
  if (privacy === "nobody") return false;
  if (privacy === "everyone") return true;

  // privacy === "contacts"
  const inContacts = await Contact.exists({
    ownerId: targetUser._id,
    contactUserId: viewerStr,
  });
  if (inContacts) return true;

  if (conversationPartnerSet) {
    return conversationPartnerSet.has(targetId);
  }

  const convo = await Conversation.exists({
    members: { $all: [targetUser._id, viewerId] },
  });
  return Boolean(convo);
};

export const buildPresenceSnapshotForViewer = async (viewerId) => {
  const [users, convos] = await Promise.all([
    User.find({ _id: { $ne: viewerId } }).select(
      "_id isOnline lastSeen presencePrivacy"
    ),
    Conversation.find({ members: viewerId }).select("members"),
  ]);

  const partnerSet = new Set();
  for (const c of convos) {
    for (const m of c.members) {
      if (String(m) !== String(viewerId)) {
        partnerSet.add(String(m));
      }
    }
  }

  const snapshot = {};
  const visibleOnlineIds = [];

  for (const u of users) {
    const id = String(u._id);
    const allowed = await canViewerSeePresence(u, viewerId, partnerSet);
    if (!allowed) {
      snapshot[id] = {
        userId: id,
        isOnline: false,
        lastSeen: null,
        hidden: true,
      };
    } else {
      const online = isUserOnline(id);
      if (online) visibleOnlineIds.push(id);
      snapshot[id] = {
        userId: id,
        isOnline: online,
        lastSeen: online ? null : u.lastSeen,
        hidden: false,
      };
    }
  }

  return { snapshot, visibleOnlineIds };
};

export const broadcastPresenceForUser = async (io, targetUserId, eventType = "presenceUpdate") => {
  const targetUser = await User.findById(targetUserId).select(
    "_id isOnline lastSeen presencePrivacy"
  );
  if (!targetUser) return;

  const targetIdStr = String(targetUser._id);
  const online = isUserOnline(targetIdStr);

  for (const [viewerId, socketIds] of userSockets.entries()) {
    if (viewerId === targetIdStr) continue;
    const allowed = await canViewerSeePresence(targetUser, viewerId);
    const payload = allowed
      ? {
          userId: targetIdStr,
          isOnline: online,
          lastSeen: online ? null : targetUser.lastSeen,
          hidden: false,
        }
      : {
          userId: targetIdStr,
          isOnline: false,
          lastSeen: null,
          hidden: true,
        };

    for (const sid of socketIds) {
      io.to(sid).emit("presenceUpdate", payload);
      if (eventType === "userOnline" && allowed) {
        io.to(sid).emit("userOnline", payload);
      } else if (eventType === "userOffline") {
        io.to(sid).emit("userOffline", payload);
      }
    }
  }
};

export const sendPresenceSnapshotToSocket = async (io, socket) => {
  try {
    const { snapshot, visibleOnlineIds } = await buildPresenceSnapshotForViewer(
      socket.userId
    );
    socket.emit("presenceSnapshot", snapshot);
    socket.emit("getOnlineUsers", visibleOnlineIds);
  } catch (err) {
    console.log("Error building presence snapshot:", err.message);
  }
};

export const registerPresenceHandlers = async (io, socket) => {
  const userId = String(socket.userId);
  let set = userSockets.get(userId);
  const isFirstConnection = !set || set.size === 0;

  if (!set) {
    set = new Set();
    userSockets.set(userId, set);
  }
  set.add(socket.id);

  if (isFirstConnection) {
    try {
      await User.findByIdAndUpdate(userId, { isOnline: true });
      await broadcastPresenceForUser(io, userId, "userOnline");
    } catch (err) {
      console.log("Error marking user online:", err.message);
    }
  }

  // Send initial authorized presence state to this socket
  await sendPresenceSnapshotToSocket(io, socket);

  socket.on("requestPresenceSync", async () => {
    await sendPresenceSnapshotToSocket(io, socket);
  });

  socket.on("disconnect", async () => {
    const currentSet = userSockets.get(userId);
    if (!currentSet) return;
    currentSet.delete(socket.id);

    if (currentSet.size === 0) {
      userSockets.delete(userId);
      const now = new Date();
      try {
        await User.findByIdAndUpdate(userId, {
          isOnline: false,
          lastSeen: now,
        });
        await broadcastPresenceForUser(io, userId, "userOffline");
      } catch (err) {
        console.log("Error marking user offline:", err.message);
      }
    }
  });
};
