# Pulse Backend - Complete API Documentation

**Version:** 1.0  
**Base URL:** `http://localhost:3000/api`  
**WebSocket URL:** `ws://localhost:3000`

---

## Table of Contents

1. [Architecture Overview](#architecture-overview)
2. [Authentication](#authentication)
3. [Database Models](#database-models)
4. [REST API Endpoints](#rest-api-endpoints)
5. [WebSocket Events](#websocket-events)
6. [Error Handling](#error-handling)
7. [Security & Permissions](#security--permissions)
8. [Environment Variables](#environment-variables)

---

## Architecture Overview

### Tech Stack

- **Framework:** NestJS (Node.js)
- **Database:** MongoDB with Mongoose
- **Real-time:** Socket.IO
- **Authentication:** JWT + OAuth (Google, GitHub)
- **Encryption:** AES-256-GCM (E2EE), ECDH P-256 (Key Exchange)
- **File Storage:** Local filesystem with encryption

### Module Structure

```
server/src/
├── auth/          # Authentication (JWT, OAuth, Sessions)
├── users/         # User management
├── chat/          # Messaging, conversations, WebRTC signaling
├── encryption/    # E2EE key exchange
├── upload/        # Encrypted file storage
├── moderation/    # Reports, bans, mutes, spam detection
└── notifications/ # Push notifications (basic)
```

---

## Authentication

### Authentication Flow

#### Email/Password Registration

```http
POST /api/auth/register
Content-Type: application/json

{
  "username": "string (required)",
  "email": "string (required, unique)",
  "password": "string (required, min 6 chars)"
}

Response 201:
{
  "access_token": "string (JWT, expires 15min)",
  "refresh_token": "string (expires 30 days)",
  "user": {
    "_id": "string",
    "username": "string",
    "email": "string",
    "avatarUrl": "string?",
    "bio": "string?",
    "isOnline": false,
    "isAdmin": false,
    "isModerator": false,
    "createdAt": "ISO date",
    "updatedAt": "ISO date"
  }
}
```

#### Email/Password Login

```http
POST /api/auth/login
Content-Type: application/json

{
  "email": "string",
  "password": "string"
}

Response 200: (same as register)
Response 401: { "message": "Invalid credentials" }
```

#### OAuth (Google/GitHub)

`GET /api/auth/providers` lists configured providers. Start sign-in at `GET /api/auth/google` or `GET /api/auth/github`. The corresponding callback validates the browser's OAuth state cookie and redirects to `CLIENT_URL/auth/callback#code=…`.

Exchange the one-time code with `POST /api/auth/oauth/exchange` and a JSON body containing `code`. The response uses the same account and token fields as password login. The code expires after two minutes.

#### Refresh Token

```http
POST /api/auth/refresh
Content-Type: application/json

{
  "refresh_token": "string"
}

Response 200:
{
  "access_token": "string (new JWT)"
}

Response 401: { "message": "Invalid or expired refresh token" }
```

#### Logout

```http
POST /api/auth/logout
Authorization: Bearer {access_token}

Response 200: { "message": "Logged out successfully" }
```

#### Logout All Sessions

```http
POST /api/auth/logout-all
Authorization: Bearer {access_token}

Response 200: { "message": "All sessions revoked successfully" }
```

#### Get Active Sessions

```http
GET /api/auth/sessions
Authorization: Bearer {access_token}

Response 200:
[
  {
    "_id": "string",
    "ipAddress": "string",
    "userAgent": "string",
    "createdAt": "ISO date",
    "expiresAt": "ISO date"
  }
]
```

### JWT Payload Structure

```json
{
  "username": "string",
  "email": "string",
  "sub": "userId",
  "sessionId": "string",
  "iat": 1234567890,
  "exp": 1234567890
}
```

### Authorization Header

All protected endpoints require:

```
Authorization: Bearer {access_token}
```

---

## Database Models

### User Schema

```typescript
{
  _id: ObjectId,
  username: string (unique, required),
  email: string (unique, required),
  passwordHash: string (required),
  avatarUrl?: string,
  bio?: string,
  status?: string,
  isOnline: boolean (default: false),
  lastSeen?: Date,
  fcmToken?: string,
  pushSubscription?: string,
  publicKey?: string,  // E2EE public key
  isAdmin: boolean (default: false),
  isModerator: boolean (default: false),
  isInvisible: boolean (default: false),
  chatLockPin?: string,
  temporaryStatus?: {
    message: string,
    expiresAt: Date
  },
  createdAt: Date,
  updatedAt: Date
}
```

### Conversation Schema

```typescript
{
  _id: ObjectId,
  type: 'private' | 'group',
  participants: ObjectId[] (User refs),
  name?: string,  // For groups
  groupImage?: string,
  lastMessageId?: ObjectId (Message ref),
  pinnedMessageId?: ObjectId (Message ref),
  admins?: ObjectId[] (User refs),
  isEncrypted: boolean (default: false),
  groupKeys?: Map<string, string>,  // userId -> encryptedKey
  selfDestructTimer?: number,
  antiForwarding?: boolean,
  createdAt: Date,
  updatedAt: Date
}
```

### Message Schema

```typescript
{
  _id: ObjectId,
  conversationId: ObjectId (required),
  senderId: ObjectId (required),
  content: string (required),

  // E2EE fields
  isEncrypted: boolean (default: false),
  encryptedContent?: string,
  encryptionIv?: string,
  encryptionTag?: string,
  encryptionAlgorithm?: string,

  type: 'text' | 'image' | 'video' | 'audio' | 'file',
  mediaUrl?: string,
  readBy: ObjectId[],
  replyTo?: ObjectId (Message ref),
  reactions: [{
    userId: ObjectId,
    emoji: string,
    createdAt: Date
  }],
  editedAt?: Date,
  deletedAt?: Date,
  starredBy: ObjectId[],
  expiresAt?: Date,
  isIncognito: boolean (default: false),
  createdAt: Date,
  updatedAt: Date
}
```

### Report Schema

```typescript
{
  _id: ObjectId,
  reportedBy: ObjectId (User ref),
  reportedUser: ObjectId (User ref),
  type: 'spam' | 'harassment' | 'inappropriate' | 'impersonation' | 'other',
  reason: string (10-1000 chars),
  status: 'pending' | 'reviewing' | 'resolved' | 'dismissed',
  severity: number (0-10),
  reviewedBy?: ObjectId (User ref),
  reviewNotes?: string,
  createdAt: Date,
  updatedAt: Date
}
```

### Ban Schema

```typescript
{
  _id: ObjectId,
  userId: ObjectId (User ref),
  bannedBy: ObjectId (User ref),
  reason: string,
  expiresAt?: Date,  // null = permanent
  isActive: boolean,
  revokedAt?: Date,
  revokedBy?: ObjectId,
  createdAt: Date
}
```

### Mute Schema

```typescript
{
  _id: ObjectId,
  userId: ObjectId (User ref),
  mutedBy: ObjectId (User ref),
  conversationId?: ObjectId,  // null = global mute
  expiresAt?: Date,
  isActive: boolean,
  createdAt: Date
}
```

---

## REST API Endpoints

### Users

#### Search Users

```http
GET /api/users/search?q={query}

Response 200:
[
  {
    "_id": "string",
    "username": "string",
    "email": "string",
    "avatarUrl": "string?"
  }
]
```

#### Get Current User

```http
GET /api/users/me
Authorization: Bearer {token}

Response 200: (User object without passwordHash)
```

#### Update Profile

```http
PATCH /api/users/me
Authorization: Bearer {token}
Content-Type: application/json

{
  "username"?: "string",
  "bio"?: "string",
  "avatarUrl"?: "string",
  "status"?: "string"
}

Response 200: (Updated user object)
```

#### Get Public Profile

```http
GET /api/users/{userId}
Authorization: Bearer {token}

Response 200: (User object, respects privacy settings)
```

#### Update Privacy Settings

```http
PATCH /api/users/me/privacy
Authorization: Bearer {token}

{
  "isInvisible"?: boolean,
  "chatLockPin"?: "string (hashed)"
}

Response 200: (Updated user)
```

### Conversations

#### Create Conversation

```http
POST /api/chat/conversations
Authorization: Bearer {token}

{
  "type": "private" | "group",
  "participants": ["userId1", "userId2"],  // For private, 2 users
  "name"?: "string",  // Required for groups
  "groupImage"?: "string"
}

Response 201: (Conversation object)
```

#### Get User Conversations

```http
GET /api/chat/conversations
Authorization: Bearer {token}

Response 200:
[
  {
    ...Conversation,
    "participants": [User objects],
    "lastMessage": Message object?
  }
]
```

#### Get Single Conversation

```http
GET /api/chat/conversations/{conversationId}
Authorization: Bearer {token}

Response 200: (Conversation with populated participants)
Response 403: { "message": "Not a participant" }
```

#### Update Conversation

```http
PATCH /api/chat/conversations/{conversationId}
Authorization: Bearer {token}

{
  "name"?: "string",
  "groupImage"?: "string"
}

Response 200: (Updated conversation)
Response 403: "Only admins can update"
```

#### Add Member (Group)

```http
POST /api/chat/conversations/{conversationId}/members
Authorization: Bearer {token}

{
  "userId": "string"
}

Response 200: (Updated conversation)
Response 403: "Only admins can add members"
```

#### Remove Member (Group)

```http
DELETE /api/chat/conversations/{conversationId}/members/{userId}
Authorization: Bearer {token}

Response 200: (Updated conversation)
Response 403: "Only admins can remove members"
```

#### Set Member Role

```http
PATCH /api/chat/conversations/{conversationId}/members/{userId}/role
Authorization: Bearer {token}

{
  "isAdmin": boolean
}

Response 200: (Updated conversation)
```

#### Pin Message

```http
PATCH /api/chat/conversations/{conversationId}/pin
Authorization: Bearer {token}

{
  "messageId": "string" | null  // null to unpin
}

Response 200: (Updated conversation)
```

### Messages

#### Send Message

`POST /api/chat/messages` accepts `conversationId`, `type`, `content`, and optional `replyTo`. The API derives the sender from the authenticated session. For encrypted direct text, also include `isEncrypted: true`, `encryptedContent`, `encryptionIv`, `encryptionTag`, and `encryptionAlgorithm`. Use the URL returned by the upload endpoint when attaching a local file.

#### Get Messages

```http
GET /api/chat/messages/{conversationId}
Authorization: Bearer {token}

Response 200: [Message objects, sorted by createdAt desc]
```

#### Edit Message

```http
PATCH /api/chat/messages/{messageId}
Authorization: Bearer {token}

{
  "content": "string"
}

Response 200: (Updated message)
Response 403: "Can only edit own messages" or "Edit time expired (15min)"
```

#### Delete Message

```http
DELETE /api/chat/messages/{messageId}
Authorization: Bearer {token}

Response 200: (Message with deletedAt set)
Response 403: "Can only delete own messages" or "Delete time expired (15min)"
```

#### React to Message

```http
POST /api/chat/messages/{messageId}/react
Authorization: Bearer {token}

{
  "emoji": "string (e.g., ❤️)"
}

Response 200: (Updated message with reactions)
```

#### Forward Message

```http
POST /api/chat/messages/{messageId}/forward
Authorization: Bearer {token}

{
  "conversationId": "string"
}

Response 201: (New message in target conversation)
```

#### Star Message

```http
POST /api/chat/messages/{messageId}/star
Authorization: Bearer {token}

Response 200: (Updated message)
```

#### Unstar Message

```http
DELETE /api/chat/messages/{messageId}/star
Authorization: Bearer {token}

Response 200: (Updated message)
```

#### Get Starred Messages

```http
GET /api/chat/starred
Authorization: Bearer {token}

Response 200: [Starred messages]
```

#### Search Messages

```http
GET /api/chat/search?q={query}&type={text|image|video|audio|file}
Authorization: Bearer {token}

Response 200: [Matching messages]
```

### File Upload

#### Upload File

```http
POST /api/uploads?encrypt=true
Authorization: Bearer {token}
Content-Type: multipart/form-data

file: (binary)

Response 200:
{
  "filename": "string (UUID)",
  "url": "/uploads/{filename}",
  "originalName": "string",
  "mimetype": "string",
  "size": number,
  "isEncrypted": boolean
}

Max file size: 50MB
```

#### Get File

Fetch the file with a bearer token. Access is limited to the uploader or an authorized recipient. The response uses an attachment disposition.

```http
GET /api/uploads/{filename}
Authorization: Bearer {token}

Response 200: (Binary file data with appropriate Content-Type)
Response 404: { "message": "File not found" }
```

#### Delete File

```http
DELETE /api/uploads/{filename}
Authorization: Bearer {token}

Response 200: { "message": "File deleted successfully" }
Response 403: "Not file owner"
```

#### Get File Metadata

```http
GET /api/uploads/{filename}/metadata
Authorization: Bearer {token}

Response 200:
{
  "filename": "string",
  "originalName": "string",
  "mimetype": "string",
  "size": number,
  "isEncrypted": boolean,
  "uploadedAt": "ISO date"
}
```

### Encryption

- `PUT /api/encryption/keys/me` registers the authenticated account's public key. The JSON body contains `publicKey`, a Base64-encoded uncompressed P-256 key. A different key on an account that already registered one returns 409.
- `GET /api/encryption/keys/:userId` returns `{ "publicKey": string | null }`. Use `me` to request the current user's key.
- The browser keeps the private key and derives a shared key for direct text. When a direct conversation begins using encryption, the API requires encrypted text for future sends.

### Moderation

#### Create Report

```http
POST /api/moderation/reports
Authorization: Bearer {token}

{
  "reportedUserId": "string",
  "type": "spam" | "harassment" | "inappropriate" | "impersonation" | "other",
  "reason": "string (10-1000 chars)"
}

Response 201: (Report object)
```

#### Get All Reports (Moderator/Admin)

```http
GET /api/moderation/reports?status={pending|reviewing|resolved|dismissed}&limit=50&skip=0
Authorization: Bearer {token}

Response 200: [Report objects]
Response 403: "Requires moderator role"
```

#### Update Report Status (Moderator/Admin)

```http
PATCH /api/moderation/reports/{reportId}/status
Authorization: Bearer {token}

{
  "status": "reviewing" | "resolved" | "dismissed",
  "notes"?: "string"
}

Response 200: (Updated report)
```

#### Ban User (Admin)

```http
POST /api/moderation/bans
Authorization: Bearer {token}

{
  "userId": "string",
  "reason": "string",
  "expiresAt"?: "ISO date"  // null = permanent
}

Response 201: (Ban object)
```

#### Unban User (Admin)

```http
DELETE /api/moderation/bans/user/{userId}
Authorization: Bearer {token}

Response 200: { "message": "User unbanned successfully" }
```

#### Check Ban Status

```http
GET /api/moderation/bans/check/{userId}
Authorization: Bearer {token}

Response 200: { "isBanned": boolean }
```

#### Mute User

```http
POST /api/moderation/mutes
Authorization: Bearer {token}

{
  "userId": "string",
  "conversationId"?: "string",  // null = global mute
  "expiresAt"?: "ISO date"
}

Response 201: (Mute object)
```

#### Unmute User

```http
DELETE /api/moderation/mutes/user/{userId}?conversationId={id}
Authorization: Bearer {token}

Response 200: { "message": "User unmuted successfully" }
```

#### Get Moderation Stats (Moderator/Admin)

```http
GET /api/moderation/stats
Authorization: Bearer {token}

Response 200:
{
  "pendingReports": number,
  "activeBans": number,
  "totalReports": number,
  "resolvedReports": number
}
```

---

## Inbox, group tools, and call history

| Route | Purpose |
| --- | --- |
| `DELETE /api/auth/sessions/:id` | Revoke one session owned by the signed-in account. |
| `PATCH /api/users/me/privacy` | Update `isInvisible`, `hideLastSeen`, `showReadReceipts`, or temporary status. |
| `PATCH /api/chat/conversations/:id/preferences` | Set personal `pinned`, `archived`, `muted`, or `folder` values. |
| `GET /api/chat/messages/:conversationId` | Get up to 50 entries by default. Set `includeCalls=true` to include finished direct calls with `kind: "call"`. Use `before` for older entries or `at` to open a window around a message. |
| `GET /api/chat/conversations/:id/attachments` | List up to 24 attachment messages. Pass the last ID as `before` to continue. |
| `POST /api/chat/conversations/:id/polls` | Post a group poll with a `question`, two to six `options`, and optional `multiple`. |
| `PUT /api/chat/messages/:id/poll-vote` | Replace the current account’s selection with an array of zero-based `options`. |
| `POST /api/chat/conversations/:id/announcements` | Post an admin announcement in a group with plaintext text. For encrypted text, use the message endpoint with `announcement: true`. |
| `GET /api/chat/conversations/:id/encryption` | Read the current membership revision and registered public keys for group encryption. |
| `PUT /api/chat/conversations/:id/encryption` | Install an epoch containing one encrypted key envelope for each current member. |
| `GET /api/chat/conversations/:id/encryption/:epoch` | Fetch the signed-in member’s key envelope for an epoch. |
| `GET /api/chat/calls` | List the signed-in user’s latest 50 call records. |
| `GET /api/chat/rtc-config` | Return the deployment’s ICE server configuration, when configured. |

## WebSocket Events

Connect Socket.IO with the JWT in `auth.token`. The server joins an authenticated socket to its account and session rooms. Live message events go to current conversation members.

### Client events

| Event | Body |
| --- | --- |
| `sendMessage` | The same body as `POST /api/chat/messages`. The acknowledgement is `{ message }` or `{ error }`. |
| `markAsRead` | `{ messageId }` |
| `typing`, `stopTyping` | `{ conversationId }` |
| `callUser` | `{ callId, userToCall, signalData, type }`, where `type` is `voice` or `video`. |
| `callRinging` | `{ callId }` from the recipient’s browser after it receives the incoming call. |
| `answerCall` | `{ callId, signal }` |
| `callConnected` | `{ callId }` from a participant once WebRTC connects. |
| `endCall` | `{ callId }` |

### Server events

| Event | Body |
| --- | --- |
| `newMessage` | Saved message. |
| `messageRead` | `{ messageId, conversationId, userId }` |
| `messageEdited` | `{ _id, content, editedAt }` |
| `messageReacted` | `{ _id, reactions }` |
| `messageDeleted` | `{ messageId, deletedAt }` |
| `userTyping`, `userStoppedTyping` | `{ conversationId, userId, username }` |
| `conversationChanged` | Refresh the conversation list. |
| `statusChanged` | `{ userId, isOnline }` |
| `incomingCall` | `{ callId, from, name, signal, type }` |
| `callAccepted` | `{ callId, from, signal }` |
| `callEnded` | `{ callId, status }` |
| `callRinging` | `{ callId }` to the caller after the recipient confirms receipt. |
| `callActivity` | Finished call entry sent to both participants, with conversation, outcome, timestamp, and duration when available. |
| `sessionRevoked` | Clears the revoked session. |
| `pollUpdated` | `{ _id, conversationId, poll }` |

## Error Handling

### HTTP Status Codes

- `200` - Success
- `201` - Created
- `400` - Bad Request (validation error)
- `401` - Unauthorized (invalid/missing token)
- `403` - Forbidden (insufficient permissions)
- `404` - Not Found
- `429` - Too Many Requests (rate limit: 100 req/min)
- `500` - Internal Server Error

### Error Response Format

```json
{
  "statusCode": 400,
  "message": "Validation failed" | "string" | ["error1", "error2"],
  "error": "Bad Request"
}
```

### Common Errors

**Authentication:**

- `401 Unauthorized` - Invalid or expired token
- `401 Invalid credentials` - Wrong email/password

**Messaging:**

- `403 Message flagged as spam` - Spam detection triggered
- `403 Message rate limit exceeded` - Sent >10 messages/min
- `403 Your account has been banned` - User is banned
- `403 You are muted in this conversation` - User is muted
- `403 Can only edit own messages` - Not message owner
- `403 Edit time expired` - >15 minutes since send

**Conversations:**

- `403 Not a participant` - User not in conversation
- `403 Only admins can...` - Admin-only action

**Files:**

- `403 Not file owner` - Cannot delete others' files
- `413 Payload Too Large` - File >50MB

---

## Security & Permissions

### Rate Limiting

- **Global:** 100 requests per minute per IP
- **Messages:** 10 messages per minute per user (spam protection)

### Message Validation

- **Spam Detection:** Checks for spam keywords, duplicate messages
- **Abuse Filtering:** Profanity, hate speech, threats detection
- **Content Sanitization:** XSS prevention

### Edit/Delete Time Limits

- Messages can be edited/deleted within **15 minutes** of sending
- After 15 minutes, returns `403 Edit/Delete time expired`

### Role-Based Access

- **User:** Basic messaging, reporting
- **Moderator:** View reports, update report status
- **Admin:** All moderator permissions + ban/unban users

### E2EE Implementation

- **Algorithm:** AES-256-GCM
- **Key Exchange:** ECDH P-256
- **Key Derivation:** PBKDF2-SHA256 (100k iterations)
- **Scope:** One-to-one conversations only (groups not encrypted)

### File Encryption

- Files encrypted at rest with AES-256-GCM
- Encryption key stored in `MEDIA_ENCRYPTION_KEY` env variable
- Only file owner can download/delete

---

## Environment Variables

### Required

```env
# Database
MONGODB_URI=mongodb://localhost:27017/chat-app

# JWT
JWT_SECRET=your_jwt_secret_here

# Client URL
CLIENT_URL=http://localhost:5173

# Media Encryption (32-byte base64)
MEDIA_ENCRYPTION_KEY=generate_with_crypto.randomBytes(32).toString('base64')
```

### Optional (OAuth)

```env
# Google OAuth
GOOGLE_CLIENT_ID=your_google_client_id
GOOGLE_CLIENT_SECRET=your_google_client_secret

# GitHub OAuth
GITHUB_CLIENT_ID=your_github_client_id
GITHUB_CLIENT_SECRET=your_github_client_secret
```

### Server Configuration

```env
PORT=3000
NODE_ENV=development
```

---

## Business Rules

### Conversations

1. Private conversations must have exactly 2 participants
2. Group conversations require a name
3. Only group admins can add/remove members, update settings
4. Creator of group is automatically an admin
5. Cannot remove the last admin from a group

### Messages

1. Deleted messages show as `[Message deleted]` but retain metadata
2. Edited messages show `editedAt` timestamp
3. Reactions are unique per user (can only react once with each emoji)
4. Forwarded messages create a new message (not a reference)
5. Starred messages are per-user (not shared)

### Moderation

1. Banned users cannot send messages or create conversations
2. Mutes can be conversation-specific or global
3. Reports require 10-1000 character reason
4. Duplicate reports (same reporter + reported user) are prevented
5. Spam score increases with each spam detection

### Encryption

1. E2EE only works for one-to-one conversations
2. Public keys must be exchanged before encrypted messaging
3. Server never sees plaintext of encrypted messages
4. Group messages are NOT encrypted (future enhancement)

---

## Example Workflows

### Complete Message Send Flow

1. User types message in UI
2. If E2EE enabled: Encrypt message client-side
3. Emit `sendMessage` via WebSocket
4. Server validates (spam, ban, mute checks)
5. Server saves to database
6. Server emits `newMessage` to conversation room
7. All participants receive message
8. Recipients decrypt if encrypted

### File Upload Flow

1. User selects file
2. POST to `/api/uploads?encrypt=true`
3. Server encrypts file, saves to disk
4. Server returns `{ filename, url }`
5. User sends message with `type: 'image'` and `mediaUrl: url`
6. Recipients GET `/api/uploads/{filename}` to view
7. Server decrypts and streams file

### Call Flow (WebRTC)

1. Caller emits `callUser` with offer signal
2. Server emits `incomingCall` to callee
3. Callee emits `answerCall` with answer signal
4. Server emits `callAccepted` to caller
5. ICE candidates travel with the offer and answer
6. Direct peer-to-peer connection established
7. Either party emits `endCall` to terminate

---

**End of Documentation**

For frontend implementation, use this document as the single source of truth. All endpoints, schemas, and events are production-ready and fully implemented.
