# OAuth quick reference

[OAuth setup](OAUTH_SETUP_GUIDE.md) lists the callback URLs for each environment and explains how to verify sign-in.

| Operation | Endpoint |
| --- | --- |
| List enabled providers | `GET /api/auth/providers` |
| Start sign-in | `GET /api/auth/google` or `GET /api/auth/github` |
| Receive provider callback | `GET /api/auth/google/callback` or `GET /api/auth/github/callback` |
| Exchange the one-time code for a Pulse session | `POST /api/auth/oauth/exchange` with `{ code }` |

The callback origin also serves the start endpoint so the browser can return the state cookie. After callback processing, `CLIENT_URL` determines the browser's destination.
