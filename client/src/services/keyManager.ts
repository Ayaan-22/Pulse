import api from "../lib/api";
import {
  computeSharedSecret,
  arrayBufferToBase64,
  base64ToArrayBuffer,
  encryptMessage,
  decryptMessage,
  generateKeyPair,
  keyStorage,
} from "../utils/encryption";

class KeyManager {
  private activeUser: string | undefined;
  private keys = new Map<string, CryptoKey>();
  private generation = 0;
  private groupKeys = new Map<string, Promise<CryptoKey | null>>();
  private groupInstalls = new Map<
    string,
    Promise<{ epoch: string; key: CryptoKey }>
  >();

  async initializeUserKeys(userId: string): Promise<void> {
    const generation = ++this.generation;
    if (!globalThis.crypto?.subtle) return;
    let privateKey = keyStorage.getPrivateKey(userId);
    let publicKey = keyStorage.getPublicKey(userId);
    if (!privateKey || !publicKey) {
      const pair = await generateKeyPair();
      if (generation !== this.generation) return;
      privateKey = pair.privateKey;
      publicKey = pair.publicKey;
      keyStorage.savePrivateKey(userId, privateKey);
      keyStorage.savePublicKey(userId, publicKey);
    }
    try {
      await api.put("/encryption/keys/me", { publicKey });
      if (generation === this.generation) this.activeUser = userId;
    } catch {
      // Another browser may hold the account's encryption keys.
    }
  }

  async getConversationEncryptionKey(
    conversationId: string,
    type: "private" | "group",
    participants: Array<string | { _id: string }>,
    currentUserId: string,
  ): Promise<CryptoKey | null> {
    if (type !== "private" || this.activeUser !== currentUserId) return null;
    const cached = this.keys.get(conversationId);
    if (cached) return cached;
    const otherUserId = participants
      .map((p) => (typeof p === "string" ? p : p._id))
      .find((id) => id && id !== currentUserId);
    const privateKey = keyStorage.getPrivateKey(currentUserId);
    if (!otherUserId || !privateKey) return null;
    const generation = this.generation;
    try {
      const { data } = await api.get<{ publicKey: string | null }>(
        "/encryption/keys/" + otherUserId,
      );
      if (!data.publicKey) return null;
      const key = await computeSharedSecret(privateKey, data.publicKey);
      if (generation !== this.generation) return null;
      this.keys.set(conversationId, key);
      return key;
    } catch {
      return null;
    }
  }

  async getGroupKey(
    conversationId: string,
    epoch: string,
    userId: string,
  ): Promise<CryptoKey | null> {
    if (this.activeUser !== userId) return null;
    const cacheId = conversationId + ":" + epoch;
    const cached = this.groupKeys.get(cacheId);
    if (cached) return cached;
    const privateKey = keyStorage.getPrivateKey(userId);
    if (!privateKey) return null;
    const generation = this.generation;
    const job = (async () => {
      try {
        const { data } = await api.get<{
          senderPublicKey: string;
          encryptedContent: string;
          iv: string;
          tag: string;
        }>("/chat/conversations/" + conversationId + "/encryption/" + epoch);
        const wrappingKey = await computeSharedSecret(
          privateKey,
          data.senderPublicKey,
          cacheId,
        );
        const material = await decryptMessage(
          { ...data, algorithm: "aes-gcm" },
          wrappingKey,
        );
        const key = await crypto.subtle.importKey(
          "raw",
          base64ToArrayBuffer(material),
          { name: "AES-GCM", length: 256 },
          false,
          ["encrypt", "decrypt"],
        );
        return generation === this.generation ? key : null;
      } catch {
        return null;
      }
    })();
    this.groupKeys.set(cacheId, job);
    return job;
  }

  async enableGroupEncryption(conversationId: string, userId: string) {
    if (this.activeUser !== userId)
      throw new Error(
        "Restore your registered encryption key on this browser.",
      );
    const existing = this.groupInstalls.get(conversationId);
    if (existing) return existing;
    const generation = this.generation;
    const privateKey = keyStorage.getPrivateKey(userId);
    if (!privateKey)
      throw new Error(
        "Restore your registered encryption key on this browser.",
      );
    const endpoint = "/chat/conversations/" + conversationId + "/encryption";
    const install = (async () => {
      const { data } = await api.get<{
        epoch: string | null;
        revision: number;
        members: Array<{ userId: string; publicKey: string }>;
      }>(endpoint);
      if (data.epoch) {
        const key = await this.getGroupKey(conversationId, data.epoch, userId);
        if (!key)
          throw new Error("This browser cannot open the current group key.");
        return { epoch: data.epoch, key };
      }
      const epoch = crypto.randomUUID();
      const groupKey = await crypto.subtle.generateKey(
        { name: "AES-GCM", length: 256 },
        true,
        ["encrypt", "decrypt"],
      );
      const material = arrayBufferToBase64(
        await crypto.subtle.exportKey("raw", groupKey),
      );
      const envelopes = await Promise.all(
        data.members.map(async (member) => {
          const wrappingKey = await computeSharedSecret(
            privateKey,
            member.publicKey,
            conversationId + ":" + epoch,
          );
          const { encryptedContent, iv, tag } = await encryptMessage(
            material,
            wrappingKey,
          );
          return { userId: member.userId, encryptedContent, iv, tag };
        }),
      );
      if (generation !== this.generation)
        throw new Error("Your browser session changed.");
      const { data: result } = await api.put<{ epoch: string }>(endpoint, {
        epoch,
        envelopes,
        revision: data.revision,
      });
      if (generation !== this.generation)
        throw new Error("Your browser session changed.");
      if (result.epoch === epoch) {
        this.groupKeys.set(
          conversationId + ":" + epoch,
          Promise.resolve(groupKey),
        );
        return { epoch, key: groupKey };
      }
      const key = await this.getGroupKey(conversationId, result.epoch, userId);
      if (!key)
        throw new Error("This browser cannot open the current group key.");
      return { epoch: result.epoch, key };
    })();
    this.groupInstalls.set(conversationId, install);
    try {
      return await install;
    } finally {
      if (this.groupInstalls.get(conversationId) === install)
        this.groupInstalls.delete(conversationId);
    }
  }

  useRestoredKey(
    userId: string,
    keys: { privateKey: string; publicKey: string },
  ) {
    this.clear();
    keyStorage.savePrivateKey(userId, keys.privateKey);
    keyStorage.savePublicKey(userId, keys.publicKey);
    this.activeUser = userId;
  }

  clear() {
    this.activeUser = undefined;
    this.keys.clear();
    this.groupKeys.clear();
    this.groupInstalls.clear();
    this.generation++;
  }
}

export const keyManager = new KeyManager();
