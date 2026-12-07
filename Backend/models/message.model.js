import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    senderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    receiverId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // Legacy non-encrypted field kept optional for existing records only;
    // E2EE messages store "[E2EE]" placeholder here and never plaintext.
    message: {
      type: String,
      default: "[E2EE]",
    },
    isEncrypted: {
      type: Boolean,
      default: false,
    },
    messageType: {
      type: Number,
      default: null, // 3 = PreKeyWhisperMessage, 1 = WhisperMessage
    },
    ciphertext: {
      type: String,
      default: null,
    },
    senderDeviceId: {
      type: Number,
      default: 1,
    },
    receiverDeviceId: {
      type: Number,
      default: 1,
    },
    clientMessageId: {
      type: String,
      default: null,
      index: true,
    },
  },
  { timestamps: true }
);

const Message = mongoose.model("message", messageSchema);

export default Message;
