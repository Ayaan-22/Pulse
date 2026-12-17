/**
 * Client-side encryption utilities for E2EE
 * Uses Web Crypto API for browser-native encryption
 */

interface EncryptedData {
  encryptedContent: string;
  iv: string;
  tag: string;
  algorithm: string;
}

const ALGORITHM = 'AES-GCM';
const KEY_LENGTH = 256;
const IV_LENGTH = 12; // 96 bits for GCM

/**
 * Derive encryption key from shared secret using PBKDF2
 */
async function deriveKey(
  sharedSecret: ArrayBuffer,
  salt: string = 'chat-app-salt',
): Promise<CryptoKey> {
  const saltBuffer = new TextEncoder().encode(salt);
  const baseKey = await crypto.subtle.importKey(
    'raw',
    sharedSecret,
    'PBKDF2',
    false,
    ['deriveBits', 'deriveKey'],
  );

  return crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBuffer,
      iterations: 100000,
      hash: 'SHA-256',
    },
    baseKey,
    { name: ALGORITHM, length: KEY_LENGTH },
    false,
    ['encrypt', 'decrypt'],
  );
}

/**
 * Encrypt a message
 */
export async function encryptMessage(
  plaintext: string,
  encryptionKey: CryptoKey,
): Promise<EncryptedData> {
  const iv = crypto.getRandomValues(new Uint8Array(IV_LENGTH));
  const encodedText = new TextEncoder().encode(plaintext);

  const encrypted = await crypto.subtle.encrypt(
    {
      name: ALGORITHM,
      iv: iv,
    },
    encryptionKey,
    encodedText,
  );

  // Extract tag from encrypted data (last 16 bytes for GCM)
  const tagLength = 16;
  const ciphertext = new Uint8Array(encrypted.slice(0, -tagLength));
  const tag = new Uint8Array(encrypted.slice(-tagLength));

  return {
    encryptedContent: arrayBufferToBase64(ciphertext.buffer),
    iv: arrayBufferToBase64(iv.buffer),
    tag: arrayBufferToBase64(tag.buffer),
    algorithm: ALGORITHM.toLowerCase(),
  };
}

/**
 * Decrypt a message
 */
export async function decryptMessage(
  encryptedData: EncryptedData,
  encryptionKey: CryptoKey,
): Promise<string> {
  const iv = base64ToArrayBuffer(encryptedData.iv);
  const tag = base64ToArrayBuffer(encryptedData.tag);
  const ciphertext = base64ToArrayBuffer(encryptedData.encryptedContent);

  // Combine ciphertext and tag for GCM
  const combined = new Uint8Array(ciphertext.byteLength + tag.byteLength);
  combined.set(new Uint8Array(ciphertext), 0);
  combined.set(new Uint8Array(tag), ciphertext.byteLength);

  try {
    const decrypted = await crypto.subtle.decrypt(
      {
        name: ALGORITHM,
        iv: iv,
      },
      encryptionKey,
      combined.buffer,
    );

    return new TextDecoder().decode(decrypted);
  } catch {
    throw new Error('Decryption failed: Invalid key or corrupted data');
  }
}

/**
 * Generate ECDH key pair
 */
export async function generateKeyPair(): Promise<{
  publicKey: string;
  privateKey: string;
}> {
  // Using P-256 (same as secp256r1) for compatibility
  const keyPair = await crypto.subtle.generateKey(
    {
      name: 'ECDH',
      namedCurve: 'P-256', // secp256r1 - compatible with most systems
    },
    true,
    ['deriveKey', 'deriveBits'],
  );

  const publicKeyRaw = await crypto.subtle.exportKey('raw', keyPair.publicKey);
  const privateKeyRaw = await crypto.subtle.exportKey('pkcs8', keyPair.privateKey);

  return {
    publicKey: arrayBufferToBase64(publicKeyRaw),
    privateKey: arrayBufferToBase64(privateKeyRaw),
  };
}

/**
 * Compute shared secret using ECDH
 */
export async function computeSharedSecret(
  privateKeyBase64: string,
  otherPublicKeyBase64: string,
  groupContext?: string,
): Promise<CryptoKey> {
  // Import keys
  const privateKeyBuffer = base64ToArrayBuffer(privateKeyBase64);
  const publicKeyBuffer = base64ToArrayBuffer(otherPublicKeyBase64);

  const privateKey = await crypto.subtle.importKey(
    'pkcs8',
    privateKeyBuffer,
    {
      name: 'ECDH',
      namedCurve: 'P-256',
    },
    false,
    ['deriveKey', 'deriveBits'],
  );

  const publicKey = await crypto.subtle.importKey(
    'raw',
    publicKeyBuffer,
    {
      name: 'ECDH',
      namedCurve: 'P-256',
    },
    true,
    [],
  );

  // Derive shared secret
  const sharedSecret = await crypto.subtle.deriveBits(
    {
      name: 'ECDH',
      public: publicKey,
    },
    privateKey,
    256,
  );

  if (groupContext) {
    const text = new TextEncoder();
    const base = await crypto.subtle.importKey('raw', sharedSecret, 'HKDF', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'HKDF', hash: 'SHA-256', salt: text.encode(groupContext), info: text.encode('pulse-group-wrap-v1') },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'],
    );
  }
  return deriveKey(sharedSecret);
}

/**
 * Utility: Convert ArrayBuffer to Base64
 */
export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Utility: Convert Base64 to ArrayBuffer
 */
export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

/**
 * Store encryption keys in localStorage (in production, use secure storage)
 */
export const keyStorage = {
  savePrivateKey: (userId: string, privateKey: string) => {
    localStorage.setItem(`e2ee_private_${userId}`, privateKey);
  },
  getPrivateKey: (userId: string): string | null => {
    return localStorage.getItem(`e2ee_private_${userId}`);
  },
  savePublicKey: (userId: string, publicKey: string) => {
    localStorage.setItem(`e2ee_public_${userId}`, publicKey);
  },
  getPublicKey: (userId: string): string | null => {
    return localStorage.getItem(`e2ee_public_${userId}`);
  },
  clearKeys: (userId: string) => {
    localStorage.removeItem(`e2ee_private_${userId}`);
    localStorage.removeItem(`e2ee_public_${userId}`);
  },
};
