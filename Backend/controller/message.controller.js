import { getUserSocketIds, io } from "../SocketIO/server.js";
import Conversation from "../models/conversation.model.js";
import Message from "../models/message.model.js";
import User from "../models/user.model.js";
import Contact from "../models/contact.model.js";
import mongoose from "mongoose";

export const sendMessage = async (req, res) => {
  try {
    const {
      message,
      isEncrypted = false,
      ciphertext = null,
      messageType = null,
      senderDeviceId = 1,
      receiverDeviceId = 1,
      clientMessageId = null,
    } = req.body;
    const { id: receiverId } = req.params;
    const senderId = req.user._id;

    if (!/^[a-f\d]{24}$/i.test(receiverId) || !mongoose.Types.ObjectId.isValid(receiverId)) {
      return res.status(400).json({ error: "A valid recipient ID is required" });
    }
    if (String(senderId) === receiverId) {
      return res.status(400).json({ error: "You cannot message yourself" });
    }

    if (isEncrypted) {
      if (!ciphertext || typeof ciphertext !== "string") {
        return res
          .status(400)
          .json({ error: "Encrypted message requires valid ciphertext" });
      }
      if (![1, 3].includes(Number(messageType))) {
        return res
          .status(400)
          .json({ error: "Invalid Signal Protocol messageType" });
      }
    } else if (!message || typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ error: "Message payload is required" });
    }

    let conversation = await Conversation.findOne({
      members: { $all: [senderId, receiverId] },
    });
    if (!conversation) {
      const [recipientExists, savedContact] = await Promise.all([
        User.exists({ _id: receiverId }),
        Contact.exists({ ownerId: senderId, contactUserId: receiverId }),
      ]);
      if (!recipientExists) {
        return res.status(404).json({ error: "Recipient not found" });
      }
      if (!savedContact) {
        return res.status(403).json({
          error: "Add this user as a contact before starting a conversation",
        });
      }
      conversation = await Conversation.create({
        members: [senderId, receiverId],
      });
    }

    // Idempotency check for offline retries
    if (clientMessageId) {
      const existing = await Message.findOne({
        senderId,
        receiverId,
        clientMessageId,
      });
      if (existing) {
        return res.status(200).json(existing);
      }
    }

    const newMessage = new Message({
      senderId,
      receiverId,
      // Never store plaintext when encrypted
      message: isEncrypted ? "[E2EE]" : message,
      isEncrypted: Boolean(isEncrypted),
      messageType: isEncrypted ? Number(messageType) : null,
      ciphertext: isEncrypted ? ciphertext : null,
      senderDeviceId: Number(senderDeviceId) || 1,
      receiverDeviceId: Number(receiverDeviceId) || 1,
      clientMessageId: clientMessageId || null,
    });

    conversation.messages.push(newMessage._id);

    await Promise.all([
      conversation.save(),
      newMessage.save(),
    ]);

    // Deliver to all active tabs/devices of receiver
    const receiverSocketIds = getUserSocketIds(receiverId);
    for (const sid of receiverSocketIds) {
      io.to(sid).emit("newMessage", newMessage);
    }

    // Also sync to sender's other active tabs/devices
    const senderSocketIds = getUserSocketIds(senderId);
    for (const sid of senderSocketIds) {
      io.to(sid).emit("newMessage", newMessage);
    }

    res.status(201).json(newMessage);
  } catch (error) {
    console.log("Error in sendMessage:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const getMessage = async (req, res) => {
  try {
    const { id: chatUser } = req.params;
    if (!/^[a-f\d]{24}$/i.test(chatUser) || !mongoose.Types.ObjectId.isValid(chatUser)) {
      return res.status(400).json({ error: "A valid user ID is required" });
    }
    const senderId = req.user._id;
    const conversation = await Conversation.findOne({
      members: { $all: [senderId, chatUser] },
    }).populate("messages");
    if (!conversation) {
      return res.status(200).json([]);
    }
    res.status(200).json(conversation.messages);
  } catch (error) {
    console.log("Error in getMessage:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};
