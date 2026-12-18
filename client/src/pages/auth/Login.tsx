import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";
import api, { apiBase, errorMessage, waitForAuthApi } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import { Input, PasswordInput } from "../../components/ui/Input";
import AuthLayout from "./AuthLayout";
import toast from "react-hot-toast";

const schema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Enter at least 6 characters"),
});
type LoginForm = z.infer<typeof schema>;

export default function Login() {
  const { login, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [error, setError] = useState("");
  const [connecting, setConnecting] = useState(false);
  const [providers, setProviders] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(schema) });

  useEffect(() => {
    const controller = new AbortController();
    void waitForAuthApi()
      .then(() =>
        api.get<string[]>("/auth/providers", { signal: controller.signal }),
      )
      .then(({ data }) => setProviders(data))
      .catch(() => {});
    return () => controller.abort();
  }, []);

  const submit = async (form: LoginForm) => {
    try {
      setError("");
      setConnecting(true);
      await waitForAuthApi();
      setConnecting(false);
      const { data } = await api.post("/auth/login", form);
      login(data.access_token, data.refresh_token, data.user);
      toast.success("Logged in successfully");
      navigate("/", { replace: true });
    } catch (error) {
      const message = errorMessage(error, "Could not sign in. Try again.");
      setError(message);
      toast.error(message);
    } finally {
      setConnecting(false);
    }
  };

  if (isAuthenticated) return <Navigate to="/" replace />;
  return (
    <AuthLayout>
      <h1>Sign in to Pulse</h1>
      <p>Pick up your conversations where you left off.</p>
      {(error || params.get("error")) && (
        <div
          role="alert"
          className="dui-alert dui-alert-error pulse-auth-error"
        >
          {error || params.get("error")}
        </div>
      )}
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="login-email">Email</label>
          <Input
            id="login-email"
            type="email"
            autoComplete="username"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "login-email-error" : undefined}
            {...register("email")}
            placeholder="you@example.com"
          />
          {errors.email && (
            <p
              id="login-email-error"
              className="text-error text-xs mt-1"
              role="alert"
            >
              {errors.email.message}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="login-password">Password</label>
          <PasswordInput
            id="login-password"
            autoComplete="current-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password ? "login-password-error" : undefined
            }
            {...register("password")}
          />
          {errors.password && (
            <p
              id="login-password-error"
              className="text-error text-xs mt-1"
              role="alert"
            >
              {errors.password.message}
            </p>
          )}
        </div>
        <button
          type="submit"
          className="dui-btn dui-btn-primary pulse-primary"
          disabled={isSubmitting}
        >
          {isSubmitting
            ? connecting
              ? "Connecting to Pulse…"
              : "Signing in…"
            : "Sign in"}
        </button>
        {connecting && <p role="status">The server may need a moment to wake up.</p>}
      </form>
      {providers.length > 0 && (
        <div className="pulse-auth-providers">
          {providers.map((provider) => (
            <Button key={provider} asChild variant="outline" className="flex-1">
              <a href={apiBase + "/auth/" + provider}>
                Continue with {provider === "google" ? "Google" : "GitHub"}
              </a>
            </Button>
          ))}
        </div>
      )}
      <p className="pulse-auth-footer">
        New to Pulse?{" "}
        <Link to="/signup" className="pulse-text-button">
          Create an account
        </Link>
      </p>
    </AuthLayout>
  );
}
