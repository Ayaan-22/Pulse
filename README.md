# Pulse

Pulse is a real-time chat app with direct and group conversations, read receipts, reactions, replies, voice notes, file sharing, and peer-to-peer voice and video calls. The React client uses a responsive inbox. The NestJS API stores accounts, sessions, and conversation history in MongoDB. Socket.IO delivers live updates to conversation members.

## Run locally

Use Node.js 22 and a running MongoDB instance. Redis is optional for a single API process.

1. Install the locked dependencies.

   ~~~sh
   npm ci --prefix server
   npm ci --prefix client
   ~~~

2. Copy [server/.env.example](server/.env.example) to `server/.env` if you do not already have one. Generate a value for `JWT_SECRET`.

   ~~~sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ~~~

3. Start the API and client in separate terminals from the repository root.

   ~~~sh
   npm run start:local --prefix server
   npm run dev:local --prefix client
   ~~~

4. Open [Pulse on port 5204](http://localhost:5204). This mode uses the local `pulse` database and an [API on port 3204](http://localhost:3204/api/health). It loads the local connection settings from `server/config/local.env` and the existing secret from `server/.env`.

Use `npm run start:dev --prefix server` and `npm run dev --prefix client` for the regular 3000/5173 development setup with the MongoDB URI configured in `server/.env`. Set `CLIENT_URL` to the actual browser origin. Set `PULSE_API_TARGET` in the Vite terminal when changing the API port. For a separately hosted API, set `VITE_API_URL` before building the client.

### Docker Compose

Set `JWT_SECRET` in your shell or repository-root `.env`, then run `docker compose up --build`. Open [Pulse on port 8080](http://localhost:8080). Compose runs the frontend, API, and MongoDB and persists MongoDB data and uploads in named volumes. To run MongoDB for local development, use `docker compose up -d mongo`.

Set a stable `MEDIA_ENCRYPTION_KEY` before storing attachments on a deployment. Local development derives the attachment key from `JWT_SECRET` when a separate media key is absent. Existing uploads require the same key that encrypted them, including older files encrypted with a process-generated key.

### Free demo deployment

The [Render Blueprint](render.yaml) defines a static client and API. To deploy it, first create a MongoDB Atlas M0 cluster in Singapore and a database user for Pulse. Then create a Blueprint in Render from this repository's `main` branch and provide the Atlas connection string for `MONGO_URI`. The Blueprint generates `JWT_SECRET` and `MEDIA_ENCRYPTION_KEY` and connects the client and API URLs automatically. In Atlas Network Access, allow the outbound IP ranges shown for the Render API service in its **Connect → Outbound** panel.

This setup is for demos. Render's free API sleeps after 15 minutes without traffic, and its temporary filesystem loses uploaded media on restarts, sleep, or redeploy. Chat data stays in Atlas. Atlas M0 has a 512 MB storage cap; arrange a separate backup before storing data you need to keep.

## Implementation review

| Area | Current behavior |
| --- | --- |
| Accounts and privacy | Bcrypt passwords, hashed refresh credentials, per-device session revocation, invisible mode, private read receipts, and 24-hour status. |
| Inbox | Personal folders, pinned and archived conversations, per-chat push mute, paged history, search jumps, and a shared-media gallery. |
| Group tools | Group settings, member roles, polls, admin announcements, and optional disappearing messages. |
| Text encryption | Direct chats use client-side P-256 key agreement and AES-GCM when both users have registered keys. A group admin can enable encrypted text after every member has registered a key. A membership change replaces the key for future text. Members can export a passphrase-encrypted backup and restore it on another browser. |
| Encryption scope | Existing plaintext history keeps its original format. Encrypted text is searchable in the decrypted messages loaded in the browser. Polls are stored separately from encrypted text. Attachments use server-side encryption at rest by default. Key distribution uses the service’s registered public-key directory. |
| Calls | Direct and group voice and video calls. Groups can have up to six people in a call, with a join banner and finished call entries in the group chat. Direct calls also have recent call history and screen sharing. Set `RTC_ICE_SERVERS` for your deployment’s STUN/TURN servers. |
| Optional services | Google and GitHub sign-in require provider credentials and matching callback URLs. Web push requires VAPID keys and a supported push service. |

[The API and design notes](docs/README.md) include earlier roadmap and specification material. Some of those features remain prototypes or planned work.

Live group calls use one API process and peer-to-peer media. Finished calls are saved in MongoDB and appear in the conversation history.

## Checks

~~~sh
npm run lint --prefix server
npm run lint --prefix client
npm run build --prefix server
npm run build --prefix client
npm test --prefix server -- --runInBand
npm run test:run --prefix client
npm run test:e2e --prefix server -- --runInBand
~~~

The end-to-end suite uses a temporary database on local MongoDB. Set `TEST_MONGO_URI` to use a different MongoDB server. The suite creates and removes its own database and upload directory. Its npm script enables Node's VM modules so the MongoDB driver can load its OS adapter inside Jest.

[MIT License](LICENSE)
