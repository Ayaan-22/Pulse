import { useEffect, useRef, useState } from "react";
import { X, Search, Users, MessageSquare } from "lucide-react";
import { Input } from "../../components/ui/Input";
import MediaImage from "../../components/Media/MediaImage";
import Dialog from "../../components/ui/Dialog";
import api, { errorMessage } from "../../lib/api";
import { useChatStore, type Conversation } from "../../store/useChatStore";
import { useAuthStore } from "../../store/useAuthStore";

interface User {
  _id: string;
  username: string;
  email: string;
  avatarUrl?: string;
}

interface Props {
  onClose: () => void;
  onCreated: (conversation: Conversation) => void;
}

export default function NewChatModal({ onClose, onCreated }: Props) {
  const createConversation = useChatStore((state) => state.createConversation);
  const currentUser = useAuthStore((state) => state.user);
  const formRef = useRef<HTMLFormElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<{ query: string; users: User[] }>({
    query: "",
    users: [],
  });
  const [selected, setSelected] = useState<User[]>([]);
  const [groupName, setGroupName] = useState("");
  const [isGroup, setIsGroup] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const term = query.trim();

  useEffect(() => {
    if (term.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get<User[]>("/users/search", {
          params: { q: term },
          signal: controller.signal,
        });
        setResults({
          query: term,
          users: data.filter((user) => user._id !== currentUser?._id),
        });
      } catch (error) {
        if (!controller.signal.aborted)
          setError(errorMessage(error, "Could not search users"));
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [term, currentUser?._id]);

  const available =
    results.query === term
      ? results.users.filter(
          (user) => !selected.some((person) => person._id === user._id),
        )
      : [];
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected.length || (isGroup && !groupName.trim()) || saving) return;
    setSaving(true);
    setError("");
    try {
      const conversation = await createConversation(
        selected.map((user) => user._id),
        isGroup ? "group" : "private",
        groupName,
      );
      if (conversation && formRef.current?.isConnected) {
        onCreated(conversation);
        onClose();
      }
    } catch (error) {
      setError(errorMessage(error, "Could not start the conversation"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      title="New chat"
      onClose={onClose}
      closeLabel="Close new chat"
      initialFocus={searchRef}
    >
      <form ref={formRef} onSubmit={submit} className="min-h-0 flex flex-col">
        <div className="pulse-dialog-body space-y-4">
          <div className="pulse-filters" aria-label="Conversation type">
            <button
              className="pulse-filter inline-flex items-center gap-2"
              type="button"
              aria-pressed={!isGroup}
              onClick={() => {
                setIsGroup(false);
                setSelected((people) => people.slice(0, 1));
              }}
            >
              <MessageSquare size={16} /> Direct
            </button>
            <button
              className="pulse-filter inline-flex items-center gap-2"
              type="button"
              aria-pressed={isGroup}
              onClick={() => setIsGroup(true)}
            >
              <Users size={16} /> Group
            </button>
          </div>
          {isGroup && (
            <label className="pulse-enter block text-sm">
              Group name
              <Input
                className="mt-1.5"
                maxLength={100}
                value={groupName}
                onChange={(e) => setGroupName(e.target.value)}
                required
              />
            </label>
          )}
          {selected.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {selected.map((user) => (
                <button
                  key={user._id}
                  type="button"
                  className="pulse-filter bg-surface-variant inline-flex gap-1.5 items-center"
                  aria-label={"Remove " + user.username}
                  onClick={() =>
                    setSelected((people) =>
                      people.filter((person) => person._id !== user._id),
                    )
                  }
                >
                  {user.username}
                  <X size={13} />
                </button>
              ))}
            </div>
          )}
          <div className="relative">
            <Search
              className="absolute left-3 top-3 text-text-tertiary"
              size={17}
            />
            <Input
              aria-label="Search people"
              placeholder="Search by name or email"
              className="pl-10"
              maxLength={100}
              ref={searchRef}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setError("");
              }}
            />
          </div>
          {error && (
            <p
              className="dui-alert dui-alert-error pulse-auth-error"
              role="alert"
            >
              {error}
            </p>
          )}
          {term.length >= 2 && results.query !== term && !error && (
            <p className="text-sm text-text-secondary" role="status">
              Searching…
            </p>
          )}
          {term.length >= 2 && results.query === term && !available.length && (
            <p className="text-sm text-text-secondary">No matching people.</p>
          )}
          {available.map((user) => (
            <button
              type="button"
              key={user._id}
              className="pulse-person pulse-enter"
              onClick={() => {
                setSelected((people) => (isGroup ? [...people, user] : [user]));
                setQuery("");
              }}
            >
              <span className="pulse-avatar">
                {user.username.charAt(0).toUpperCase()}
                <MediaImage source={user.avatarUrl} />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold">
                  {user.username}
                </span>
                <span className="block truncate text-xs text-text-secondary">
                  {user.email}
                </span>
              </span>
            </button>
          ))}
        </div>
        <div className="pulse-dialog-foot">
          <button type="button" className="pulse-text-button" onClick={onClose}>
            Cancel
          </button>
          <button
            type="submit"
            className="dui-btn dui-btn-primary pulse-primary"
            disabled={
              !selected.length || (isGroup && !groupName.trim()) || saving
            }
          >
            {saving ? "Creating…" : isGroup ? "Create group" : "Start chat"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
