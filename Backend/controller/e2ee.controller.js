import mongoose from "mongoose";
import E2EEKey from "../models/e2eeKey.model.js";
import { io } from "../SocketIO/server.js";

const containsPrivateKeyField = (obj) => {
  if (!obj || typeof obj !== "object") return false;
  const forbidden = ["privKey", "privateKey", "privateIdentityKey"];
  for (const key of Object.keys(obj)) {
    if (forbidden.includes(key)) return true;
    if (typeof obj[key] === "object" && containsPrivateKeyField(obj[key])) {
      return true;
    }
  }
  return false;
};

export const registerKeys = async (req, res) => {
  try {
    if (containsPrivateKeyField(req.body)) {
      return res.status(400).json({
        error: "Private keys must never be transmitted to the server",
      });
    }

    const {
      deviceId = 1,
      registrationId,
      identityKey,
      signedPreKey,
      oneTimePreKeys = [],
    } = req.body;

    if (
      !registrationId ||
      !identityKey ||
      !signedPreKey?.keyId ||
      !signedPreKey?.publicKey ||
      !signedPreKey?.signature
    ) {
      return res.status(400).json({
        error: "Missing required public Signal Protocol bundle fields",
      });
    }

    const sanitizedPreKeys = Array.isArray(oneTimePreKeys)
      ? oneTimePreKeys
          .filter((k) => k && typeof k.keyId === "number" && typeof k.publicKey === "string")
          .slice(0, 100)
      : [];

    const existing = await E2EEKey.findOne({
      userId: req.user._id,
      deviceId: Number(deviceId),
    });

    const identityChanged =
      existing && existing.identityKey !== identityKey;

    const doc = await E2EEKey.findOneAndUpdate(
      { userId: req.user._id, deviceId: Number(deviceId) },
      {
        $set: {
          registrationId: Number(registrationId),
          identityKey,
          signedPreKey: {
            keyId: Number(signedPreKey.keyId),
            publicKey: signedPreKey.publicKey,
            signature: signedPreKey.signature,
            createdAt: new Date(),
          },
          oneTimePreKeys: sanitizedPreKeys,
        },
      },
      { upsert: true, new: true }
    );

    if (identityChanged) {
      io.emit("e2eeIdentityChanged", {
        userId: String(req.user._id),
        deviceId: doc.deviceId,
        identityKey: doc.identityKey,
      });
    }

    res.status(200).json({
      message: "Public E2EE key bundle registered",
      deviceId: doc.deviceId,
      oneTimePreKeysCount: doc.oneTimePreKeys.length,
    });
  } catch (error) {
    console.log("Error in registerKeys:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const uploadOneTimePreKeys = async (req, res) => {
  try {
    if (containsPrivateKeyField(req.body)) {
      return res.status(400).json({
        error: "Private keys must never be transmitted to the server",
      });
    }

    const { deviceId = 1, oneTimePreKeys = [] } = req.body;
    if (!Array.isArray(oneTimePreKeys) || oneTimePreKeys.length === 0) {
      return res.status(400).json({ error: "oneTimePreKeys array required" });
    }

    const doc = await E2EEKey.findOne({
      userId: req.user._id,
      deviceId: Number(deviceId),
    });
    if (!doc) {
      return res.status(404).json({ error: "Device key record not found" });
    }

    const existingIds = new Set(doc.oneTimePreKeys.map((k) => k.keyId));
    const additions = oneTimePreKeys.filter(
      (k) =>
        k &&
        typeof k.keyId === "number" &&
        typeof k.publicKey === "string" &&
        !existingIds.has(k.keyId)
    );

    doc.oneTimePreKeys.push(...additions.slice(0, 100));
    await doc.save();

    res.status(200).json({
      oneTimePreKeysCount: doc.oneTimePreKeys.length,
    });
  } catch (error) {
    console.log("Error in uploadOneTimePreKeys:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const rotateSignedPreKey = async (req, res) => {
  try {
    if (containsPrivateKeyField(req.body)) {
      return res.status(400).json({
        error: "Private keys must never be transmitted to the server",
      });
    }

    const { deviceId = 1, signedPreKey } = req.body;
    if (
      !signedPreKey?.keyId ||
      !signedPreKey?.publicKey ||
      !signedPreKey?.signature
    ) {
      return res.status(400).json({ error: "Invalid signedPreKey payload" });
    }

    const doc = await E2EEKey.findOneAndUpdate(
      { userId: req.user._id, deviceId: Number(deviceId) },
      {
        $set: {
          signedPreKey: {
            keyId: Number(signedPreKey.keyId),
            publicKey: signedPreKey.publicKey,
            signature: signedPreKey.signature,
            createdAt: new Date(),
          },
        },
      },
      { new: true }
    );

    if (!doc) {
      return res.status(404).json({ error: "Device key record not found" });
    }

    res.status(200).json({
      message: "Signed prekey rotated",
      signedPreKey: doc.signedPreKey,
    });
  } catch (error) {
    console.log("Error in rotateSignedPreKey:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const getKeyBundle = async (req, res) => {
  try {
    const { userId } = req.params;
    const requestedDeviceId = req.query.deviceId
      ? Number(req.query.deviceId)
      : null;

    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ error: "Invalid userId" });
    }

    const query = requestedDeviceId
      ? { userId, deviceId: requestedDeviceId }
      : { userId };

    // Find active device bundle (most recently updated if deviceId unspecified)
    const doc = await E2EEKey.findOne(query).sort({ updatedAt: -1 });
    if (!doc) {
      return res.status(404).json({
        error: "Recipient has not registered E2EE keys yet",
      });
    }

    // Atomically consume ONE one-time prekey if available
    let consumedPreKey = null;
    if (doc.oneTimePreKeys.length > 0) {
      const candidate = doc.oneTimePreKeys[0];
      const updated = await E2EEKey.findOneAndUpdate(
        {
          _id: doc._id,
          "oneTimePreKeys.keyId": candidate.keyId,
        },
        {
          $pull: { oneTimePreKeys: { keyId: candidate.keyId } },
        },
        { new: false }
      );
      if (updated) {
        consumedPreKey = {
          keyId: candidate.keyId,
          publicKey: candidate.publicKey,
        };
      }
    }

    res.status(200).json({
      userId: String(doc.userId),
      deviceId: doc.deviceId,
      registrationId: doc.registrationId,
      identityKey: doc.identityKey,
      signedPreKey: {
        keyId: doc.signedPreKey.keyId,
        publicKey: doc.signedPreKey.publicKey,
        signature: doc.signedPreKey.signature,
      },
      preKey: consumedPreKey,
    });
  } catch (error) {
    console.log("Error in getKeyBundle:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const getUserDevices = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!mongoose.Types.ObjectId.isValid(userId)) {
      return res.status(400).json({ error: "Invalid userId" });
    }

    const devices = await E2EEKey.find({ userId }).select(
      "userId deviceId registrationId identityKey signedPreKey.keyId signedPreKey.createdAt updatedAt"
    );

    res.status(200).json({ devices });
  } catch (error) {
    console.log("Error in getUserDevices:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};

export const getOwnKeyCount = async (req, res) => {
  try {
    const deviceId = Number(req.query.deviceId || 1);
    const doc = await E2EEKey.findOne({
      userId: req.user._id,
      deviceId,
    }).select("deviceId identityKey oneTimePreKeys signedPreKey.createdAt signedPreKey.keyId");

    if (!doc) {
      return res.status(200).json({
        hasKeys: false,
        deviceId,
        oneTimePreKeysCount: 0,
      });
    }

    res.status(200).json({
      hasKeys: true,
      deviceId: doc.deviceId,
      identityKey: doc.identityKey,
      oneTimePreKeysCount: doc.oneTimePreKeys.length,
      signedPreKeyId: doc.signedPreKey?.keyId,
      signedPreKeyCreatedAt: doc.signedPreKey?.createdAt,
    });
  } catch (error) {
    console.log("Error in getOwnKeyCount:", error.message);
    res.status(500).json({ error: "Internal server error" });
  }
};
