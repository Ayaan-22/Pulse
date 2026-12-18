import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";
import api, { errorMessage, waitForAuthApi } from "../../lib/api";
import { Input, PasswordInput } from "../../components/ui/Input";
import AuthLayout from "./AuthLayout";
import toast from "react-hot-toast";

const schema = z.object({
  username: z.string().trim().min(3, "Enter at least 3 characters").max(40),
  email: z.string().email("Enter a valid email address").max(254),
  password: z
    .string()
    .min(6, "Enter at least 6 characters")
    .refine(
      (value) => new TextEncoder().encode(value).length <= 72,
      "Use 72 bytes or fewer",
    ),
});
type SignupForm = z.infer<typeof schema>;

export default function Signup() {
  const { login, isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [connecting, setConnecting] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupForm>({ resolver: zodResolver(schema) });

  useEffect(() => {
    void waitForAuthApi().catch(() => {});
  }, []);

  const submit = async (form: SignupForm) => {
    try {
      setError("");
      setConnecting(true);
      await waitForAuthApi();
      setConnecting(false);
      const { data } = await api.post("/auth/register", form);
      login(data.access_token, data.refresh_token, data.user);
      toast.success("Account created successfully");
      navigate("/", { replace: true });
    } catch (error) {
      const message = errorMessage(error, "Could not create your account. Try again.");
      setError(message);
      toast.error(message);
    } finally {
      setConnecting(false);
    }
  };

  if (isAuthenticated) return <Navigate to="/" replace />;
  return (
    <AuthLayout>
      <h1>Create your account</h1>
      <p>Choose a username so people can find you.</p>
      {error && (
        <div
          role="alert"
          className="dui-alert dui-alert-error pulse-auth-error"
        >
          {error}
        </div>
      )}
      <form onSubmit={handleSubmit(submit)} className="space-y-4" noValidate>
        <div>
          <label htmlFor="signup-name">Username</label>
          <Input
            id="signup-name"
            autoComplete="nickname"
            maxLength={40}
            aria-invalid={Boolean(errors.username)}
            aria-describedby={errors.username ? "signup-name-error" : undefined}
            {...register("username")}
          />
          {errors.username && (
            <p
              id="signup-name-error"
              className="text-error text-xs mt-1"
              role="alert"
            >
              {errors.username.message}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="signup-email">Email</label>
          <Input
            id="signup-email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "signup-email-error" : undefined}
            {...register("email")}
            placeholder="you@example.com"
          />
          {errors.email && (
            <p
              id="signup-email-error"
              className="text-error text-xs mt-1"
              role="alert"
            >
              {errors.email.message}
            </p>
          )}
        </div>
        <div>
          <label htmlFor="signup-password">Password</label>
          <PasswordInput
            id="signup-password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby={
              errors.password ? "signup-password-error" : undefined
            }
            {...register("password")}
            placeholder="At least 6 characters"
          />
          {errors.password && (
            <p
              id="signup-password-error"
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
              : "Creating account…"
            : "Create account"}
        </button>
        {connecting && <p role="status">The server may need a moment to wake up.</p>}
      </form>
      <p className="pulse-auth-footer">
        Already have an account?{" "}
        <Link to="/login" className="pulse-text-button">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
