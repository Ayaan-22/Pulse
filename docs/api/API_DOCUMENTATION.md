# Pulse API reference

REST routes use the `/api` prefix. The examples below show paths relative to it. The API uses JSON bodies except for multipart uploads. Authenticated endpoints require `Authorization: Bearer <access_token>`. The Socket.IO path is `/socket.io/` on the same API origin.

## Service, authentication, and accounts

| Method and path | Input and result |
| --- | --- |
| `GET /` | Public. Returns the API greeting. |
| `GET /health` | Public. Returns `{ status: "ok", uptime }` while MongoDB is connected, otherwise HTTP 503. |
| `POST /auth/register` | Public. Send `{ username, email, password }`. Username is 3–40 characters and password is at least 6 characters and at most 72 UTF-8 bytes. Returns `{ access_token, refresh_token, user }`. |
| `POST /auth/login` | Public. Send `{ email, password }`. Returns the same session shape as registration. |
| `POST /auth/refresh` | Send `{ refresh_token }`. Returns `{ access_token }`. Access JWTs last 15 minutes and new device sessions expire after 30 days. |
| `POST /auth/logout`, `POST /auth/logout-all` | Revoke the current session or all sessions for the account. |
| `GET /auth/sessions`, `DELETE /auth/sessions/:id` | List active devices with a `current` marker or revoke a specific session. |
| `GET /auth/profile` | Read the current request identity. Use `/users/me` for profile and role fields. |
| `GET /auth/providers` | Public. Returns the enabled provider names. |
| `GET /auth/google`, `GET /auth/github` | Start the corresponding provider sign-in in the browser. |
| `GET /auth/google/callback`, `GET /auth/github/callback` | Provider callback. Redirects to the client at `/auth/callback#code=…` on success. |
| `POST /auth/oauth/exchange` | Public. Exchange `{ code }` once for the same session shape as login. |
| `GET /users/search?q=…` | Search for accounts. |
| `GET /users/me`, `GET /users/:id` | Read your account or another user's public profile. |
| `PATCH /users/me` | Update `avatarUrl`, `bio`, or `status`. |
| `PATCH /users/me/privacy` | Update privacy preferences such as `isInvisible`, `hideLastSeen`, `showReadReceipts`, or a temporary `statusMessage` with `statusExpiry` in minutes. |

See [authentication](../../server/src/auth/auth.controller.ts), [profiles](../../server/src/users/users.controller.ts), [health](../../server/src/health/health.controller.ts).

## Conversations, history, and group tools

| Method and path | Input and result |
| --- | --- |
| `POST /chat/conversations` | Send `{ type, participants, name? }`. Use `private` for a two-person chat or `group` for a named group. Participant entries are user IDs. The API adds the caller and reuses an existing direct conversation for the same pair. |
| `GET /chat/conversations`, `GET /chat/conversations/:id` | List your inbox or read a conversation as a member. |
| `PATCH /chat/conversations/:id/preferences` | Set your `pinned`, `archived`, `muted`, or `folder` values. |
| `PATCH /chat/conversations/:id` | Group settings include `name`, `groupImage`, `selfDestructTimer` in seconds, and `antiForwarding`. |
| `POST /chat/conversations/:id/members` | Add a member with `{ userId }`. |
| `DELETE /chat/conversations/:id/members/:userId` | Remove a member or leave the group. |
| `PATCH /chat/conversations/:id/members/:userId/role` | Set group admin membership with `{ isAdmin }`. |
| `PATCH /chat/conversations/:id/pin` | Set the conversation's pinned message with `{ messageId }` or clear it with `{}`. Group pins require a group admin. |
| `GET /chat/conversations/:id/attachments?before=…` | List up to 24 shared media messages, newest first. Use the last returned message ID for the next page. |
| `POST /chat/conversations/:id/polls` | Create a group poll with `{ question, options, multiple? }`. Provide two to six options. |
| `PUT /chat/messages/:id/poll-vote` | Send `{ options }` with zero-based indexes. An empty array clears the caller's vote. |
| `POST /chat/conversations/:id/announcements` | Post an admin announcement with `{ content }` in a group that accepts plaintext announcements. |
| `GET /chat/messages/:conversationId` | Read a chronological page. Use `before` for older history or `at` to center on a message. The default `limit` is 50, maximum 100. Set `includeCalls=true` to include finished call entries. |
| `POST /chat/messages` | Send `{ conversationId, type, content, replyTo? }`. Valid types are `text`, `image`, `video`, `audio`, and `file`. Attachments use the upload URL as `content`. |
| `PATCH /chat/messages/:id` | Edit the author's eligible plaintext text with `{ content }` within 15 minutes. |
| `DELETE /chat/messages/:id` | Soft-delete a message you sent. |
| `POST /chat/messages/:id/react` | Set or replace the caller's reaction with `{ emoji }`. |
| `POST /chat/messages/:id/forward` | Forward an eligible message to the destination `{ conversationId }`. |
| `POST /chat/messages/:id/star`, `DELETE /chat/messages/:id/star`, `GET /chat/starred` | Add, remove, and read personal starred messages. |
| `GET /chat/search?q=…&type=…` | Search accessible messages, with optional type filtering. Browser-decrypted search is limited to client-loaded messages. |
| `GET /chat/calls` | Read the caller's recent direct call history. |
| `GET /chat/rtc-config` | Get configured ICE servers for WebRTC. |
| `GET /chat/conversations/:id/group-call` | Read current live call status as a group member. |

See the [chat controller](../../server/src/chat/chat.controller.ts), [message DTO](../../server/src/chat/dto/message.dto.ts), and [group rules](../../server/src/chat/chat.service.ts) for validation and role checks.

## Encryption, uploads, and push

| Method and path | Input and result |
| --- | --- |
| `PUT /encryption/keys/me`, `GET /encryption/keys/:userId` | Register `{ publicKey }` as a Base64 P-256 public key or fetch a user's public key. |
| `GET /chat/conversations/:id/encryption` | Fetch group setup state, including the active key epoch and membership revision. |
| `PUT /chat/conversations/:id/encryption` | Install a group key with `{ epoch, revision, envelopes }`. Each envelope contains `userId`, `encryptedContent`, `iv`, and `tag`. |
| `GET /chat/conversations/:id/encryption/:epoch` | Fetch the caller's wrapped key for that epoch. |
| `POST /uploads` | Send one multipart field named `file`, up to 50 MiB. Returns `{ url, filename, mimetype }`. Add `avatar=true` to process a profile image. Storage encryption defaults on and can be disabled by the caller with `encrypt=false`. |
| `GET /uploads/:filename`, `GET /uploads/:filename/metadata` | Read accessible file bytes or metadata. The API decrypts files encrypted at rest and serves downloads as private responses. |
| `DELETE /uploads/:filename` | Delete an upload you own. |
| `GET /notifications/vapid-public-key` | Public. Read `{ publicKey }`, empty when push is unavailable. |
| `POST /notifications/subscribe` | Send `{ subscription: { endpoint, keys: { p256dh, auth } } }`. |

Encrypted text uses the same message route and adds `isEncrypted`, `encryptedContent`, `encryptionIv`, `encryptionTag`, and `encryptionAlgorithm`. Include `encryptionEpoch` for encrypted group text. See the [browser sender](../../client/src/store/useChatStore.ts) and [security guide](../security/README.md) for the encryption flow.

## Moderation

| Method and path | Access and behavior |
| --- | --- |
| `POST /moderation/reports` | Signed-in users can file reports. |
| `GET /moderation/reports`, `GET /moderation/reports/user/:userId`, `PATCH /moderation/reports/:id/status` | Moderator or admin. List reports, read reports for a user, or update report status. Listing supports `status`, `limit`, and `skip`. |
| `POST /moderation/bans`, `DELETE /moderation/bans/user/:userId` | Admin. Ban or unban an account. |
| `GET /moderation/bans/user/:userId` | Moderator or admin. Read a user's active ban. |
| `GET /moderation/bans/check/:userId` | Signed-in users can check ban status. |
| `POST /moderation/mutes`, `DELETE /moderation/mutes/user/:userId` | Moderator or admin. Apply or remove a mute. |
| `GET /moderation/mutes/check/:userId` | Signed-in users can check for a mute, optionally within `conversationId`. |
| `GET /moderation/stats` | Moderator or admin. Read moderation statistics. |

See the [moderation controller](../../server/src/moderation/moderation.controller.ts) and [request DTOs](../../server/src/moderation/dto).

## Socket.IO

Send the JWT in the client connection's `auth.token`. The server authenticates the connection, associates it with the device session, and publishes conversation events to current members. See the [gateway](../../server/src/chat/chat.gateway.ts) and [group call service](../../server/src/chat/group-call.service.ts) for full signaling payloads.

| Client event | Purpose |
| --- | --- |
| `sendMessage` | Alternative to HTTP message send. Same message fields. Acknowledges with `{ message }` or `{ error }`. |
| `markAsRead` | Send `{ messageId }`. |
| `typing`, `stopTyping` | Send `{ conversationId }`. |
| `callUser` | Direct call offer. Send `{ callId, userToCall, signalData, type? }`. |
| `callRinging`, `callConnected`, `endCall` | Direct call lifecycle events with `{ callId }`. |
| `answerCall` | Direct call answer with `{ callId, signal }`. |
| `groupCallJoin` | Start or join a live group call using `{ conversationId, type, requestId, callId? }`. Acknowledges with `{ room, peerId }` or `{ error }`. |
| `groupCallCancel`, `groupCallLeave` | Cancel a join request with `requestId` or leave using `callId`. |
| `groupCallSignal`, `groupCallMedia`, `groupCallConnected` | Relay WebRTC descriptions or ICE candidates, broadcast media status, and confirm connectivity. |

| Server event | Purpose |
| --- | --- |
| `newMessage`, `messageEdited`, `messageDeleted`, `messageReacted`, `pollUpdated` | Update the local message or poll state. |
| `messageRead`, `userTyping`, `userStoppedTyping`, `statusChanged` | Update receipts, typing, or presence. |
| `conversationChanged` | Refresh conversation metadata or preferences. |
| `sessionRevoked` | Session access was revoked. |
| `incomingCall`, `callRinging`, `callAccepted`, `callEnded` | Direct call signaling and lifecycle updates. |
| `groupCallChanged`, `groupCallSignal`, `groupCallMedia`, `groupCallRemoved` | Group room, signaling, media state, and membership updates. |
| `callActivity` | Add a finished call entry to the conversation timeline. |

## Errors

REST errors typically contain `statusCode` and `message`. Validation messages can be an array. Handle HTTP 400 for invalid input, 401 for an invalid or revoked session, 403 for forbidden actions, 404 for unavailable resources, 409 for conflicts, and 429 for rate limits. Socket acknowledgments and gateway exceptions are separate from HTTP error responses.
