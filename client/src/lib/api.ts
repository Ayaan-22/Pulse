import axios, { isAxiosError, type InternalAxiosRequestConfig } from "axios";

const configuredApiUrl = import.meta.env.VITE_API_URL?.replace(/\/$/, "");
export const apiBase = configuredApiUrl
  ? configuredApiUrl.endsWith("/api")
    ? configuredApiUrl
    : configuredApiUrl + "/api"
  : "/api";
export const socketOrigin = new URL(apiBase, window.location.origin).origin;
type SessionRequest = InternalAxiosRequestConfig & {
  retried?: boolean;
  session?: string | null;
};
const api = axios.create({ baseURL: apiBase, timeout: 20000 });

export const AUTH_TIMEOUT_MS = 65_000;
export const AUTH_UNAVAILABLE_MESSAGE =
  "Pulse couldn't connect to the server. Please try again shortly.";

let authApiReady: Promise<void> | undefined;

export function waitForAuthApi() {
  if (authApiReady) return authApiReady;

  // A sleeping API can take longer than a normal request timeout to start.
  // Only retry health checks, since submitting credentials may create a session.
  authApiReady = (async () => {
    const deadline = Date.now() + AUTH_TIMEOUT_MS;
    while (Date.now() < deadline) {
      try {
        const { data } = await axios.get<{ status: string }>(
          apiBase + "/health",
          { timeout: Math.min(15_000, deadline - Date.now()) },
        );
        if (data?.status === "ok") return;
      } catch (error) {
        if (!isAxiosError(error)) throw error;
      }
      const remaining = deadline - Date.now();
      if (remaining > 0)
        await new Promise((resolve) =>
          setTimeout(resolve, Math.min(3000, remaining)),
        );
    }
    throw new Error(AUTH_UNAVAILABLE_MESSAGE);
  })().finally(() => {
    authApiReady = undefined;
  });
  return authApiReady;
}

export function errorMessage(error: unknown, fallback: string) {
  if (!isAxiosError(error))
    return error instanceof Error ? error.message : fallback;
  const message = error.response?.data?.message;
  if (Array.isArray(message)) return message.join(", ");
  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT")
    return "Pulse took too long to respond. Please try again.";
  if (!error.response)
    return "Could not reach Pulse. Check your connection and try again.";
  return typeof message === "string" ? message : fallback;
}

let refreshJob: Promise<string | null> | undefined;
export function refreshSession() {
  if (refreshJob) return refreshJob;
  const refreshToken = localStorage.getItem("refresh_token");
  if (!refreshToken) return Promise.resolve(null);

  refreshJob = axios
    .post<{ access_token: string }>(
      apiBase + "/auth/refresh",
      {
        refresh_token: refreshToken,
      },
      { timeout: 10000 },
    )
    .then(({ data }) => {
      if (localStorage.getItem("refresh_token") !== refreshToken) return null;
      localStorage.setItem("token", data.access_token);
      return data.access_token;
    })
    .catch((error: unknown) => {
      if (
        isAxiosError(error) &&
        error.response?.status === 401 &&
        localStorage.getItem("refresh_token") === refreshToken
      ) {
        localStorage.removeItem("token");
        localStorage.removeItem("refresh_token");
        window.dispatchEvent(new Event("pulse:session-expired"));
      }
      return null;
    })
    .finally(() => {
      refreshJob = undefined;
    });
  return refreshJob;
}

api.interceptors.request.use((config) => {
  const request = config as SessionRequest;
  request.session ??= localStorage.getItem("refresh_token");
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = "Bearer " + token;
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error: unknown) => {
    if (!isAxiosError(error)) throw error;
    const request = error.config as SessionRequest | undefined;
    if (
      error.response?.status !== 401 ||
      !request ||
      request.retried ||
      /^\/auth\/(login|register|refresh|oauth\/exchange)$/.test(
        request.url || "",
      )
    )
      throw error;
    if (request.session !== localStorage.getItem("refresh_token")) throw error;
    request.retried = true;
    const current = localStorage.getItem("token");
    const token =
      current && request.headers.Authorization !== "Bearer " + current
        ? current
        : await refreshSession();
    if (!token || request.session !== localStorage.getItem("refresh_token"))
      throw error;
    return api(request);
  },
);

export default api;
