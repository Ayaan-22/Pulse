import { Download, FileText } from "lucide-react";
import { useAttachment } from "../../hooks/useAttachment";

export default function DocumentViewer({ url }: { url: string }) {
  const { url: download, name, failed } = useAttachment(url);
  if (!download) return <span role="status">{failed ? "File unavailable" : "Loading file…"}</span>;
  return (
    <a href={download} download={name || "attachment"} className="pulse-download">
      <FileText size={18} className="shrink-0" />
      <span className="truncate">{name || "Download attachment"}</span>
      <Download size={15} className="shrink-0" />
    </a>
  );
}
