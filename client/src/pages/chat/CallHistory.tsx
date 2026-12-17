import { useEffect, useState } from "react";
import { Phone, Video, PhoneIncoming, PhoneOutgoing } from "lucide-react";
import Dialog from "../../components/ui/Dialog";
import MediaImage from "../../components/Media/MediaImage";
import api, { errorMessage } from "../../lib/api";
import { useAuthStore } from "../../store/useAuthStore";
import type { ChatUser } from "../../store/useChatStore";

interface RecentCall {
  _id: string;
  callerId: ChatUser | null;
  receiverId: ChatUser | null;
  type: "voice" | "video";
  status:
    | "ringing"
    | "active"
    | "missed"
    | "completed"
    | "cancelled"
    | "declined";
  duration?: number;
  createdAt: string;
}

export default function CallHistory({
  onClose,
  onCall,
}: {
  onClose: () => void;
  onCall: (userId: string, type: "voice" | "video") => void;
}) {
  const userId = useAuthStore((state) => state.user?._id);
  const [calls, setCalls] = useState<RecentCall[]>();
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    void api
      .get<RecentCall[]>("/chat/calls", { signal: controller.signal })
      .then(({ data }) => setCalls(data))
      .catch((reason) => {
        if (!controller.signal.aborted)
          setError(errorMessage(reason, "Could not load recent calls"));
      });
    return () => controller.abort();
  }, []);

  return (
    <Dialog title="Recent calls" onClose={onClose}>
      <div className="pulse-dialog-body">
        {error ? (
          <p className="pulse-auth-error" role="alert">
            {error}
          </p>
        ) : !calls ? (
          <p role="status">Loading calls…</p>
        ) : !calls.length ? (
          <div className="pulse-thread-empty">
            <Phone size={25} />
            <p>No calls yet</p>
          </div>
        ) : (
          calls.map((call) => {
            const outgoing = call.callerId?._id === userId;
            const person = outgoing ? call.receiverId : call.callerId;
            const Direction = outgoing ? PhoneOutgoing : PhoneIncoming;
            const CallType = call.type === "video" ? Video : Phone;
            const date = new Date(call.createdAt).toLocaleString([], {
              month: "short",
              day: "numeric",
              hour: "numeric",
              minute: "2-digit",
            });
            const duration =
              call.status === "completed" && call.duration != null
                ? Math.floor(call.duration / 60) +
                  "m " +
                  (call.duration % 60) +
                  "s"
                : null;
            return (
              <div className="pulse-call-row" key={call._id}>
                <div className="pulse-avatar">
                  {person?.username?.charAt(0).toUpperCase() || "?"}
                  <MediaImage source={person?.avatarUrl} />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate font-semibold">
                    {person?.username || "Unknown account"}
                  </h3>
                  <p className="text-text-secondary text-xs flex items-center gap-1.5 flex-wrap">
                    <Direction size={14} /> {outgoing ? "Outgoing" : "Incoming"}{" "}
                    · {call.status}
                    {duration && " · " + duration} · {date}
                  </p>
                </div>
                {person && (
                  <button
                    type="button"
                    className="pulse-icon"
                    aria-label={"Call " + person.username}
                    onClick={() => onCall(person._id, call.type)}
                  >
                    <CallType size={18} />
                  </button>
                )}
              </div>
            );
          })
        )}
      </div>
    </Dialog>
  );
}
