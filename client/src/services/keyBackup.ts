import {
  arrayBufferToBase64,
  base64ToArrayBuffer,
  keyStorage,
} from "../utils/encryption";
import api from "../lib/api";

const format = "pulse-keys-v1";
const text = new TextEncoder();
const curve = { name: "ECDH", namedCurve: "P-256" };

interface Backup {
  format: typeof format;
  userId: string;
  salt: string;
  iv: string;
  ciphertext: string;
}

function isBackup(value: unknown): value is Backup {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return (
    record.format === format &&
    typeof record.userId === "string" &&
    typeof record.salt === "string" &&
    typeof record.iv === "string" &&
    typeof record.ciphertext === "string"
  );
}

async function backupKey(passphrase: string, salt: ArrayBuffer) {
  const base = await crypto.subtle.importKey(
    "raw",
    text.encode(passphrase),
    "PBKDF2",
    false,
    ["deriveKey"],
  );
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", iterations: 600_000, salt },
    base,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

const binding = (userId: string) => text.encode(format + ":" + userId);

export async function exportKeyBackup(userId: string, passphrase: string) {
  if (passphrase.length < 12 || passphrase.length > 256)
    throw new Error("Use a passphrase of 12 to 256 characters.");
  const privateKey = keyStorage.getPrivateKey(userId);
  const publicKey = keyStorage.getPublicKey(userId);
  const { data } = await api.get<{ publicKey: string | null }>(
    "/encryption/keys/me",
  );
  if (!privateKey || !publicKey || publicKey !== data.publicKey) {
    throw new Error(
      "This browser does not have the registered encryption key.",
    );
  }
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv, additionalData: binding(userId) },
    await backupKey(passphrase, salt.buffer),
    text.encode(privateKey),
  );
  const backup: Backup = {
    format,
    userId,
    salt: arrayBufferToBase64(salt.buffer),
    iv: arrayBufferToBase64(iv.buffer),
    ciphertext: arrayBufferToBase64(encrypted),
  };
  return new Blob([JSON.stringify(backup)], { type: "application/json" });
}

export async function readKeyBackup(
  userId: string,
  file: File,
  passphrase: string,
) {
  if (file.size > 16_384 || passphrase.length > 256)
    throw new Error("Invalid Pulse key backup.");
  let backup: unknown;
  try {
    backup = JSON.parse(await file.text());
  } catch {
    throw new Error("Invalid Pulse key backup.");
  }
  if (!isBackup(backup) || backup.userId !== userId)
    throw new Error(
      "This key backup belongs to a different account or format.",
    );

  let privateKey: string;
  let publicKey: string;
  try {
    const salt = base64ToArrayBuffer(backup.salt);
    const iv = base64ToArrayBuffer(backup.iv);
    if (salt.byteLength !== 16 || iv.byteLength !== 12)
      throw new Error("Invalid backup parameters");
    const decrypted = await crypto.subtle.decrypt(
      { name: "AES-GCM", iv, additionalData: binding(userId) },
      await backupKey(passphrase, salt),
      base64ToArrayBuffer(backup.ciphertext),
    );
    privateKey = new TextDecoder().decode(decrypted);
    const key = await crypto.subtle.importKey(
      "pkcs8",
      base64ToArrayBuffer(privateKey),
      curve,
      true,
      ["deriveBits"],
    );
    const { x, y } = await crypto.subtle.exportKey("jwk", key);
    const restoredPublic = await crypto.subtle.importKey(
      "jwk",
      { kty: "EC", crv: "P-256", x, y, ext: true },
      curve,
      true,
      [],
    );
    publicKey = arrayBufferToBase64(
      await crypto.subtle.exportKey("raw", restoredPublic),
    );
  } catch {
    throw new Error(
      "Could not open the backup. Check the file and passphrase.",
    );
  }
  const { data } = await api.get<{ publicKey: string | null }>(
    "/encryption/keys/me",
  );
  if (data.publicKey !== publicKey)
    throw new Error("This backup does not match the account’s registered key.");
  return { privateKey, publicKey };
}
