import mongoose from "mongoose";

const oneTimePreKeySchema = new mongoose.Schema(
  {
    keyId: { type: Number, required: true },
    publicKey: { type: String, required: true },
  },
  { _id: false }
);

const e2eeKeySchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    deviceId: {
      type: Number,
      required: true,
      default: 1,
    },
    registrationId: {
      type: Number,
      required: true,
    },
    identityKey: {
      type: String,
      required: true,
    },
    signedPreKey: {
      keyId: { type: Number, required: true },
      publicKey: { type: String, required: true },
      signature: { type: String, required: true },
      createdAt: { type: Date, default: Date.now },
    },
    oneTimePreKeys: {
      type: [oneTimePreKeySchema],
      default: [],
    },
  },
  { timestamps: true }
);

e2eeKeySchema.index({ userId: 1, deviceId: 1 }, { unique: true });

const E2EEKey = mongoose.model("E2EEKey", e2eeKeySchema);
export default E2EEKey;
