import type { ImgHTMLAttributes } from "react";
import { useAttachment } from "../../hooks/useAttachment";

type Props = Omit<ImgHTMLAttributes<HTMLImageElement>, "src"> & { source?: string; attachment?: boolean };

export default function MediaImage({ source, attachment, alt = "", className, ...props }: Props) {
  const { url, failed } = useAttachment(source);
  if (!url) {
    return attachment ? <span role="status" className="text-sm opacity-75">
      {failed ? "Image unavailable" : "Loading image…"}
    </span> : null;
  }
  return <img {...props} src={url} alt={alt} className={className} loading="lazy" referrerPolicy="no-referrer" />;
}
