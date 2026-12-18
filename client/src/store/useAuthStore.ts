import { create } from "zustand";
import api, { refreshSession } from "../lib/api";
import toast from "react-hot-toast";

export interface User {
  _id: string;
  username: string;
  email: string;
  avatarUrl?: string;
  bio?: string;
  status?: string;
  isOnline?: boolean;
  isInvisible?: boolean;
  hideLastSeen?: boolean;
  showReadReceipts?: boolean;
  temporaryStatus?: { message: string; expiresAt: string };
  lastSeen?: string;
  isAdmin?: boolean;
  isModerator?: boolean;
}

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  checkingAuth: boolean;
  login: (token: string, refreshToken: string, user: User) => void;
  logout: () => Promise<void>;
  clearSession: () => void;
  checkAuth: () => Promise<void>;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  isAuthenticated: false,
  checkingAuth: Boolean(
    localStorage.getItem("token") || localStorage.getItem("refresh_token"),
  ),
  login: (token, refreshToken, user) => {
    localStorage.setItem("token", token);
    localStorage.setItem("refresh_token", refreshToken);
    set({ user, isAuthenticated: true, checkingAuth: false });
  },
  clearSession: () => {
    localStorage.removeItem("token");
    localStorage.removeItem("refresh_token");
    set({ user: null, isAuthenticated: false, checkingAuth: false });
  },
  logout: async () => {
    const session = localStorage.getItem("refresh_token");
    let revoked = false;
    try {
      await api.post("/auth/logout");
      revoked = true;
    } catch {
      // Remove local credentials even if the network is unavailable.
    } finally {
      if (localStorage.getItem("refresh_token") === session) {
        localStorage.removeItem("token");
        localStorage.removeItem("refresh_token");
        set({ user: null, isAuthenticated: false, checkingAuth: false });
        toast.success(revoked ? "Logged out successfully" : "Signed out on this device");
      }
    }
  },
  checkAuth: async () => {
    const session = localStorage.getItem("refresh_token");
    try {
      const token = localStorage.getItem("token") || (await refreshSession());
      if (!token) return;
      const { data } = await api.get<User>("/users/me");
      if (data?._id && localStorage.getItem("refresh_token") === session) {
        set({ user: data, isAuthenticated: true });
      }
    } catch {
      // An unavailable API leaves the user on the sign-in screen with their session saved.
    } finally {
      set({ checkingAuth: false });
    }
  },
}));

window.addEventListener("pulse:session-expired", () => {
  useAuthStore.setState({
    user: null,
    isAuthenticated: false,
    checkingAuth: false,
  });
});
