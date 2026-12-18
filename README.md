# Pulse

Pulse is a browser-based messaging app for private and group conversations. Send a voice note or file, organize your inbox, or switch to a live voice or video call from a chat.

## What you can do

| Area | Features |
| --- | --- |
| Messaging | Direct and group chats, live delivery, typing indicators, read receipts, replies, reactions, editing and deletion, forwarding, pinned and starred messages, and paged history. |
| Inbox | Search with jumps to messages, shared media, personal folders, pinned chats, archive, and per-chat push mute. |
| Groups | Invite and remove members, assign group admins, run polls, post announcements, and set disappearing-message timers or forwarding restrictions. |
| Media and calls | File and media sharing, voice recording and playback, direct voice and video with screen sharing, and group voice and video for up to six participants. |
| Personalization and privacy | Profiles and avatars, themes, emoji, stickers and GIFs, invisible presence, private read receipts, status, and device-session management. |
| Accounts and moderation | User reports and role-gated moderation tools, password sign-in, and optional Google and GitHub sign-in and browser push. |

## Run locally

Use Node.js 22 and a running MongoDB instance. Run these commands from the repository root.

```sh
npm ci --prefix server
npm ci --prefix client
```

Copy [server/.env.example](server/.env.example) to `server/.env` and set `JWT_SECRET` to a generated value.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Start the API and client in separate terminals.

```sh
npm run start:local --prefix server
npm run dev:local --prefix client
```

Open [Pulse](http://localhost:5204) and create an account. The API listens on port 3204 and exposes [a health check](http://localhost:3204/api/health). This mode uses MongoDB at `127.0.0.1:27017/pulse`. To try real-time messaging or calls, sign in with two accounts in separate browser profiles.

You can also set `JWT_SECRET` in a repository-root `.env` and start the full stack with `docker compose up --build`. Open [Pulse on port 8080](http://localhost:8080). See the [setup and deployment guide](docs/OPERATIONS.md) for configuration, the standard development ports, Docker data volumes, the Render demo, and checks.

## How it works

The React and Vite client uses a NestJS REST API and Socket.IO for live updates. MongoDB stores accounts, sessions, conversations, messages, and completed call records. WebRTC carries live call media between browsers, with TURN relay available through ICE configuration.

Pulse encrypts direct-chat text in the browser when both users have registered keys. Group admins can enable encrypted text for groups. Attachments use server-side encryption at rest by default. Read the [security model](docs/security/README.md) for key recovery, encryption coverage, and deployment boundaries.

## Documentation

- [Architecture and source map](docs/ARCHITECTURE.md)
- [Setup, deployment, and verification](docs/OPERATIONS.md)
- [REST and Socket.IO reference](docs/api/API_DOCUMENTATION.md)
- [Security, privacy, and optional OAuth](docs/security/README.md)
- [Documentation index and original project records](docs/README.md)

[MIT License](LICENSE)
