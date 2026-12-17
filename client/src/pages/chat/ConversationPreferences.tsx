import { useState, type FormEvent } from "react";
import {
  Archive,
  ArchiveRestore,
  Bell,
  BellOff,
  Folder,
  Pin,
  PinOff,
} from "lucide-react";
import { Input } from "../../components/ui/Input";
import api, { errorMessage } from "../../lib/api";
import {
  useChatStore,
  type Conversation,
  type ConversationPreferences as Preferences,
} from "../../store/useChatStore";

export default function ConversationPreferences({
  conversation,
}: {
  conversation: Conversation;
}) {
  const preferences = conversation.preferences;
  const fetchConversations = useChatStore((state) => state.fetchConversations);
  const folders = useChatStore((state) => state.conversations);
  const [folder, setFolder] = useState(preferences?.folder || "");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");

  async function update(changes: Partial<Preferences>) {
    if (pending) return;
    setPending(true);
    setError("");
    try {
      await api.patch(
        "/chat/conversations/" + conversation._id + "/preferences",
        changes,
      );
      await fetchConversations();
    } catch (reason) {
      setError(
        errorMessage(reason, "Could not update conversation preferences"),
      );
    } finally {
      setPending(false);
    }
  }

  function saveFolder(event: FormEvent) {
    event.preventDefault();
    void update({ folder: folder.trim() });
  }

  const PinIcon = preferences?.pinned ? PinOff : Pin;
  const MuteIcon = preferences?.muted ? Bell : BellOff;
  const ArchiveIcon = preferences?.archived ? ArchiveRestore : Archive;
  const folderNames = [
    ...new Set(folders.map((chat) => chat.preferences?.folder).filter(Boolean)),
  ];
  return (
    <>
      {error && (
        <p className="pulse-auth-error" role="alert">
          {error}
        </p>
      )}
      <button
        type="button"
        className="pulse-tool-row"
        disabled={pending}
        onClick={() => void update({ pinned: !preferences?.pinned })}
      >
        <PinIcon size={20} />{" "}
        {preferences?.pinned ? "Unpin conversation" : "Pin conversation"}
      </button>
      <button
        type="button"
        className="pulse-tool-row"
        disabled={pending}
        onClick={() => void update({ muted: !preferences?.muted })}
      >
        <MuteIcon size={20} />{" "}
        {preferences?.muted ? "Unmute notifications" : "Mute notifications"}
      </button>
      <button
        type="button"
        className="pulse-tool-row"
        disabled={pending}
        onClick={() => void update({ archived: !preferences?.archived })}
      >
        <ArchiveIcon size={20} />{" "}
        {preferences?.archived ? "Move to inbox" : "Archive conversation"}
      </button>
      <form className="pulse-folder-form" onSubmit={saveFolder}>
        <label>
          <Folder size={17} /> Folder
          <Input
            aria-label="Folder name"
            list="pulse-folder-options"
            placeholder="Choose or create a folder"
            maxLength={32}
            value={folder}
            onChange={(event) => setFolder(event.target.value)}
          />
          <datalist id="pulse-folder-options">
            {folderNames.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
        </label>
        <button
          className="pulse-text-button"
          type="submit"
          disabled={pending || folder.trim() === (preferences?.folder || "")}
        >
          Save folder
        </button>
      </form>
    </>
  );
}
