export class EncryptedMessageDto {
  encryptedContent: string;
  iv: string;
  tag: string;
  keyId?: string;
  algorithm?: string;
}

export class KeyExchangeDto {
  publicKey: string;
  userId: string;
}

export class EncryptedKeyDto {
  encryptedKey: string;
  recipientId: string;
  keyId: string;
}
