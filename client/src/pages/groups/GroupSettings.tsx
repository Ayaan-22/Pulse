import { useCallback, useEffect, useState } from "react";
import { UserPlus, LogOut, Loader2 } from "lucide-react";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Input";
import { Select } from "../../components/ui/Select";
import Dialog from "../../components/ui/Dialog";
import api, { errorMessage } from "../../lib/api";
import { useAuthStore } from "../../store/useAuthStore";
import {
  referenceId,
  useChatStore,
  type Conversation,
} from "../../store/useChatStore";
import MemberList from "./MemberList";
import AddMemberModal from "./AddMemberModal";

interface GroupSettingsProps {
  conversationId: string;
  onClose: () => void;
}

export default function GroupSettings({
  conversationId,
  onClose,
}: GroupSettingsProps) {
  const { user } = useAuthStore();
  const { fetchConversations, setActiveConversation } = useChatStore();
  const [conv, setConv] = useState<Conversation | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [timer, setTimer] = useState(0);
  const [showAddMember, setShowAddMember] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchConv = useCallback(
    async (refreshFields = true) => {
      try {
        const { data } = await api.get<Conversation>(
          `/chat/conversations/${conversationId}`,
        );
        setConv(data);
        if (refreshFields) {
          setName(data.name || "");
          setTimer(data.selfDestructTimer || 0);
        }
      } catch (e) {
        setError(errorMessage(e, "Failed to load group"));
        setConv(null);
      } finally {
        setLoading(false);
      }
    },
    [conversationId],
  );

  useEffect(() => {
    void fetchConv();
  }, [fetchConv]);

  const adminIds = (conv?.admins ?? []).map(referenceId);

  const isAdmin = user ? adminIds.includes(user._id) : false;

  const handleSave = async () => {
    if (!conv || !isAdmin || saving || !name.trim()) return;
    setSaving(true);
    setError(null);
    try {
      await api.patch(`/chat/conversations/${conversationId}`, {
        name: name.trim(),
        selfDestructTimer: timer,
      });
      await fetchConv();
      await fetchConversations();
    } catch (e) {
      setError(errorMessage(e, "Failed to update"));
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async (userId: string) => {
    setError(null);
    try {
      await api.delete(
        `/chat/conversations/${conversationId}/members/${userId}`,
      );
      if (userId !== user?._id) await fetchConv(false);
      await fetchConversations();
      if (userId === user?._id) {
        setActiveConversation(null);
        onClose();
      }
    } catch (e) {
      setError(errorMessage(e, "Failed to remove member"));
    }
  };

  const handleSetRole = async (userId: string, isAdminRole: boolean) => {
    setError(null);
    try {
      await api.patch(
        `/chat/conversations/${conversationId}/members/${userId}/role`,
        {
          isAdmin: isAdminRole,
        },
      );
      await fetchConv(false);
      await fetchConversations();
    } catch (e) {
      setError(errorMessage(e, "Failed to update role"));
    }
  };

  const handleLeave = () => {
    if (!user) return;
    if (!confirm("Leave this group?")) return;
    handleRemove(user._id);
  };

  const group = conv?.type === "group" ? conv : null;
  const timerOptions = [
    [0, "Off"],
    [3600, "1 hour"],
    [86400, "24 hours"],
    [604800, "7 days"],
  ] as const;

  return (
    <>
      <Dialog title="Group Settings" onClose={onClose}>
        <div className="pulse-dialog-body space-y-4">
          {error && (
            <p
              className="dui-alert dui-alert-error pulse-auth-error"
              role="alert"
            >
              {error}
            </p>
          )}
          {loading ? (
            <div
              className="flex items-center gap-3 text-sm text-text-secondary"
              role="status"
            >
              <Loader2 size={20} className="animate-spin" /> Loading group…
            </div>
          ) : !group ? (
            !error && (
              <p className="text-sm text-text-secondary">Group unavailable.</p>
            )
          ) : (
            <>
              {isAdmin ? (
                <form
                  className="space-y-4"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleSave();
                  }}
                >
                  <label className="block text-sm text-text-secondary">
                    Group name
                    <Input
                      className="mt-1.5"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      maxLength={100}
                      required
                    />
                  </label>
                  <label className="block text-sm text-text-secondary">
                    Disappearing messages
                    <Select
                      className="mt-1.5 w-full"
                      value={timer}
                      onChange={(event) => setTimer(Number(event.target.value))}
                    >
                      {timer > 0 &&
                        !timerOptions.some(([value]) => value === timer) && (
                          <option value={timer}>{timer} seconds</option>
                        )}
                      {timerOptions.map(([value, label]) => (
                        <option key={value} value={value}>
                          {label}
                        </option>
                      ))}
                    </Select>
                  </label>
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      type="submit"
                      disabled={
                        saving ||
                        !name.trim() ||
                        (name.trim() === group.name &&
                          timer === (group.selfDestructTimer || 0))
                      }
                    >
                      {saving ? "Saving…" : "Save changes"}
                    </Button>
                  </div>
                </form>
              ) : (
                group.name && <p className="pulse-member-name">{group.name}</p>
              )}
              <section className="border-t border-border pt-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-text-primary">
                    Members
                  </h3>
                  {isAdmin && (
                    <Button
                      size="sm"
                      variant="ghost"
                      type="button"
                      onClick={() => setShowAddMember(true)}
                    >
                      <UserPlus size={16} /> Add member
                    </Button>
                  )}
                </div>
                <MemberList
                  participants={group.participants.filter(Boolean)}
                  admins={adminIds}
                  currentUserId={user?._id || ""}
                  isCurrentUserAdmin={isAdmin}
                  onRemove={handleRemove}
                  onSetRole={handleSetRole}
                />
              </section>
            </>
          )}
        </div>
        {group && (
          <div className="pulse-dialog-foot">
            <Button variant="outline" type="button" onClick={handleLeave}>
              <LogOut size={16} /> Leave group
            </Button>
          </div>
        )}
      </Dialog>

      {showAddMember && group && (
        <AddMemberModal
          onClose={() => setShowAddMember(false)}
          onAdded={() => {
            void fetchConv(false);
            void fetchConversations();
          }}
          conversationId={conversationId}
          existingParticipantIds={group.participants
            .map(referenceId)
            .filter(Boolean)}
        />
      )}
    </>
  );
}
