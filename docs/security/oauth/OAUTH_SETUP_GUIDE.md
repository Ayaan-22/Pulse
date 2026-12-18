# Google and GitHub sign-in

Pulse offers each provider independently. The sign-in page reads the configured providers from `GET /api/auth/providers` and displays their buttons.

## Register a provider application

- For Google, configure the consent settings and create a **Web application** OAuth client. Add the Pulse callback under authorized redirect URIs. If the app is in testing, add the accounts you plan to use as test users. [Google web server OAuth guide](https://developers.google.com/identity/protocols/oauth2/web-server)
- For GitHub, register an OAuth App. Set the homepage to the browser UI URL and register the Pulse GitHub callback. [Create a GitHub OAuth App](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app)

Use the browser-facing origin that serves `/api/auth/<provider>` for the callback. Vite and nginx proxy these endpoints on the client-facing port. A split deployment uses the API host.

| Mode | `CLIENT_URL` | Provider callback origin |
| --- | --- | --- |
| Standalone local | `http://localhost:5204` | `http://localhost:5204` |
| Standard local | `http://localhost:5173` | `http://localhost:5173` |
| Docker Compose | `http://localhost:8080` | `http://localhost:8080` |
| Split HTTPS deployment | `https://chat.example.com` | `https://api.example.com` |

Append `/api/auth/google/callback` for Google and `/api/auth/github/callback` for GitHub.

## Configure and verify

1. Set `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `GOOGLE_CALLBACK_URL` for Google. Set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and `GITHUB_CALLBACK_URL` for GitHub. Use [server/.env.example](../../../server/.env.example) for local development. For Compose, set variables in the repository-root `.env` or shell.
2. Set `CLIENT_URL` to the frontend origin. For a split deployment, build the client with `VITE_API_URL` pointing to the API host. Restart the API after changing provider credentials.
3. Open `/api/auth/providers` through the callback origin and check that the provider is listed. Complete sign-in from the login page and check that Pulse opens your inbox.
4. If a provider rejects the redirect, compare the registered and configured callback scheme, host, port, and path. If Pulse reports an expired request, start again from the sign-in button so the same host can set and read the state cookie.

Pulse validates provider state on callback and redirects to the frontend at `/auth/callback#code=…`. The browser exchanges that short-lived, single-use code at `POST /api/auth/oauth/exchange` to establish a device session. See the [API reference](../../api/API_DOCUMENTATION.md#service-authentication-and-accounts).
