# Pulse security and privacy

## Sessions and access

Pulse hashes passwords with bcrypt and stores a hash of each new refresh credential. The web client persists access and refresh credentials in browser local storage. The REST API and Socket.IO check the associated device session. Account settings can sign out the current session, revoke another device, or revoke all sessions.

Conversation membership controls chat history and live event delivery. Group admin roles control group administration. Application admin and moderator roles control reports, bans, and mutes. An account can hide its online presence and last-seen information, and can keep read receipts private while retaining its own read state.

## What encryption covers

| Data | Behavior |
| --- | --- |
| Direct chat text | The browser uses P-256 ECDH and AES-GCM when both accounts have registered keys. Once a chat expects encrypted text, an unavailable key prevents sending that text. |
| Group text | A group admin enables encryption once members have public keys. The browser creates an AES-GCM group key and wraps it for each member. Membership changes invalidate the active key epoch. The client installs a new epoch for future messages when the required member keys are available. |
| Earlier plaintext history | Existing plaintext retains its original format. Search over encrypted text is limited to decrypted messages available in the browser. |
| Files and voice notes | The API receives the file, encrypts it at rest by default, and decrypts it when an authorized client requests it. Preserve the upload bytes, the MongoDB metadata, and the media key together to recover files after a restore. |
| Polls and metadata | Poll data, participants, timestamps, receipts, and conversation records remain visible to the application service. Encrypted message bodies use a placeholder in push notifications. |
| Live media | WebRTC handles the voice and video transport. The application service handles signaling and stores call records. |

Public keys come from Pulse's server directory. The current client relies on that directory for identity binding and keeps the account's private key in browser local storage. The text encryption model therefore depends on the integrity of the served client, the key directory, and the browser profile. Registration preserves the first key on record for the account; a second browser can sign in but needs the existing key to open encrypted text.

## Recovering a key on another browser

1. On the browser that holds the registered key, open account settings and download an encrypted key backup.
2. Save the backup and remember its passphrase. The browser derives a backup key with PBKDF2 and protects the exported key pair with AES-GCM.
3. Sign into the same Pulse account on the new browser and use **Restore key** with the backup and passphrase.

The server retains the public key and has no copy of the browser's private key to restore.

## Deployment controls

Use HTTPS outside localhost, configure the actual client origin, keep signing and media keys private, and give the API a persistent upload directory for long-lived attachments. Older uploads encrypted with a different media key still require that original key. See [setup and operations](../OPERATIONS.md#configuration) and [OAuth setup](oauth/OAUTH_SETUP_GUIDE.md).
