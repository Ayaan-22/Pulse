import { useRef, useState } from "react";
import { Search } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import api, { errorMessage } from "../../lib/api";
import { useAuthStore } from "../../store/useAuthStore";
import Dialog from "../../components/ui/Dialog";
import MediaImage from "../../components/Media/MediaImage";

interface User {
  _id: string;
  username: string;
  email: string;
  avatarUrl?: string;
}

interface AddMemberModalProps {
  onClose: () => void;
  onAdded: () => void;
  conversationId: string;
  existingParticipantIds: string[];
}

export default function AddMemberModal({
  onClose,
  onAdded,
  conversationId,
  existingParticipantIds,
}: AddMemberModalProps) {
  const { user: currentUser } = useAuthStore();
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const searchRequest = useRef(0);

  const handleSearch = async (query: string) => {
    const request = ++searchRequest.current;
    setSearchQuery(query);
    setError(null);
    if (query.length < 2) {
      setSearchResults([]);
      return;
    }
    try {
      const { data } = await api.get<User[]>("/users/search", {
        params: { q: query },
      });
      const filtered = data.filter(
        (u: User) =>
          u._id !== currentUser?._id && !existingParticipantIds.includes(u._id),
      );
      if (request === searchRequest.current) setSearchResults(filtered);
    } catch (e) {
      if (request === searchRequest.current) {
        setSearchResults([]);
        setError(errorMessage(e, "Could not search for members"));
      }
    }
  };

  const handleAdd = async (u: User) => {
    setLoading(true);
    setError(null);
    try {
      await api.post(`/chat/conversations/${conversationId}/members`, {
        userId: u._id,
      });
      onAdded();
      onClose();
    } catch (e) {
      setError(errorMessage(e, "Failed to add member"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog title="Add member" onClose={onClose} initialFocus={searchInput}>
      <div className="pulse-dialog-body space-y-4">
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3 top-3.5 text-text-tertiary"
            size={16}
          />
          <Input
            ref={searchInput}
            aria-label="Search for a member"
            placeholder="Search users..."
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            className="pl-9"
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

        <div className="space-y-1">
          {searchResults.map((u) => (
            <div
              key={u._id}
              className="flex items-center justify-between gap-2 p-2 hover:bg-surface-hover rounded-lg"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="pulse-avatar pulse-member-avatar"
                  aria-hidden="true"
                >
                  {u.username.charAt(0).toUpperCase()}
                  <MediaImage source={u.avatarUrl} alt="" />
                </div>
                <div className="min-w-0">
                  <p className="pulse-member-name">{u.username}</p>
                  <p className="text-xs text-text-secondary break-all">
                    {u.email}
                  </p>
                </div>
              </div>
              <Button
                size="sm"
                className="shrink-0"
                aria-label={"Add " + u.username}
                onClick={() => handleAdd(u)}
                disabled={loading}
              >
                Add
              </Button>
            </div>
          ))}
          {searchQuery.length >= 2 && searchResults.length === 0 && !error && (
            <p className="text-sm text-text-secondary py-4 text-center">
              No users found
            </p>
          )}
        </div>
      </div>
    </Dialog>
  );
}
