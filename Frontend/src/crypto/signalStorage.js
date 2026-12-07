import {
  arrayBufferToBase64,
  base64ToArrayBuffer,
  buffersEqual,
} from "./encoding.js";

const STORES = [
  "kv",
  "preKeys",
  "signedPreKeys",
  "sessions",
  "identities",
  "plaintextCache",
  "outbox",
];

// In-memory fallback for non-browser environments (e.g. Node.js unit tests)
const memoryDbs = new Map();

function getMemoryDb(dbName) {
  if (!memoryDbs.has(dbName)) {
    const db = {};
    for (const s of STORES) db[s] = new Map();
    memoryDbs.set(dbName, db);
  }
  return memoryDbs.get(dbName);
}

function openIndexedDb(dbName) {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(dbName, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      for (const storeName of STORES) {
        if (!db.objectStoreNames.contains(storeName)) {
          db.createObjectStore(storeName);
        }
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

class KeyValueDriver {
  constructor(dbName) {
    this.dbName = dbName;
    this.hasIdb = typeof indexedDB !== "undefined";
    this.dbPromise = this.hasIdb ? openIndexedDb(dbName) : null;
  }

  async get(storeName, key) {
    const k = String(key);
    if (!this.hasIdb) {
      return getMemoryDb(this.dbName)[storeName].get(k);
    }
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).get(k);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async set(storeName, key, val) {
    const k = String(key);
    if (!this.hasIdb) {
      getMemoryDb(this.dbName)[storeName].set(k, val);
      return;
    }
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      const req = tx.objectStore(storeName).put(val, k);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async del(storeName, key) {
    const k = String(key);
    if (!this.hasIdb) {
      getMemoryDb(this.dbName)[storeName].delete(k);
      return;
    }
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      const req = tx.objectStore(storeName).delete(k);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  async getAllEntries(storeName) {
    if (!this.hasIdb) {
      return Array.from(getMemoryDb(this.dbName)[storeName].entries());
    }
    const db = await this.dbPromise;
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readonly");
      const store = tx.objectStore(storeName);
      const keysReq = store.getAllKeys();
      const valsReq = store.getAll();
      tx.oncomplete = () => {
        const keys = keysReq.result || [];
        const vals = valsReq.result || [];
        resolve(keys.map((k, i) => [k, vals[i]]));
      };
      tx.onerror = () => reject(tx.error);
    });
  }
}

const serializeKeyPair = (kp) => ({
  pubKey: arrayBufferToBase64(kp.pubKey),
  privKey: arrayBufferToBase64(kp.privKey),
});

const deserializeKeyPair = (obj) => {
  if (!obj) return undefined;
  return {
    pubKey: base64ToArrayBuffer(obj.pubKey),
    privKey: base64ToArrayBuffer(obj.privKey),
  };
};

const normalizeBaseId = (identifier) => String(identifier).split(".")[0];

export class SignalProtocolIndexedDBStore {
  constructor(userId) {
    this.userId = String(userId);
    this.driver = new KeyValueDriver(`pulse_e2ee_${this.userId}`);
  }

  async getIdentityKeyPair() {
    const raw = await this.driver.get("kv", "identityKeyPair");
    return deserializeKeyPair(raw);
  }

  async setIdentityKeyPair(keyPair) {
    await this.driver.set("kv", "identityKeyPair", serializeKeyPair(keyPair));
  }

  async getLocalRegistrationId() {
    return this.driver.get("kv", "registrationId");
  }

  async setLocalRegistrationId(regId) {
    await this.driver.set("kv", "registrationId", Number(regId));
  }

  async getMeta(key) {
    return this.driver.get("kv", key);
  }

  async setMeta(key, value) {
    return this.driver.set("kv", key, value);
  }

  async isTrustedIdentity(identifier, identityKey) {
    if (!identifier || !identityKey) return false;
    const baseId = normalizeBaseId(identifier);
    const existing = await this.driver.get("identities", baseId);

    if (!existing || !existing.pubKey) {
      // Trust On First Use (TOFU)
      await this.driver.set("identities", baseId, {
        pubKey: arrayBufferToBase64(identityKey),
        verified: false,
        changed: false,
        pendingPubKey: null,
        firstSeenAt: Date.now(),
      });
      return true;
    }

    const storedBuf = base64ToArrayBuffer(existing.pubKey);
    if (buffersEqual(storedBuf, identityKey)) {
      return true;
    }

    // Identity key changed — record pending key and block until user approves
    await this.driver.set("identities", baseId, {
      ...existing,
      verified: false,
      changed: true,
      pendingPubKey: arrayBufferToBase64(identityKey),
      changedAt: Date.now(),
    });
    return false;
  }

  async saveIdentity(encodedAddress, publicKey) {
    if (!encodedAddress || !publicKey) return false;
    const baseId = normalizeBaseId(encodedAddress);
    const incomingB64 = arrayBufferToBase64(publicKey);
    const existing = await this.driver.get("identities", baseId);

    if (!existing || !existing.pubKey) {
      await this.driver.set("identities", baseId, {
        pubKey: incomingB64,
        verified: false,
        changed: false,
        pendingPubKey: null,
        firstSeenAt: Date.now(),
      });
      return false;
    }

    const hadDifferentKey = existing.pubKey !== incomingB64;
    if (hadDifferentKey) {
      await this.driver.set("identities", baseId, {
        ...existing,
        verified: false,
        changed: true,
        pendingPubKey: incomingB64,
        changedAt: Date.now(),
      });
      return true;
    }
    return false;
  }

  async getIdentityRecord(remoteUserId) {
    return this.driver.get("identities", normalizeBaseId(remoteUserId));
  }

  async setIdentityVerified(remoteUserId, verified) {
    const baseId = normalizeBaseId(remoteUserId);
    const existing = await this.driver.get("identities", baseId);
    if (!existing) return;
    await this.driver.set("identities", baseId, {
      ...existing,
      verified: Boolean(verified),
    });
  }

  async approveIdentityChange(remoteUserId, fallbackServerKey = null) {
    const baseId = normalizeBaseId(remoteUserId);
    const existing = await this.driver.get("identities", baseId);
    const nextPubKey =
      existing?.pendingPubKey || fallbackServerKey || existing?.pubKey;
    if (!nextPubKey) return;
    await this.driver.set("identities", baseId, {
      ...(existing || {}),
      pubKey: nextPubKey,
      pendingPubKey: null,
      changed: false,
      verified: false,
      approvedAt: Date.now(),
    });
    // Clear stale sessions for this user so a fresh X3DH handshake runs
    await this.removeSessionsForUser(baseId);
  }

  async loadPreKey(keyId) {
    const raw = await this.driver.get("preKeys", String(keyId));
    return deserializeKeyPair(raw);
  }

  async storePreKey(keyId, keyPair) {
    await this.driver.set("preKeys", String(keyId), serializeKeyPair(keyPair));
  }

  async removePreKey(keyId) {
    await this.driver.del("preKeys", String(keyId));
  }

  async loadSignedPreKey(keyId) {
    const raw = await this.driver.get("signedPreKeys", String(keyId));
    return deserializeKeyPair(raw);
  }

  async storeSignedPreKey(keyId, keyPair) {
    await this.driver.set(
      "signedPreKeys",
      String(keyId),
      serializeKeyPair(keyPair)
    );
  }

  async removeSignedPreKey(keyId) {
    await this.driver.del("signedPreKeys", String(keyId));
  }

  async loadSession(encodedAddress) {
    return this.driver.get("sessions", String(encodedAddress));
  }

  async storeSession(encodedAddress, record) {
    await this.driver.set("sessions", String(encodedAddress), record);
  }

  async removeSession(encodedAddress) {
    await this.driver.del("sessions", String(encodedAddress));
  }

  async removeSessionsForUser(userId) {
    const prefix = `${normalizeBaseId(userId)}.`;
    const entries = await this.driver.getAllEntries("sessions");
    for (const [key] of entries) {
      if (String(key).startsWith(prefix)) {
        await this.driver.del("sessions", key);
      }
    }
  }

  async cachePlaintext(key, text) {
    if (!key) return;
    await this.driver.set("plaintextCache", String(key), {
      text,
      updatedAt: Date.now(),
    });
  }

  async getCachedPlaintext(key) {
    if (!key) return null;
    const item = await this.driver.get("plaintextCache", String(key));
    return item ? item.text : null;
  }

  async enqueueOutbox(item) {
    await this.driver.set("outbox", item.clientMessageId, item);
  }

  async listOutbox() {
    const entries = await this.driver.getAllEntries("outbox");
    return entries
      .map(([, v]) => v)
      .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  }

  async removeOutbox(clientMessageId) {
    await this.driver.del("outbox", clientMessageId);
  }
}

const storeCache = new Map();

export function getSignalStore(userId) {
  const key = String(userId);
  if (!storeCache.has(key)) {
    storeCache.set(key, new SignalProtocolIndexedDBStore(key));
  }
  return storeCache.get(key);
}

export function clearSignalStoreCache(userId) {
  if (userId) {
    storeCache.delete(String(userId));
  } else {
    storeCache.clear();
  }
}
