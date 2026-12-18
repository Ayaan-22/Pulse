# Pulse API

The NestJS service exposes REST and Socket.IO. It uses MongoDB for application records and the upload directory for file bytes. [main.ts](src/main.ts) configures the server and [app.module.ts](src/app.module.ts) composes the modules.

From the repository root, run `npm ci --prefix server` and `npm run start:local --prefix server` after configuring MongoDB and `server/.env`. Use `npm test --prefix server -- --runInBand` for unit tests and `npm run test:e2e --prefix server -- --runInBand` for MongoDB-backed integration tests.

See the [API reference](../docs/api/API_DOCUMENTATION.md), [architecture](../docs/ARCHITECTURE.md), and [setup and operations](../docs/OPERATIONS.md).
