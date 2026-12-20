import { lazy, Suspense, useEffect } from "react";
import type { ReactNode } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import { LoaderCircle } from "lucide-react";
import { Toaster } from "react-hot-toast";
import { useChatStore } from "./store/useChatStore";
import { useAuthStore } from "./store/useAuthStore";
import { useThemeStore } from "./store/useThemeStore";
import Login from "./pages/auth/Login";
import { RouteMeta } from "./components/Seo/RouteMeta";
import "./pulse.css";
import { useTheme } from "./hooks/useTheme";

const Signup = lazy(() => import("./pages/auth/Signup"));
const OAuthCallback = lazy(() => import("./pages/auth/OAuthCallback"));
const CallModal = lazy(() => import("./pages/chat/CallModal"));
const GroupCallModal = lazy(() => import("./pages/chat/GroupCallModal"));
const ChatLayout = lazy(() => import("./pages/chat/ChatLayout"));
const AdminDashboard = lazy(() => import("./pages/moderation/AdminDashboard"));
const ProfilePage = lazy(() => import("./pages/profile/ProfilePage"));

function Loading() {
  return (
    <div className="pulse-loading" role="status">
      <div>
        <span className="pulse-mark" aria-hidden="true">
          <LoaderCircle className="pulse-spinner" size={24} />
        </span>
        <span>Loading Pulse…</span>
      </div>
    </div>
  );
}

function ProtectedRoute({ children }: { children: ReactNode }) {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  return isAuthenticated ? <>{children}</> : <Login />;
}

function ThemeEffects() {
  useTheme();
  return null;
}

function App() {
  const { checkAuth, user } = useAuthStore();
  const accountId = user?._id;
  const animations = useThemeStore((state) => state.animations);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (!accountId) return;
    useChatStore.getState().connect();
    return () => useChatStore.getState().disconnect();
  }, [accountId]);

  return (
    <MotionConfig
      reducedMotion={animations ? "user" : "always"}
      transition={animations ? undefined : { duration: 0 }}
    >
      <ThemeEffects />
      <BrowserRouter>
        <RouteMeta />
        <Toaster
          position="top-center"
          containerStyle={{ top: 16, left: 12, right: 12 }}
          toastOptions={{
            className: "pulse-toast",
            duration: 4000,
            style: {
              background: "var(--color-surface)",
              color: "var(--color-text-primary)",
              border: "1px solid var(--color-border-variant)",
              boxShadow: "var(--pulse-raise)",
              borderRadius: 12,
              maxWidth: "min(440px, calc(100vw - 24px))",
            },
            success: {
              iconTheme: { primary: "var(--color-success-500)", secondary: "var(--color-surface)" },
            },
            error: {
              iconTheme: { primary: "var(--color-error-500)", secondary: "var(--color-surface)" },
              duration: 5500,
            },
          }}
        />
        <Suspense fallback={<Loading />}>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/auth/callback" element={<OAuthCallback />} />

            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <ChatLayout />
                </ProtectedRoute>
              }
            />
            <Route path="/modern" element={<Navigate to="/" replace />} />
            <Route
              path="/profile"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/profile/:id"
              element={
                <ProtectedRoute>
                  <ProfilePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin"
              element={
                <ProtectedRoute>
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
        {accountId && (
          <Suspense>
            <CallModal />
            <GroupCallModal />
          </Suspense>
        )}
      </BrowserRouter>
    </MotionConfig>
  );
}

export default App;
