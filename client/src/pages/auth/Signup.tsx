import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Link, Navigate } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";
import { Input, PasswordInput } from "../../components/ui/Input";
import AuthLayout from "./AuthLayout";
import AuthSubmitButton from "./AuthSubmitButton";
import { useAuthSubmission } from "./useAuthSubmission";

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
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const submit = useAuthSubmission("register");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<SignupForm>({ resolver: zodResolver(schema) });

  if (isAuthenticated) return <Navigate to="/" replace />;
  return (
    <AuthLayout>
      <h1>Create your account</h1>
      <p>Choose a username so people can find you.</p>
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
        <AuthSubmitButton busy={isSubmitting} label="Create account" busyLabel="Creating account…" />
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
