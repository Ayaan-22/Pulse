import { useState } from "react";
import Dialog from "../../components/ui/Dialog";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import api, { errorMessage } from "../../lib/api";
import toast from "react-hot-toast";

interface EditProfileProps {
  initialBio: string;
  initialStatus: string;
  onClose: () => void;
  onSaved: () => void;
}

export default function EditProfile({
  initialBio,
  initialStatus,
  onClose,
  onSaved,
}: EditProfileProps) {
  const [bio, setBio] = useState(initialBio);
  const [status, setStatus] = useState(initialStatus);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setError(null);
    try {
      await api.patch("/users/me", { bio: bio.trim(), status: status.trim() });
      onSaved();
      onClose();
      toast.success("Profile updated successfully");
    } catch (error) {
      setError(errorMessage(error, "Could not update profile"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog title="Edit profile" onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void handleSave();
        }}
        className="min-h-0 flex flex-col"
      >
        <div className="pulse-dialog-body space-y-4">
          {error && <p className="text-sm text-error">{error}</p>}
          <div>
            <label
              htmlFor="profile-bio"
              className="text-xs text-text-secondary block mb-1"
            >
              Bio
            </label>
            <textarea
              id="profile-bio"
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="A short bio..."
              className="w-full h-24 rounded-md border border-border bg-background px-3 py-2 text-sm text-text-primary placeholder-text-tertiary focus:ring-2 focus:ring-primary outline-none resize-none"
              maxLength={500}
            />
          </div>
          <div>
            <label
              htmlFor="profile-status"
              className="text-xs text-text-secondary block mb-1"
            >
              Status
            </label>
            <Input
              id="profile-status"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              placeholder="e.g. Available, Busy..."
              className="bg-background border-border"
              maxLength={100}
            />
          </div>
        </div>
        <div className="pulse-dialog-foot">
          <Button type="button" variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
