import { X, Image, Video, Music, FileText } from "lucide-react";
import { Button } from "../ui/Button";

function formatSize(bytes: number): string {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

interface FilePreviewProps {
  file: File;
  type: "image" | "video" | "audio" | "file";
  onUpload: () => void;
  onCancel: () => void;
  uploading?: boolean;
}

export default function FilePreview({
  file,
  type,
  onUpload,
  onCancel,
  uploading,
}: FilePreviewProps) {
  const previewUrl = type === "image" ? URL.createObjectURL(file) : null;

  const Icon =
    type === "image" ? Image : type === "video" ? Video : type === "audio" ? Music : FileText;

  return (
    <div className="flex items-center gap-3 p-3 bg-surface-variant text-text-primary rounded-lg border border-border">
      {type === "image" && previewUrl ? (
        <img
          src={previewUrl}
          alt=""
          className="w-14 h-14 rounded object-cover shrink-0"
          onLoad={() => URL.revokeObjectURL(previewUrl)}
        />
      ) : (
        <div className="w-14 h-14 rounded bg-surface-hover flex items-center justify-center shrink-0">
          <Icon size={24} className="text-text-secondary" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-white truncate">{file.name}</p>
        <p className="text-xs text-text-secondary">{formatSize(file.size)}</p>
      </div>
      <div className="flex gap-1 shrink-0">
        <Button size="sm" onClick={onUpload} disabled={uploading}>
          {uploading ? "…" : "Send"}
        </Button>
        <Button size="icon" variant="ghost" onClick={onCancel} disabled={uploading}>
          <X size={18} />
        </Button>
      </div>
    </div>
  );
}
