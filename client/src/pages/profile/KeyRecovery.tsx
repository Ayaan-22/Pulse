import { useState } from "react";
import { Download, KeyRound, Upload } from "lucide-react";
import Dialog from "../../components/ui/Dialog";
import { Input } from "../../components/ui/Input";
import { Button } from "../../components/ui/Button";
import { keyManager } from "../../services/keyManager";
import { exportKeyBackup, readKeyBackup } from "../../services/keyBackup";
import { useAuthStore } from "../../store/useAuthStore";
import { useChatStore } from "../../store/useChatStore";
import { errorMessage } from "../../lib/api";

export default function KeyRecovery({ userId }: { userId: string }) {
  const [mode, setMode] = useState<"export" | "import" | null>(null);
  const [file, setFile] = useState<File>();
  const [passphrase, setPassphrase] = useState("");
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  function close() {
    if (pending) return;
    setMode(null);
    setFile(undefined);
    setPassphrase("");
    setError("");
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (pending || !mode) return;
    setPending(true);
    setError("");
    try {
      if (mode === "export") {
        const blob = await exportKeyBackup(userId, passphrase);
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = objectUrl;
        link.download = "pulse-key-backup.json";
        link.click();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
        setStatus("Encrypted key backup downloaded.");
      } else {
        if (!file) return;
        const keys = await readKeyBackup(userId, file, passphrase);
        if (useAuthStore.getState().user?._id !== userId) return;
        keyManager.useRestoredKey(userId, keys);
        const chat = useChatStore.getState();
        if (chat.activeConversation)
          void chat.fetchMessages(chat.activeConversation._id);
        setStatus("Encryption key restored on this browser.");
      }
      close();
    } catch (reason) {
      setError(errorMessage(reason, "Could not complete key recovery"));
    } finally {
      setPending(false);
    }
  }

  return (
    <section
      className="pulse-settings-section"
      aria-labelledby="key-recovery-heading"
    >
      <header>
        <KeyRound size={20} />
        <h2 id="key-recovery-heading">Encrypted message recovery</h2>
      </header>
      <div className="px-4 py-3 space-y-3">
        <p className="text-sm text-text-secondary">
          Save an encrypted copy of your key to read your encrypted messages on
          another browser.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              setStatus("");
              setMode("export");
            }}
          >
            <Download size={16} className="mr-2" /> Back up key
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              setStatus("");
              setMode("import");
            }}
          >
            <Upload size={16} className="mr-2" /> Restore key
          </Button>
        </div>
        {status && (
          <p role="status" className="text-sm text-primary">
            {status}
          </p>
        )}
      </div>
      {mode && (
        <Dialog
          title={
            mode === "export"
              ? "Back up encryption key"
              : "Restore encryption key"
          }
          onClose={close}
        >
          <form onSubmit={submit}>
            <div className="pulse-dialog-body space-y-3">
              {error && (
                <p
                  className="dui-alert dui-alert-error pulse-auth-error"
                  role="alert"
                >
                  {error}
                </p>
              )}
              {mode === "import" && (
                <label className="block text-sm">
                  Backup file
                  <Input
                    type="file"
                    className="mt-1 py-2"
                    accept=".json,application/json"
                    required
                    onChange={(event) => setFile(event.target.files?.[0])}
                  />
                </label>
              )}
              <label className="block text-sm">
                Backup passphrase
                <Input
                  type="password"
                  className="mt-1"
                  autoComplete={
                    mode === "export" ? "new-password" : "current-password"
                  }
                  minLength={mode === "export" ? 12 : undefined}
                  maxLength={256}
                  required
                  value={passphrase}
                  onChange={(event) => setPassphrase(event.target.value)}
                />
              </label>
              {mode === "export" && (
                <p className="text-xs text-text-secondary">
                  Use at least 12 characters. You’ll need the passphrase and
                  file to restore your key.
                </p>
              )}
            </div>
            <div className="pulse-dialog-foot">
              <button
                className="dui-btn dui-btn-primary pulse-primary"
                type="submit"
                disabled={
                  pending || !passphrase || (mode === "import" && !file)
                }
              >
                {pending
                  ? "Working…"
                  : mode === "export"
                    ? "Download backup"
                    : "Restore encryption key"}
              </button>
            </div>
          </form>
        </Dialog>
      )}
    </section>
  );
}
