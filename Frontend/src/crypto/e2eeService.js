import axios from "axios";
import {
  KeyHelper,
  SignalProtocolAddress,
  SessionBuilder,
  SessionCipher,
  FingerprintGenerator,
} from "@privacyresearch/libsignal-protocol-typescript";
import {
  arrayBufferToBase64,
  base64ToArrayBuffer,
  base64ToBinaryString,
  binaryStringToBase64,
  utf8ToArrayBuffer,
  arrayBufferToUtf8,
} from "./encoding.js";
import { getSignalStore } from "./signalStorage.js";

const ONE_TIME_PREKEY_BATCH_SIZE = 20;
const LOW_PREKEY_THRESHOLD = 5;
const DEFAULT_DEVICE_ID = 1;

export class IdentityKeyChangedError extends Error {
  constructor(recipientId, message = "Recipient identity key has changed") {
    super(message);
    this.name = "IdentityKeyChangedError";
    this.code = "IDENTITY_KEY_CHANGED";
    this.recipientId = recipientId;
  }
}

async function generatePreKeyBatch(store, startId, count) {
  const publicBatch = [];
  for (let i = 0; i < count; i += 1) {
    const keyId = startId + i;
    const preKey = await KeyHelper.generatePreKey(keyId);
    await store.storePreKey(keyId, preKey.keyPair);
    publicBatch.push({
      keyId,
      publicKey: arrayBufferToBase64(preKey.keyPair.pubKey),
    });
  }
  await store.setMeta("nextPreKeyId", startId + count);
  return publicBatch;
}

export async function initializeE2EE(userId, apiClient = axios) {
  if (!userId) return null;
  const store = getSignalStore(userId);

  let deviceId = (await store.getMeta("deviceId")) || DEFAULT_DEVICE_ID;
  let registrationId = await store.getLocalRegistrationId();
  let identityKeyPair = await store.getIdentityKeyPair();
  let signedPreKeyId = (await store.getMeta("signedPreKeyId")) || 1;
  let nextPreKeyId = (await store.getMeta("nextPreKeyId")) || 1;

  let generatedFreshIdentity = false;
  let initialSignedPreKeyPublic = null;
  let initialPreKeysPublic = [];

  if (!identityKeyPair || !registrationId) {
    registrationId = KeyHelper.generateRegistrationId();
    identityKeyPair = await KeyHelper.generateIdentityKeyPair();
    signedPreKeyId = 1;
    const signedPreKey = await KeyHelper.generateSignedPreKey(
      identityKeyPair,
      signedPreKeyId
    );

    await store.setMeta("deviceId", deviceId);
    await store.setLocalRegistrationId(registrationId);
    await store.setIdentityKeyPair(identityKeyPair);
    await store.setMeta("signedPreKeyId", signedPreKeyId);
    await store.storeSignedPreKey(signedPreKeyId, signedPreKey.keyPair);

    initialSignedPreKeyPublic = {
      keyId: signedPreKeyId,
      publicKey: arrayBufferToBase64(signedPreKey.keyPair.pubKey),
      signature: arrayBufferToBase64(signedPreKey.signature),
    };
    await store.setMeta("signedPreKeyPublic", initialSignedPreKeyPublic);

    initialPreKeysPublic = await generatePreKeyBatch(
      store,
      nextPreKeyId,
      ONE_TIME_PREKEY_BATCH_SIZE
    );
    generatedFreshIdentity = true;
  } else {
    initialSignedPreKeyPublic = await store.getMeta("signedPreKeyPublic");
    if (!initialSignedPreKeyPublic) {
      const signedPreKey = await KeyHelper.generateSignedPreKey(
        identityKeyPair,
        signedPreKeyId
      );
      await store.storeSignedPreKey(signedPreKeyId, signedPreKey.keyPair);
      initialSignedPreKeyPublic = {
        keyId: signedPreKeyId,
        publicKey: arrayBufferToBase64(signedPreKey.keyPair.pubKey),
        signature: arrayBufferToBase64(signedPreKey.signature),
      };
      await store.setMeta("signedPreKeyPublic", initialSignedPreKeyPublic);
    }
  }

  // Ensure server holds our current browser's public bundle
  const localPubB64 = arrayBufferToBase64(identityKeyPair.pubKey);
  const countRes = await apiClient.get(`/api/e2ee/keys/count?deviceId=${deviceId}`);
  const serverInfo = countRes.data;
  const serverKeyMismatch =
    serverInfo.hasKeys &&
    serverInfo.identityKey &&
    serverInfo.identityKey !== localPubB64;

  if (!serverInfo.hasKeys || generatedFreshIdentity || serverKeyMismatch) {
    if (initialPreKeysPublic.length === 0) {
      const currNext = (await store.getMeta("nextPreKeyId")) || 1;
      initialPreKeysPublic = await generatePreKeyBatch(
        store,
        currNext,
        ONE_TIME_PREKEY_BATCH_SIZE
      );
    }

    await apiClient.post("/api/e2ee/keys/register", {
      deviceId,
      registrationId,
      identityKey: localPubB64,
      signedPreKey: initialSignedPreKeyPublic,
      oneTimePreKeys: initialPreKeysPublic,
    });
  } else if (serverInfo.oneTimePreKeysCount < LOW_PREKEY_THRESHOLD) {
    const currNext = (await store.getMeta("nextPreKeyId")) || 1;
    const batch = await generatePreKeyBatch(store, currNext, 15);
    await apiClient.post("/api/e2ee/keys/prekeys", {
      deviceId,
      oneTimePreKeys: batch,
    });
  }

  return {
    deviceId,
    registrationId,
    identityPublicKey: arrayBufferToBase64(identityKeyPair.pubKey),
  };
}

export async function rotateSignedPreKey(userId, apiClient = axios) {
  const store = getSignalStore(userId);
  const identityKeyPair = await store.getIdentityKeyPair();
  const deviceId = (await store.getMeta("deviceId")) || DEFAULT_DEVICE_ID;
  const currentId = (await store.getMeta("signedPreKeyId")) || 1;
  const nextId = currentId + 1;

  if (!identityKeyPair) {
    throw new Error("Identity key not initialized");
  }

  const signedPreKey = await KeyHelper.generateSignedPreKey(
    identityKeyPair,
    nextId
  );
  await store.storeSignedPreKey(nextId, signedPreKey.keyPair);
  await store.setMeta("signedPreKeyId", nextId);

  const publicSignedPreKey = {
    keyId: nextId,
    publicKey: arrayBufferToBase64(signedPreKey.keyPair.pubKey),
    signature: arrayBufferToBase64(signedPreKey.signature),
  };
  await store.setMeta("signedPreKeyPublic", publicSignedPreKey);

  await apiClient.put("/api/e2ee/keys/signed-prekey", {
    deviceId,
    signedPreKey: publicSignedPreKey,
  });

  return publicSignedPreKey;
}

export async function ensureSession(
  localUserId,
  recipientId,
  apiClient = axios,
  forceRebuild = false
) {
  const store = getSignalStore(localUserId);
  const recipientRes = await apiClient.get(`/api/e2ee/devices/${recipientId}`);
  const devices = recipientRes.data?.devices || [];
  const targetDeviceId = devices[0]?.deviceId || DEFAULT_DEVICE_ID;
  const remoteAddress = new SignalProtocolAddress(
    String(recipientId),
    targetDeviceId
  );

  const cipher = new SessionCipher(store, remoteAddress);
  const hasSession = await cipher.hasOpenSession();

  if (hasSession && !forceRebuild) {
    // Verify stored identity still matches server device identity key
    const latestRemoteIdentity = devices[0]?.identityKey;
    if (latestRemoteIdentity) {
      const trusted = await store.isTrustedIdentity(
        String(recipientId),
        base64ToArrayBuffer(latestRemoteIdentity)
      );
      if (!trusted) {
        throw new IdentityKeyChangedError(recipientId);
      }
    }
    return { address: remoteAddress, deviceId: targetDeviceId };
  }

  const bundleRes = await apiClient.get(
    `/api/e2ee/keys/bundle/${recipientId}?deviceId=${targetDeviceId}`
  );
  const bundle = bundleRes.data;

  const deviceObject = {
    registrationId: bundle.registrationId,
    identityKey: base64ToArrayBuffer(bundle.identityKey),
    signedPreKey: {
      keyId: bundle.signedPreKey.keyId,
      publicKey: base64ToArrayBuffer(bundle.signedPreKey.publicKey),
      signature: base64ToArrayBuffer(bundle.signedPreKey.signature),
    },
    preKey: bundle.preKey
      ? {
          keyId: bundle.preKey.keyId,
          publicKey: base64ToArrayBuffer(bundle.preKey.publicKey),
        }
      : undefined,
  };

  const sessionBuilder = new SessionBuilder(store, remoteAddress);
  try {
    await sessionBuilder.processPreKey(deviceObject);
  } catch (err) {
    if (err?.message?.toLowerCase().includes("identity key changed")) {
      throw new IdentityKeyChangedError(recipientId);
    }
    throw err;
  }

  return { address: remoteAddress, deviceId: bundle.deviceId || targetDeviceId };
}

export async function encryptForRecipient(
  localUserId,
  recipientId,
  plaintext,
  apiClient = axios
) {
  const store = getSignalStore(localUserId);
  const senderDeviceId = (await store.getMeta("deviceId")) || DEFAULT_DEVICE_ID;
  const { address, deviceId: receiverDeviceId } = await ensureSession(
    localUserId,
    recipientId,
    apiClient
  );

  const cipher = new SessionCipher(store, address);
  const buffer = utf8ToArrayBuffer(plaintext);
  let encrypted;
  try {
    encrypted = await cipher.encrypt(buffer);
  } catch (err) {
    if (err?.message?.toLowerCase().includes("identity key changed")) {
      throw new IdentityKeyChangedError(recipientId);
    }
    throw err;
  }

  return {
    isEncrypted: true,
    messageType: encrypted.type, // 3 = PreKeyWhisperMessage, 1 = WhisperMessage
    ciphertext: binaryStringToBase64(encrypted.body),
    senderDeviceId,
    receiverDeviceId,
  };
}

// Serialize decryption per sender+localUser to prevent concurrent Double Ratchet key races
const decryptQueues = new Map();

function enqueueDecrypt(key, task) {
  const prev = decryptQueues.get(key) || Promise.resolve();
  const next = prev.then(task, task);
  decryptQueues.set(key, next);
  next.finally(() => {
    if (decryptQueues.get(key) === next) {
      decryptQueues.delete(key);
    }
  });
  return next;
}

export async function decryptIncomingMessage(localUserId, messageDoc) {
  if (!messageDoc) {
    return { text: "", status: "empty" };
  }

  const queueKey = `${localUserId}:${messageDoc.senderId || "unknown"}`;
  return enqueueDecrypt(queueKey, async () => {
    const store = getSignalStore(localUserId);

    // Check cache first (handles both own sent history and previously decrypted messages)
    const cacheKeys = [messageDoc._id, messageDoc.clientMessageId].filter(Boolean);
    for (const ck of cacheKeys) {
      const cached = await store.getCachedPlaintext(ck);
      if (cached !== null && cached !== undefined) {
        return { text: cached, status: "decrypted" };
      }
    }

    if (!messageDoc.isEncrypted) {
      const legacyText =
        typeof messageDoc.message === "string" ? messageDoc.message : "";
      return { text: legacyText, status: "legacy_plaintext" };
    }

    if (String(messageDoc.senderId) === String(localUserId)) {
      return {
        text: null,
        status: "sent_other_device",
      };
    }

    if (!messageDoc.ciphertext) {
      return {
        text: null,
        status: "decryption_failed",
        error: "Missing encrypted payload",
      };
    }

    const senderDeviceId = messageDoc.senderDeviceId || DEFAULT_DEVICE_ID;
    const senderAddress = new SignalProtocolAddress(
      String(messageDoc.senderId),
      senderDeviceId
    );
    const cipher = new SessionCipher(store, senderAddress);

    try {
      const binaryBody = base64ToBinaryString(messageDoc.ciphertext);
      let decryptedBuffer;
      if (Number(messageDoc.messageType) === 3) {
        decryptedBuffer = await cipher.decryptPreKeyWhisperMessage(
          binaryBody,
          "binary"
        );
      } else {
        decryptedBuffer = await cipher.decryptWhisperMessage(binaryBody, "binary");
      }

      const plaintext = arrayBufferToUtf8(decryptedBuffer);
      for (const ck of cacheKeys) {
        await store.cachePlaintext(ck, plaintext);
      }

      return { text: plaintext, status: "decrypted" };
    } catch (err) {
      if (err?.message?.toLowerCase().includes("identity key changed")) {
        return {
          text: null,
          status: "identity_changed",
          error: "Sender's security key changed",
        };
      }
      return {
        text: null,
        status: "decryption_failed",
        error: err?.message || "Ciphertext verification failed",
      };
    }
  });
}

export async function cacheSentPlaintext(
  localUserId,
  { messageId, clientMessageId, plaintext }
) {
  const store = getSignalStore(localUserId);
  if (messageId) await store.cachePlaintext(messageId, plaintext);
  if (clientMessageId) await store.cachePlaintext(clientMessageId, plaintext);
}

export async function getSessionAndSafetyInfo(
  localUserId,
  remoteUserId,
  apiClient = axios,
  { includeFingerprint = false } = {}
) {
  const store = getSignalStore(localUserId);
  const localIdentity = await store.getIdentityKeyPair();
  const localDeviceId = (await store.getMeta("deviceId")) || DEFAULT_DEVICE_ID;

  let remoteRecord = await store.getIdentityRecord(remoteUserId);
  let remoteDeviceId = DEFAULT_DEVICE_ID;
  let remotePubB64 = remoteRecord?.pubKey || null;

  try {
    const res = await apiClient.get(`/api/e2ee/devices/${remoteUserId}`);
    const devices = res.data?.devices || [];
    if (devices.length > 0) {
      remoteDeviceId = devices[0].deviceId || DEFAULT_DEVICE_ID;
      if (!remotePubB64) {
        remotePubB64 = devices[0].identityKey;
      } else if (devices[0].identityKey && devices[0].identityKey !== remotePubB64) {
        await store.isTrustedIdentity(
          String(remoteUserId),
          base64ToArrayBuffer(devices[0].identityKey)
        );
        remoteRecord = await store.getIdentityRecord(remoteUserId);
      }
    }
  } catch {
    // ignore if offline or user has no device yet
  }

  const remoteAddress = new SignalProtocolAddress(
    String(remoteUserId),
    remoteDeviceId
  );
  const cipher = new SessionCipher(store, remoteAddress);
  const hasSession = await cipher.hasOpenSession();

  const remotePubForFingerprint =
    remoteRecord?.changed && remoteRecord?.pendingPubKey
      ? remoteRecord.pendingPubKey
      : remotePubB64;

  let safetyNumber = null;
  let formattedSafetyNumber = null;
  if (includeFingerprint && localIdentity?.pubKey && remotePubForFingerprint) {
    const fg = new FingerprintGenerator(5200);
    safetyNumber = await fg.createFor(
      String(localUserId),
      localIdentity.pubKey,
      String(remoteUserId),
      base64ToArrayBuffer(remotePubForFingerprint)
    );
    formattedSafetyNumber = safetyNumber.match(/.{1,5}/g)?.join(" ") || safetyNumber;
  }

  return {
    hasSession,
    hasRemoteIdentity: Boolean(remotePubB64),
    verified: Boolean(remoteRecord?.verified) && !remoteRecord?.changed,
    identityChanged: Boolean(remoteRecord?.changed),
    safetyNumber,
    formattedSafetyNumber,
    qrPayload: safetyNumber
      ? JSON.stringify({
          v: 1,
          local: String(localUserId),
          remote: String(remoteUserId),
          fp: safetyNumber,
        })
      : null,
    localDeviceId,
    remoteDeviceId,
  };
}

export async function setContactVerified(localUserId, remoteUserId, verified) {
  const store = getSignalStore(localUserId);
  await store.setIdentityVerified(remoteUserId, verified);
}

export async function approveIdentityChange(
  localUserId,
  remoteUserId,
  apiClient = axios
) {
  const store = getSignalStore(localUserId);
  let fallbackServerKey = null;
  try {
    const res = await apiClient.get(`/api/e2ee/devices/${remoteUserId}`);
    fallbackServerKey = res.data?.devices?.[0]?.identityKey || null;
  } catch {
    // ignore if offline
  }
  await store.approveIdentityChange(remoteUserId, fallbackServerKey);
}
