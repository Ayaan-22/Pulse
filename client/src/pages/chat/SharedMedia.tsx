import { useCallback, useEffect, useState } from "react";
import { FolderOpen, FileText, Film, Music, Image } from "lucide-react";
import Dialog from "../../components/ui/Dialog";
import MediaImage from "../../components/Media/MediaImage";
import api, { errorMessage } from "../../lib/api";
import type { Message } from "../../store/useChatStore";

type Entry = Pick<Message, "_id" | "content" | "type" | "createdAt">;
const kinds = { image: Image, video: Film, audio: Music, file: FileText };
export default function SharedMedia({
  conversationId,
  onClose,
  onJump,
}: {
  conversationId: string;
  onClose: () => void;
  onJump: (messageId: string) => void;
}) {
  const [media, setMedia] = useState<Entry[]>();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const load = useCallback(
    async (before?: string, signal?: AbortSignal) => {
      try {
        const { data } = await api.get<Entry[]>(
          "/chat/conversations/" + conversationId + "/attachments",
          { params: { before }, signal },
        );
        setMedia((entries) => (before ? [...(entries || []), ...data] : data));
        setHasMore(data.length === 24);
        setError("");
      } catch (reason) {
        if (!signal?.aborted)
          setError(errorMessage(reason, "Could not load shared media"));
      }
    },
    [conversationId],
  );
  useEffect(() => {
    const controller = new AbortController();
    void load(undefined, controller.signal);
    return () => controller.abort();
  }, [load]);

  return (
    <Dialog title="Shared media" wide onClose={onClose}>
      <div className="pulse-dialog-body">
        {error && (
          <p className="pulse-auth-error" role="alert">
            {error}
          </p>
        )}
        {!media && !error && <p role="status">Loading shared media…</p>}
        {media?.length === 0 && (
          <div className="pulse-thread-empty">
            <FolderOpen size={27} />
            <p>No shared files yet</p>
          </div>
        )}
        <div className="pulse-media-grid">
          {media?.map((item) => {
            const Icon = kinds[item.type as keyof typeof kinds] || FileText;
            const label =
              item.type === "file"
                ? "File"
                : item.type === "audio"
                  ? "Voice note"
                  : item.type === "video"
                    ? "Video"
                    : "Photo";
            const date = new Date(item.createdAt).toLocaleDateString([], {
              month: "short",
              day: "numeric",
            });
            return (
              <button
                key={item._id}
                type="button"
                className="pulse-media-item"
                aria-label={label + " from " + date}
                onClick={() => {
                  onJump(item._id);
                  onClose();
                }}
              >
                <span className="pulse-media-thumb">
                  <Icon size={28} aria-hidden="true" />
                  {item.type === "image" && (
                    <MediaImage source={item.content} />
                  )}
                </span>
                <span>
                  {label} · {date}
                </span>
              </button>
            );
          })}
        </div>
        {hasMore && (
          <button
            className="pulse-text-button mt-3"
            disabled={pending}
            onClick={async () => {
              setPending(true);
              try {
                await load(media?.at(-1)?._id);
              } finally {
                setPending(false);
              }
            }}
          >
            {pending ? "Loading…" : "Load more"}
          </button>
        )}
      </div>
    </Dialog>
  );
}
