import { useEffect, useState } from "react";
import { EyeOff, Laptop, ShieldCheck, Clock3, CheckCheck } from "lucide-react";
import api, { errorMessage } from "../../lib/api";
import { useAuthStore, type User } from "../../store/useAuthStore";
import { Button } from "../../components/ui/Button";
import KeyRecovery from "./KeyRecovery";
import { Input } from "../../components/ui/Input";
import Switch from "../../components/ui/Switch";
import toast from "react-hot-toast";

interface Session {
  _id: string;
  current: boolean;
  userAgent: string;
  ipAddress: string;
  createdAt: string;
  expiresAt: string;
}

function browserLabel(agent: string) {
  const browser = /Edg\//.test(agent)
    ? "Edge"
    : /Firefox\//.test(agent)
      ? "Firefox"
      : /Chrome\//.test(agent)
        ? "Chrome"
        : /Safari\//.test(agent)
          ? "Safari"
          : "Browser";
  const system = /Android/.test(agent)
    ? "Android"
    : /iPhone|iPad/.test(agent)
      ? "iOS"
      : /Windows/.test(agent)
        ? "Windows"
        : /Macintosh/.test(agent)
          ? "macOS"
          : /Linux/.test(agent)
            ? "Linux"
            : "";
  return [browser, system].filter(Boolean).join(" on ");
}

export default function AccountSettings({ user }: { user: User }) {
  const [sessions, setSessions] = useState<Session[]>();
  const [pending, setPending] = useState("");
  const [error, setError] = useState("");
  const [statusText, setStatusText] = useState(
    user.temporaryStatus?.message || "",
  );
  const [confirmAll, setConfirmAll] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void api
      .get<Session[]>("/auth/sessions", { signal: controller.signal })
      .then(({ data }) => setSessions(data))
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(errorMessage(reason, "Could not load active sessions"));
      });
    return () => controller.abort();
  }, [user._id]);

  async function updatePrivacy(
    key: string,
    values: Record<string, boolean | string | number>,
  ) {
    setError("");
    setPending(key);
    try {
      const { data } = await api.patch<User>("/users/me/privacy", values);
      if (useAuthStore.getState().user?._id === data._id)
        useAuthStore.setState({ user: data });
      toast.success("Privacy settings updated");
    } catch (reason) {
      const message = errorMessage(reason, "Could not update privacy settings");
      setError(message);
      toast.error(message);
    } finally {
      setPending("");
    }
  }

  async function revoke(id?: string) {
    setError("");
    setPending(id || "all");
    try {
      if (id) {
        await api.delete("/auth/sessions/" + id);
        setSessions((items) => items?.filter((session) => session._id !== id));
        toast.success("Session revoked");
      } else {
        await api.post("/auth/logout-all");
        useAuthStore.getState().clearSession();
        toast.success("Signed out everywhere");
      }
    } catch (reason) {
      const message = errorMessage(reason, "Could not sign out the session");
      setError(message);
      toast.error(message);
    } finally {
      setPending("");
      setConfirmAll(false);
    }
  }

  return (
    <div className="pulse-settings-stack">
      {error && (
        <p className="dui-alert dui-alert-error pulse-auth-error" role="alert">
          {error}
        </p>
      )}
      <section
        className="pulse-settings-section pulse-enter"
        aria-labelledby="privacy-heading"
      >
        <header>
          <ShieldCheck size={20} />
          <h2 id="privacy-heading">Privacy</h2>
        </header>
        {(
          [
            [
              "isInvisible",
              "Appear offline",
              "Hide your online presence.",
              EyeOff,
            ],
            [
              "hideLastSeen",
              "Hide last seen",
              "Keep your last active time private.",
              Clock3,
            ],
            [
              "showReadReceipts",
              "Share read receipts",
              "Let people know when you’ve read their messages.",
              CheckCheck,
            ],
          ] as const
        ).map(([key, title, description, Icon]) => {
          const enabled = user[key] ?? key === "showReadReceipts";
          return (
            <div className="pulse-settings-row" key={key}>
              <Icon size={17} aria-hidden="true" />
              <div>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              <Switch
                aria-label={title}
                checked={enabled}
                disabled={Boolean(pending)}
                onChange={(event) =>
                  void updatePrivacy(key, {
                    [key]: event.currentTarget.checked,
                  })
                }
              />
            </div>
          );
        })}
        <form
          className="pulse-settings-row"
          onSubmit={(event) => {
            event.preventDefault();
            void updatePrivacy("status", {
              statusMessage: statusText.trim(),
              statusExpiry: 1440,
            });
          }}
        >
          <div className="flex-1">
            <label htmlFor="temporary-status">24-hour status</label>
            <Input
              id="temporary-status"
              className="mt-1.5"
              maxLength={100}
              value={statusText}
              onChange={(event) => setStatusText(event.target.value)}
              placeholder="Set a temporary status"
            />
          </div>
          <Button type="submit" variant="outline" disabled={Boolean(pending)}>
            Save
          </Button>
        </form>
      </section>
      <KeyRecovery userId={user._id} />
      <section
        className="pulse-settings-section pulse-enter"
        aria-labelledby="sessions-heading"
      >
        <header>
          <Laptop size={20} />
          <h2 id="sessions-heading">Active sessions</h2>
        </header>
        {!sessions && !error && (
          <p className="text-text-secondary text-sm px-4 py-3" role="status">
            Loading sessions…
          </p>
        )}
        {sessions?.map((session) => (
          <div className="pulse-settings-row" key={session._id}>
            <Laptop size={17} aria-hidden="true" />
            <div>
              <h3>{browserLabel(session.userAgent || "")}</h3>
              <p>
                {session.current
                  ? "Current session"
                  : "Signed in " +
                    new Date(session.createdAt).toLocaleDateString()}
              </p>
            </div>
            {!session.current && (
              <Button
                variant="outline"
                size="sm"
                disabled={Boolean(pending)}
                onClick={() => void revoke(session._id)}
              >
                Revoke
              </Button>
            )}
          </div>
        ))}
        <div className="pulse-settings-row pulse-session-actions">
          {confirmAll ? (
            <>
              <p>Sign out on every device?</p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setConfirmAll(false)}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  size="sm"
                  disabled={Boolean(pending)}
                  onClick={() => void revoke()}
                >
                  Sign out everywhere
                </Button>
              </div>
            </>
          ) : (
            <Button
              variant="outline"
              onClick={() => setConfirmAll(true)}
              disabled={Boolean(pending)}
            >
              Sign out everywhere
            </Button>
          )}
        </div>
      </section>
    </div>
  );
}
