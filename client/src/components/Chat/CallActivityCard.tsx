import { ArrowDownLeft, ArrowUpRight, Phone, Video } from "lucide-react";
import type { CallActivity } from "../../store/useChatStore";
import { formatCallDuration } from "../../utils/callTime";

const outcomes = {
  completed: "Completed",
  missed: "Missed",
  declined: "Declined",
  cancelled: "Cancelled",
};

export default function CallActivityCard({
  entry,
  outgoing,
  onCall,
}: {
  entry: CallActivity;
  outgoing: boolean;
  onCall: () => void;
}) {
  const CallIcon = entry.type === "video" ? Video : Phone;
  const Direction = outgoing ? ArrowUpRight : ArrowDownLeft;
  const title = entry.group
    ? entry.type === "video"
      ? "Group video call"
      : "Group voice call"
    : entry.type === "video"
      ? "Video call"
      : "Voice call";
  const duration =
    entry.status === "completed" && entry.duration != null
      ? formatCallDuration(entry.duration)
      : undefined;
  const date = new Date(entry.createdAt);

  return (
    <div
      className={
        "pulse-call-activity-row " +
        (outgoing ? "justify-end" : "justify-start")
      }
    >
      <article
        className="dui-card pulse-call-activity"
        data-outcome={entry.status}
        aria-label={title + " activity"}
      >
        <div className="pulse-call-activity-icon">
          <CallIcon size={18} aria-hidden="true" />
        </div>
        <div className="pulse-call-activity-content">
          <strong>{title}</strong>
          <p>
            {!entry.group && (
              <>
                <Direction size={13} aria-hidden="true" />
                {outgoing ? "Outgoing" : "Incoming"}
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="pulse-call-outcome">{outcomes[entry.status]}</span>
            {duration && (
              <>
                <span aria-hidden="true">·</span>
                <span>{duration}</span>
              </>
            )}
          </p>
        </div>
        <button
          className="pulse-icon pulse-call-again"
          aria-label={
            entry.type === "video"
              ? "Start another video call"
              : "Start another voice call"
          }
          title="Call again"
          type="button"
          onClick={onCall}
        >
          <CallIcon size={16} />
        </button>
        <time dateTime={entry.createdAt} title={date.toLocaleString()}>
          {date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
        </time>
      </article>
    </div>
  );
}
