import { Crown, UserMinus, UserCog } from "lucide-react";
import { Button } from "../../components/ui/Button";
import MediaImage from "../../components/Media/MediaImage";

interface Participant {
  _id: string;
  username?: string;
  avatarUrl?: string;
  email?: string;
}

interface MemberListProps {
  participants: Participant[];
  admins: string[]; // admin user ids
  currentUserId: string;
  isCurrentUserAdmin: boolean;
  onRemove: (userId: string) => void;
  onSetRole: (userId: string, isAdmin: boolean) => void;
  loading?: boolean;
}

export default function MemberList({
  participants,
  admins,
  currentUserId,
  isCurrentUserAdmin,
  onRemove,
  onSetRole,
  loading,
}: MemberListProps) {
  return (
    <ul className="space-y-1">
      {participants.map((p) => {
        const id = p._id;
        const isAdmin = admins.includes(id);
        const isSelf = id === currentUserId;

        return (
          <li
            key={id}
            className="flex items-center justify-between gap-2 p-2 rounded-lg hover:bg-surface-hover"
          >
            <div className="flex items-center gap-2 min-w-0">
              <div
                className="pulse-avatar pulse-member-avatar"
                aria-hidden="true"
              >
                {(p.username || "?").charAt(0).toUpperCase()}
                <MediaImage source={p.avatarUrl} alt="" />
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
                  <span className="pulse-member-name">
                    {p.username || "Unknown"}
                  </span>
                  {isAdmin && (
                    <span
                      className="text-text-secondary self-center"
                      title="Admin"
                      role="img"
                      aria-label="Admin"
                    >
                      <Crown size={14} aria-hidden="true" />
                    </span>
                  )}
                  {isSelf && (
                    <span className="text-xs text-text-secondary">(you)</span>
                  )}
                </div>
                {p.email && (
                  <p className="text-xs text-text-secondary break-all">
                    {p.email}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {!isSelf && isCurrentUserAdmin && (
                <>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => onSetRole(id, !isAdmin)}
                    disabled={loading}
                    title={isAdmin ? "Remove admin" : "Make admin"}
                    aria-label={
                      (isAdmin ? "Remove admin role from " : "Make admin: ") +
                      (p.username || "member")
                    }
                  >
                    <UserCog size={16} />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-8 w-8"
                    onClick={() => onRemove(id)}
                    disabled={loading}
                    title="Remove from group"
                    aria-label={
                      "Remove " + (p.username || "member") + " from group"
                    }
                  >
                    <UserMinus size={16} />
                  </Button>
                </>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
