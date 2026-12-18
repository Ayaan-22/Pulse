import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";
import api, { apiBase, waitForAuthApi } from "../../lib/api";
import { Button } from "../../components/ui/Button";
import { Input, PasswordInput } from "../../components/ui/Input";
import AuthLayout from "./AuthLayout";
import AuthSubmitButton from "./AuthSubmitButton";
import { useAuthSubmission } from "./useAuthSubmission";
import toast from "react-hot-toast";

const schema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(6, "Enter at least 6 characters"),
});
type LoginForm = z.infer<typeof schema>;

export default function Login() {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const [params, setParams] = useSearchParams();
  const submit = useAuthSubmission("login");
  const [providers, setProviders] = useState<string[]>([]);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({ resolver: zodResolver(schema) });

  useEffect(() => {
    const message = params.get("error");
    if (!message) return;
    toast.error(message, { id: "oauth-error" });
    const next = new URLSearchParams(params);
    next.delete("error");
    setParams(next, { replace: true });
  }, [params, setParams]);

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

  if (isAuthenticated) return <Navigate to="/" replace />;
  return (
    <AuthLayout>
      <h1>Sign in to Pulse</h1>
      <p>Pick up your conversations where you left off.</p>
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
        <AuthSubmitButton busy={isSubmitting} label="Sign in" busyLabel="Signing in…" />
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
