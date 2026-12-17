import { useState } from "react";
import { ChartNoAxesColumnIncreasing, Check } from "lucide-react";
import { useAuthStore } from "../../store/useAuthStore";
import { useChatStore, type MessagePoll } from "../../store/useChatStore";
import api, { errorMessage } from "../../lib/api";

export default function PollCard({
  messageId,
  question,
  poll,
}: {
  messageId: string;
  question: string;
  poll: MessagePoll;
}) {
  const userId = useAuthStore((state) => state.user?._id);
  const updatePoll = useChatStore((state) => state.updatePoll);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const selected = poll.options.flatMap((option, index) =>
    userId && option.votes.includes(userId) ? [index] : [],
  );
  const voters = new Set(poll.options.flatMap((option) => option.votes)).size;

  async function vote(index: number) {
    if (pending) return;
    setPending(true);
    setError("");
    const alreadySelected = selected.includes(index);
    const options = alreadySelected
      ? selected.filter((value) => value !== index)
      : poll.multiple
        ? [...selected, index]
        : [index];
    try {
      const { data } = await api.put<{ poll: MessagePoll }>(
        "/chat/messages/" + messageId + "/poll-vote",
        { options },
      );
      updatePoll(messageId, data.poll);
    } catch (reason) {
      setError(errorMessage(reason, "Could not save vote"));
    } finally {
      setPending(false);
    }
  }

  return (
    <section className="pulse-poll" aria-label={question}>
      <div className="pulse-encrypted">
        <ChartNoAxesColumnIncreasing size={15} /> Poll
      </div>
      <h4>{question}</h4>
      <p>{poll.multiple ? "Choose any options" : "Choose one option"}</p>
      {poll.options.map((option, index) => (
        <button
          key={option.text}
          type="button"
          className="pulse-poll-option"
          aria-pressed={selected.includes(index)}
          disabled={pending}
          onClick={() => void vote(index)}
        >
          <span
            className="pulse-poll-fill"
            style={{
              width: (voters ? (option.votes.length / voters) * 100 : 0) + "%",
            }}
          />
          <span className="pulse-poll-choice">
            {selected.includes(index) && <Check size={15} />}
            {option.text}
          </span>
          <span className="pulse-poll-count">{option.votes.length}</span>
        </button>
      ))}
      <p>
        {voters} {voters === 1 ? "voter" : "voters"}
      </p>
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
    </section>
  );
}
