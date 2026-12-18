# OAuth integration status

Pulse supports Google and GitHub sign-in behind provider configuration. The API advertises enabled providers to the login page. A provider callback validates state using an HTTP-only cookie and issues a short-lived, single-use Pulse code. The browser exchanges the code for a device session.

Availability in a deployment depends on the provider registration, credentials, and callback origins. Use the [setup and verification steps](OAUTH_SETUP_GUIDE.md#configure-and-verify) for each environment.
