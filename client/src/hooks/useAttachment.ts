import { useEffect, useState } from "react";
import api from "../lib/api";

interface Attachment {
  source: string;
  url?: string;
  name?: string;
  blob?: Blob;
  failed?: boolean;
}

export function useAttachment(source?: string): Omit<Attachment, "source"> {
  const path = source?.match(/^\/(?:api\/)?uploads\/([\w.-]+)$/)?.[1];
  const [attachment, setAttachment] = useState<Attachment>();

  useEffect(() => {
    if (!path || !source) return;
    const controller = new AbortController();
    let objectUrl: string | undefined;
    void api
      .get<Blob>("/uploads/" + path, {
        signal: controller.signal,
        responseType: "blob",
      })
      .then(({ data, headers }) => {
        if (controller.signal.aborted) return;
        objectUrl = URL.createObjectURL(data);
        const disposition = String(headers["content-disposition"] || "");
        const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
        let name = disposition.match(/filename="([^"]+)"/i)?.[1] || path;
        if (encoded) {
          try {
            name = decodeURIComponent(encoded);
          } catch {
            /* Use the fallback filename. */
          }
        }
        setAttachment({ source, url: objectUrl, name, blob: data });
      })
      .catch(() => {
        if (!controller.signal.aborted) setAttachment({ source, failed: true });
      });
    return () => {
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [path, source]);

  if (path) return attachment?.source === source ? attachment : {};
  return {
    url: source && /^https?:\/\//i.test(source) ? source : undefined,
    failed: Boolean(source && !/^https?:\/\//i.test(source)),
  };
}
