import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import api, {
  AUTH_TIMEOUT_MS,
  AUTH_UNAVAILABLE_MESSAGE,
  errorMessage,
  waitForAuthApi,
} from "../../lib/api";
import { useAuthStore, type User } from "../../store/useAuthStore";

const messages = {
  login: {
    pending: "Signing in…",
    success: "Logged in successfully",
    failure: "Could not sign in. Try again.",
  },
  register: {
    pending: "Creating account…",
    success: "Account created successfully",
    failure: "Could not create your account. Try again.",
  },
};

type AuthResult = {
  access_token: string;
  refresh_token: string;
  user: User;
};

export function useAuthSubmission(action: keyof typeof messages) {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  const active = useRef<{ controller: AbortController; id: string } | null>(null);

  useEffect(() => () => {
    active.current?.controller.abort();
    if (active.current) toast.dismiss(active.current.id);
  }, []);

  return async (form: { email: string; password: string; username?: string }) => {
    if (active.current) return;
    const controller = new AbortController();
    const id = toast.loading("Connecting to Pulse…");
    active.current = { controller, id };
    const deadline = Date.now() + AUTH_TIMEOUT_MS;
    const copy = messages[action];

    try {
      await waitForAuthApi();
      if (controller.signal.aborted) return;
      const remaining = deadline - Date.now();
      if (remaining <= 0) throw new Error(AUTH_UNAVAILABLE_MESSAGE);

      toast.loading(copy.pending, { id });
      const { data } = await api.post<AuthResult>(`/auth/${action}`, form, {
        signal: controller.signal,
        timeout: Math.min(api.defaults.timeout ?? remaining, remaining),
      });
      if (controller.signal.aborted) return;
      if (!data?.access_token || !data?.refresh_token || !data?.user?._id) {
        throw new Error(AUTH_UNAVAILABLE_MESSAGE);
      }

      active.current = null;
      login(data.access_token, data.refresh_token, data.user);
      toast.success(copy.success, { id });
      navigate("/", { replace: true });
    } catch (error) {
      if (!controller.signal.aborted) toast.error(errorMessage(error, copy.failure), { id });
    } finally {
      active.current = null;
    }
  };
}
