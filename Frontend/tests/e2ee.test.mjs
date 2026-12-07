import test from "node:test";
import assert from "node:assert/strict";
import {
  initializeE2EE,
  encryptForRecipient,
  decryptIncomingMessage,
  cacheSentPlaintext,
  getSessionAndSafetyInfo,
  approveIdentityChange,
  rotateSignedPreKey,
  IdentityKeyChangedError,
} from "../src/crypto/e2eeService.js";
import {
  clearSignalStoreCache,
  getSignalStore,
} from "../src/crypto/signalStorage.js";
import { formatLastSeenLabel } from "../src/utils/chatHelpers.js";

// In-memory mock of /api/e2ee/* backend endpoints for deterministic protocol testing
function createMockServerApi(currentUserId) {
  if (!createMockServerApi.db) {
    createMockServerApi.db = new Map();
  }
  const db = createMockServerApi.db;

  return {
    async get(url) {
      if (url.startsWith("/api/e2ee/keys/count")) {
        const doc = db.get(`${currentUserId}:1`);
        return {
          data: doc
            ? {
                hasKeys: true,
                deviceId: 1,
                oneTimePreKeysCount: doc.oneTimePreKeys.length,
              }
            : { hasKeys: false, deviceId: 1, oneTimePreKeysCount: 0 },
        };
      }
      if (url.startsWith("/api/e2ee/devices/")) {
        const targetId = url.split("/api/e2ee/devices/")[1].split("?")[0];
        const doc = db.get(`${targetId}:1`);
        return { data: { devices: doc ? [doc] : [] } };
      }
      if (url.startsWith("/api/e2ee/keys/bundle/")) {
        const targetId = url.split("/api/e2ee/keys/bundle/")[1].split("?")[0];
        const doc = db.get(`${targetId}:1`);
        if (!doc) throw new Error("Recipient bundle missing");
        const preKey = doc.oneTimePreKeys.shift() || null;
        return {
          data: {
            userId: targetId,
            deviceId: doc.deviceId,
            registrationId: doc.registrationId,
            identityKey: doc.identityKey,
            signedPreKey: doc.signedPreKey,
            preKey,
          },
        };
      }
      throw new Error(`Unhandled GET ${url}`);
    },
    async post(url, body) {
      if (url === "/api/e2ee/keys/register") {
        assert.equal("privKey" in body, false);
        assert.equal("privateKey" in body, false);
        db.set(`${currentUserId}:${body.deviceId || 1}`, {
          userId: currentUserId,
          deviceId: body.deviceId || 1,
          registrationId: body.registrationId,
          identityKey: body.identityKey,
          signedPreKey: body.signedPreKey,
          oneTimePreKeys: [...(body.oneTimePreKeys || [])],
        });
        return { data: { ok: true } };
      }
      if (url === "/api/e2ee/keys/prekeys") {
        const doc = db.get(`${currentUserId}:${body.deviceId || 1}`);
        doc.oneTimePreKeys.push(...body.oneTimePreKeys);
        return { data: { oneTimePreKeysCount: doc.oneTimePreKeys.length } };
      }
      throw new Error(`Unhandled POST ${url}`);
    },
    async put(url, body) {
      if (url === "/api/e2ee/keys/signed-prekey") {
        const doc = db.get(`${currentUserId}:${body.deviceId || 1}`);
        doc.signedPreKey = body.signedPreKey;
        return { data: { signedPreKey: doc.signedPreKey } };
      }
      throw new Error(`Unhandled PUT ${url}`);
    },
  };
}

test("Signal E2EE: key registration, X3DH, Double Ratchet, out-of-order, tamper & replay, identity change", async () => {
  createMockServerApi.db = new Map();
  clearSignalStoreCache();

  const aliceId = "user_alice_001";
  const bobId = "user_bob_002";
  const aliceApi = createMockServerApi(aliceId);
  const bobApi = createMockServerApi(bobId);

  // 1. Initialize both devices & register public keys only
  const aliceInfo = await initializeE2EE(aliceId, aliceApi);
  const bobInfo = await initializeE2EE(bobId, bobApi);
  assert.ok(aliceInfo.identityPublicKey);
  assert.ok(bobInfo.identityPublicKey);

  // 2. Alice encrypts first message to Bob (X3DH PreKeyWhisperMessage = type 3)
  const secret1 = "Hello Bob, Signal X3DH test!";
  const env1 = await encryptForRecipient(aliceId, bobId, secret1, aliceApi);
  assert.equal(env1.isEncrypted, true);
  assert.equal(env1.messageType, 3);
  assert.notEqual(env1.ciphertext, secret1);
  assert.equal(Buffer.from(env1.ciphertext, "base64").toString("utf8").includes("Signal X3DH"), false);

  const msgDoc1 = {
    _id: "m1",
    senderId: aliceId,
    receiverId: bobId,
    ...env1,
  };
  const bobDec1 = await decryptIncomingMessage(bobId, msgDoc1);
  assert.equal(bobDec1.status, "decrypted");
  assert.equal(bobDec1.text, secret1);

  // 3. Safety numbers match symmetrically between Alice and Bob
  const aliceSafety = await getSessionAndSafetyInfo(aliceId, bobId, aliceApi, {
    includeFingerprint: true,
  });
  const bobSafety = await getSessionAndSafetyInfo(bobId, aliceId, bobApi, {
    includeFingerprint: true,
  });
  assert.equal(aliceSafety.hasSession, true);
  assert.equal(bobSafety.hasSession, true);
  assert.ok(aliceSafety.safetyNumber);
  assert.equal(aliceSafety.safetyNumber, bobSafety.safetyNumber);

  // 4. Out-of-order messages from Bob -> Alice (M2, M3, M4 delivered as M4, M2, M3)
  const env2 = await encryptForRecipient(bobId, aliceId, "Msg 2", bobApi);
  const env3 = await encryptForRecipient(bobId, aliceId, "Msg 3", bobApi);
  const env4 = await encryptForRecipient(bobId, aliceId, "Msg 4", bobApi);
  assert.equal(env2.messageType, 1); // Double Ratchet WhisperMessage

  const dec4 = await decryptIncomingMessage(aliceId, { _id: "m4", senderId: bobId, receiverId: aliceId, ...env4 });
  const dec2 = await decryptIncomingMessage(aliceId, { _id: "m2", senderId: bobId, receiverId: aliceId, ...env2 });
  const dec3 = await decryptIncomingMessage(aliceId, { _id: "m3", senderId: bobId, receiverId: aliceId, ...env3 });
  assert.equal(dec4.text, "Msg 4");
  assert.equal(dec2.text, "Msg 2");
  assert.equal(dec3.text, "Msg 3");

  // 5. Tampered ciphertext fails MAC verification cleanly
  const tamperedBytes = Buffer.from(env2.ciphertext, "base64");
  tamperedBytes[tamperedBytes.length - 3] ^= 0xff;
  const tamperedDec = await decryptIncomingMessage(aliceId, {
    _id: "m_tampered",
    senderId: bobId,
    receiverId: aliceId,
    isEncrypted: true,
    messageType: env2.messageType,
    ciphertext: tamperedBytes.toString("base64"),
    senderDeviceId: 1,
  });
  assert.equal(tamperedDec.status, "decryption_failed");
  assert.equal(tamperedDec.text, null);

  // 6. Replay attempt with fresh message ID (bypassing plaintextCache) fails Double Ratchet
  const replayDec = await decryptIncomingMessage(aliceId, {
    _id: "m2_replay_attempt",
    senderId: bobId,
    receiverId: aliceId,
    ...env2,
  });
  assert.equal(replayDec.status, "decryption_failed");

  // 7. Cached plaintext handles refresh/re-render cleanly + sent cache works
  await cacheSentPlaintext(aliceId, { messageId: "m1", plaintext: secret1 });
  const aliceOwnReload = await decryptIncomingMessage(aliceId, msgDoc1);
  assert.equal(aliceOwnReload.text, secret1);

  // 8. Signed prekey rotation succeeds
  const rotated = await rotateSignedPreKey(bobId, bobApi);
  assert.equal(rotated.keyId, 2);

  // 9. Identity key change (Bob clears local store & registers brand-new identity)
  // Simulate Bob on a fresh device/browser storage
  const bobStore = getSignalStore(bobId);
  await bobStore.setMeta("identityKeyPair", null);
  await bobStore.setMeta("registrationId", null);
  await initializeE2EE(bobId, bobApi);

  await assert.rejects(
    () => encryptForRecipient(aliceId, bobId, "Should block", aliceApi),
    (err) => err instanceof IdentityKeyChangedError
  );

  // Approve new identity key and resume encrypted messaging
  await approveIdentityChange(aliceId, bobId, aliceApi);
  const envAfterApproval = await encryptForRecipient(
    aliceId,
    bobId,
    "Verified new key!",
    aliceApi
  );
  const decAfterApproval = await decryptIncomingMessage(bobId, {
    _id: "m_after_approval",
    senderId: aliceId,
    receiverId: bobId,
    ...envAfterApproval,
  });
  assert.equal(decAfterApproval.status, "decrypted");
  assert.equal(decAfterApproval.text, "Verified new key!");
});

test("LastSeen formatting handles relative and today labels", () => {
  assert.equal(formatLastSeenLabel(null), "Offline");
  assert.equal(formatLastSeenLabel(new Date().toISOString()), "Last seen just now");
  const earlierToday = new Date(Date.now() - 5 * 60 * 1000);
  if (earlierToday.getDate() === new Date().getDate()) {
    assert.ok(formatLastSeenLabel(earlierToday.toISOString()).startsWith("Last seen today at "));
  }
});
