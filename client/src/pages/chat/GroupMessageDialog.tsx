import { useState, type FormEvent } from "react";
import { Plus, X } from "lucide-react";
import Dialog from "../../components/ui/Dialog";
import { Input } from "../../components/ui/Input";
import api, { errorMessage } from "../../lib/api";
import { useChatStore, type Message } from "../../store/useChatStore";

export default function GroupMessageDialog({
  conversationId,
  mode,
  encrypted,
  onClose,
}: {
  conversationId: string;
  mode: "poll" | "announcement";
  encrypted?: boolean;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [options, setOptions] = useState([
    { id: 0, text: "" },
    { id: 1, text: "" },
  ]);
  const [nextOption, setNextOption] = useState(2);
  const [multiple, setMultiple] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const poll = mode === "poll";

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (pending || !text.trim()) return;
    setPending(true);
    setError("");
    try {
      if (encrypted && !poll) {
        const chat = useChatStore.getState();
        const conversation = chat.activeConversation;
        if (!conversation || conversation._id !== conversationId)
          throw new Error("Open the group again.");
        if (
          !(await chat.sendMessage(text, "text", undefined, conversation, true))
        ) {
          throw new Error(
            useChatStore.getState().socketError ||
              "Could not publish the announcement",
          );
        }
        onClose();
        return;
      }
      const { data } = await api.post<Message>(
        "/chat/conversations/" +
          conversationId +
          (poll ? "/polls" : "/announcements"),
        poll
          ? {
              question: text.trim(),
              options: options.map((option) => option.text.trim()),
              multiple,
            }
          : { content: text.trim() },
      );
      useChatStore.getState().upsertMessage(data);
      void useChatStore.getState().fetchConversations();
      onClose();
    } catch (reason) {
      setError(errorMessage(reason, "Could not publish to the group"));
    } finally {
      setPending(false);
    }
  }

  return (
    <Dialog title={poll ? "Create poll" : "New announcement"} onClose={onClose}>
      <form onSubmit={submit} className="min-h-0 flex flex-col">
        <div className="pulse-dialog-body space-y-4">
          {error && (
            <p
              className="dui-alert dui-alert-error pulse-auth-error"
              role="alert"
            >
              {error}
            </p>
          )}
          <label className="block text-sm">
            {poll ? "Question" : "Announcement"}
            {poll ? (
              <Input
                className="mt-1"
                autoFocus
                required
                maxLength={160}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            ) : (
              <textarea
                className="pulse-dialog-textarea mt-1"
                autoFocus
                required
                maxLength={8000}
                rows={4}
                value={text}
                onChange={(event) => setText(event.target.value)}
              />
            )}
          </label>
          {poll && (
            <>
              {encrypted && (
                <p className="text-xs text-text-secondary">
                  The server stores poll questions and votes so it can count
                  responses.
                </p>
              )}
              <div className="grid gap-2">
                {options.map((option, index) => (
                  <div className="flex items-center gap-2" key={option.id}>
                    <Input
                      required
                      aria-label={"Option " + (index + 1)}
                      placeholder={"Option " + (index + 1)}
                      maxLength={80}
                      value={option.text}
                      onChange={(event) =>
                        setOptions((current) =>
                          current.map((item) =>
                            item.id === option.id
                              ? { ...item, text: event.target.value }
                              : item,
                          ),
                        )
                      }
                    />
                    {options.length > 2 && (
                      <button
                        type="button"
                        className="pulse-icon"
                        aria-label={"Remove option " + (index + 1)}
                        onClick={() =>
                          setOptions((current) =>
                            current.filter((item) => item.id !== option.id),
                          )
                        }
                      >
                        <X size={17} />
                      </button>
                    )}
                  </div>
                ))}
                {options.length < 6 && (
                  <button
                    type="button"
                    className="pulse-text-button flex items-center gap-2 justify-self-start"
                    onClick={() => {
                      setOptions((current) => [
                        ...current,
                        { id: nextOption, text: "" },
                      ]);
                      setNextOption(nextOption + 1);
                    }}
                  >
                    <Plus size={16} /> Add option
                  </button>
                )}
              </div>
              <label className="flex gap-2 items-center text-sm">
                <input
                  type="checkbox"
                  checked={multiple}
                  onChange={(event) => setMultiple(event.target.checked)}
                />{" "}
                Allow multiple selections
              </label>
            </>
          )}
        </div>
        <div className="pulse-dialog-foot">
          <button
            type="submit"
            className="dui-btn dui-btn-primary pulse-primary"
            disabled={
              pending ||
              !text.trim() ||
              (poll && options.some((option) => !option.text.trim()))
            }
          >
            {pending
              ? "Publishing…"
              : poll
                ? "Publish poll"
                : "Publish announcement"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
