# Pulse architecture

```mermaid
flowchart LR
    A["React client"] <-->|"REST and Socket.IO"| API["NestJS API"]
    B["Other Pulse clients"] <-->|"REST and Socket.IO"| API
    A <-->|"WebRTC media via direct or TURN path"| B
    API --> DB[("MongoDB")]
    API --> Files[("Upload directory")]
    API -.-> Redis["Optional Redis adapter"]
    API -.-> Services["Optional OAuth providers and push services"]
```

## How data moves

1. **Sign in.** The API creates a device session and issues an access token and a refresh credential. The web client sends the access token with REST calls and connects to Socket.IO with the same identity.
2. **Send and reload.** The browser prepares a message and encrypts eligible text before sending it. The API validates the sender, conversation membership, and message, persists it, then publishes an event to the current participants. On reload, the client fetches message pages over REST and decrypts ciphertext for which it has a key.
3. **Share a file.** The browser uploads the file to the API, then sends a message that references its upload URL. MongoDB stores the metadata and the upload directory holds the bytes. The API checks access and decrypts encrypted files when serving them.
4. **Join a call.** Socket.IO exchanges signaling data. WebRTC carries media directly or through a configured TURN relay. Live group rooms are held in one API process. Finished calls are persisted and can appear in the chat timeline.

## Source map

| Area | Entry points |
| --- | --- |
| Browser routing and UI | [App routes](../client/src/App.tsx), [chat workspace](../client/src/pages/chat/ChatLayout.tsx), [profile](../client/src/pages/profile/ProfilePage.tsx), [moderation dashboard](../client/src/pages/moderation/AdminDashboard.tsx) |
| Client state and transport | [Authentication store](../client/src/store/useAuthStore.ts), [chat store](../client/src/store/useChatStore.ts), [REST client](../client/src/lib/api.ts) |
| Accounts and privacy | [Auth](../server/src/auth), [users](../server/src/users) |
| Messages, preferences, and groups | [Chat controller](../server/src/chat/chat.controller.ts), [service](../server/src/chat/chat.service.ts), [gateway](../server/src/chat/chat.gateway.ts), [chat schemas](../server/src/chat/schemas) |
| Text keys and attachments | [Browser key manager](../client/src/services/keyManager.ts), [browser key backup](../client/src/services/keyBackup.ts), [public-key registry](../server/src/encryption), [group key service](../server/src/chat/group-encryption.service.ts), [upload service](../server/src/upload/upload.service.ts) |
| Voice notes and calls | [Voice recorder hook](../client/src/hooks/useVoiceRecorder.ts), [direct call UI](../client/src/pages/chat/CallModal.tsx), [group call UI](../client/src/pages/chat/GroupCallModal.tsx), [live group room service](../server/src/chat/group-call.service.ts) |
| Moderation and push | [Moderation module](../server/src/moderation), [notification module](../server/src/notifications), [service worker](../client/public/sw.js) |

The [Redis adapter](../server/src/common/adapters/redis-io.adapter.ts) supports Socket.IO event fan-out. Active group calls still depend on process-local state, and uploads depend on the configured filesystem. The [AI service](../server/src/ai/ai.service.ts) exists as backend groundwork. The public API and chat UI expose the features documented in the [API reference](api/API_DOCUMENTATION.md) and [project overview](../README.md).

See the [security guide](security/README.md) for the distinction between text ciphertext, attachment storage, and service-visible metadata.
