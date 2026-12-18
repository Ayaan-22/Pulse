import { useEffect } from "react";
import { LoaderCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";
import api, { errorMessage } from "../../lib/api";
import toast from "react-hot-toast";

type OAuthResult = {
  access_token: string;
  refresh_token: string;
  user: Parameters<ReturnType<typeof useAuthStore.getState>["login"]>[2];
};
let exchange: { code: string; result: Promise<OAuthResult> } | undefined;

export default function OAuthCallback() {
  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);
  useEffect(() => {
    const code = new URLSearchParams(window.location.hash.slice(1)).get("code");
    const error = new URLSearchParams(window.location.search).get("error");
    const failed = (message: string) => {
      toast.error(message, { id: "oauth-error" });
      navigate("/login", { replace: true });
    };
    if (!code) {
      failed(error || "Sign-in request expired. Try again.");
      return;
    }
    if (exchange?.code !== code) {
      exchange = {
        code,
        result: api
          .post<OAuthResult>("/auth/oauth/exchange", { code })
          .then(({ data }) => data),
      };
    }
    let active = true;
    void exchange.result
      .then((result) => {
        if (!active) return;
        login(result.access_token, result.refresh_token, result.user);
        toast.success("Logged in successfully");
        navigate("/", { replace: true });
      })
      .catch((error: unknown) => {
        if (active) failed(errorMessage(error, "Sign-in failed. Try again."));
      });
    return () => {
      active = false;
    };
  }, [login, navigate]);
  return (
    <div className="pulse-loading" role="status">
      <div>
        <LoaderCircle className="pulse-spinner" size={24} aria-hidden="true" />
        <span>Completing sign-in…</span>
      </div>
    </div>
  );
}
