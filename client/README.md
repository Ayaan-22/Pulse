# Pulse web client

The React, TypeScript, and Vite client provides the inbox, chat and call controls, profile and account settings, and moderation views. [App.tsx](src/App.tsx) defines the active routes. [ChatLayout.tsx](src/pages/chat/ChatLayout.tsx) renders the inbox, and [the chat store](src/store/useChatStore.ts) coordinates history, live events, and message sending.

From the repository root, use `npm ci --prefix client` and `npm run dev:local --prefix client` against the standalone API. Run the Vitest suite with `npm run test:run --prefix client` and build into `client/dist` with `npm run build --prefix client`.

See [setup and operations](../docs/OPERATIONS.md) for local ports, proxy configuration, and separate API hosting.
