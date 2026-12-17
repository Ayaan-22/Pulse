import { useAttachment } from "../../hooks/useAttachment";

interface VideoPlayerProps {
  url: string;
  className?: string;
}

export default function VideoPlayer({ url, className = "" }: VideoPlayerProps) {
  const { url: src, failed } = useAttachment(url);
  if (!src) return <span role="status">{failed ? "Video unavailable" : "Loading video…"}</span>;
  return (
    <video
      controls
      playsInline
      className={`max-w-xs rounded-lg ${className}`}
      src={src}
    >
      Your browser does not support the video tag.
    </video>
  );
}
