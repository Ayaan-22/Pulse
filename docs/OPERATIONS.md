# Setup and operations

The [quick start](../README.md#run-locally) uses Node.js 22, npm, and MongoDB. All commands below run from the repository root. Vite forwards both `/api` requests and `/socket.io` connections in local development.

| Mode | Client and proxy | API | Database |
| --- | --- | --- | --- |
| Standalone development | `npm run dev:local --prefix client`, port 5204 | `npm run start:local --prefix server`, port 3204 | `127.0.0.1:27017/pulse` by default |
| Standard development | `npm run dev --prefix client`, port 5173 by default | `npm run start:dev --prefix server`, port 3000 by default | `MONGO_URI` via `server/.env` |
| Docker Compose | nginx on host port 8080 | API container on internal port 3000 | MongoDB 8 container with a named volume |

Standalone mode sets its connection defaults in [server/config/local.env](../server/config/local.env) and also reads `server/.env` for secrets. If you start MongoDB through Docker for either development mode, use `docker compose up -d mongo`. If Vite moves to a different port, set `CLIENT_URL` to the origin you actually open and restart the API. If the API moves, set `PULSE_API_TARGET` in the Vite process environment and restart Vite.

## Configuration

Use the [API example](../server/.env.example) and [client example](../client/.env.example).

| Setting | Purpose |
| --- | --- |
| `MONGO_URI`, `JWT_SECRET` | API database and session signing. The API needs both values. |
| `PORT`, `CLIENT_URL` | API port and allowed browser origin. `CLIENT_URL` also controls OAuth redirects. Use an origin with no trailing slash. |
| `PULSE_API_TARGET` | Dev-only HTTP and WebSocket proxy target for Vite. |
| `VITE_API_URL` | Build-time API origin for a separately hosted client. Accepts an absolute origin or an absolute URL ending in `/api`. |
| `UPLOAD_DIR`, `MEDIA_ENCRYPTION_KEY` | Local path for file bytes and a stable 32-byte base64 encryption key. The API derives an attachment key from `JWT_SECRET` when the media key is empty. Keep the effective key paired with the corresponding file backups and metadata. |
| `REDIS_URL`, `REDIS_DISABLED` | Optional Socket.IO adapter configuration. Standalone mode disables Redis. |
| `TRUST_PROXY` | Set to `1` when the API receives traffic through a single trusted proxy hop, as in the supplied deployments. |
| `GOOGLE_*`, `GITHUB_*` | Optional provider credentials and callback URLs. See [OAuth setup](security/oauth/OAUTH_SETUP_GUIDE.md). |
| `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_PUSH_HOSTS` | Optional web push keys and allowed push endpoint hosts. Browsers need notification permission and service worker support. |
| `RTC_ICE_SERVERS` | Optional JSON array of WebRTC ICE server entries. Supply TURN for networks where direct peer connections fail. The authenticated `/api/chat/rtc-config` endpoint delivers this configuration to browsers. |
| `VITE_GIPHY_API_KEY` | Optional GIF search integration. Vite embeds this value in the client bundle. |

Generate an explicit media key before using a persistent deployment.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

## Docker Compose

1. Set `JWT_SECRET` in the shell or a repository-root `.env` file. Set `MEDIA_ENCRYPTION_KEY` there for persistent attachments.
2. Run `docker compose up --build` and open [Pulse](http://localhost:8080).
3. Check `docker compose ps` and open [the proxied health endpoint](http://localhost:8080/api/health).
4. Use `docker compose down` to stop the stack and keep data. Adding `-v` removes the MongoDB and upload volumes.

nginx serves the client and proxies the API and Socket.IO on the same origin. Change the allowed origin and OAuth callbacks if serving through a custom host. Use HTTPS for public deployments so browser features such as microphone access and Web Crypto can run in a secure context.

## Free Render demo

1. Create a MongoDB Atlas free cluster and a database user for Pulse.
2. Create a Render Blueprint from [render.yaml](../render.yaml), then supply the Atlas URI as `MONGO_URI`. The Blueprint injects the client and API URLs and generates the signing and media keys.
3. Allow the Render API service's outbound ranges in Atlas. Find them in the API service's **Connect → Outbound** panel. [Render outbound IP addresses](https://render.com/docs/outbound-ip-addresses)
4. Open the static client URL and check `/api/health` on the API service if the client cannot connect.

On the free plan, the API can spin down after 15 minutes without inbound traffic. Restarts, redeploys, and spin-downs erase local upload bytes. MongoDB retains the file metadata and conversation history, so a message can still reference a missing attachment after the API restarts. [Render free service limits](https://render.com/docs/free)

## Verification

The [CI workflow](../.github/workflows/ci.yml) checks both packages and runs the API integration suite against MongoDB.

```sh
npm run lint --prefix server
npm run lint --prefix client
npm run build --prefix server
npm run build --prefix client
npm test --prefix server -- --runInBand
npm run test:run --prefix client
npm run test:e2e --prefix server -- --runInBand
```

The end-to-end suite uses local MongoDB by default and creates and drops its own temporary database and upload directory. Set `TEST_MONGO_URI` to use another MongoDB server with permission to create and drop test databases.

For a browser smoke test, sign into two separate browser profiles, create a direct chat, exchange a text and a voice note, reload, and check history and read receipts. For calls, grant microphone and camera permissions and test both local and cross-network connectivity. For OAuth and push, test with the provider credentials, callback origins, and browser permissions configured for that environment.
