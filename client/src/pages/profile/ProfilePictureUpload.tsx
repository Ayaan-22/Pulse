import { useRef, useState } from "react";
import { Camera } from "lucide-react";
import api, { errorMessage } from "../../lib/api";
import MediaImage from "../../components/Media/MediaImage";
import toast from "react-hot-toast";

interface ProfilePictureUploadProps {
  currentAvatarUrl?: string;
  username: string;
  onUploaded: () => void;
  disabled?: boolean;
}

export default function ProfilePictureUpload({
  currentAvatarUrl,
  username,
  onUploaded,
  disabled,
}: ProfilePictureUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const formData = new FormData();
      formData.append("file", file);
      const { data } = await api.post("/uploads?avatar=true", formData, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      await api.patch("/users/me", { avatarUrl: data.url });
      onUploaded();
      toast.success("Profile photo updated");
    } catch (err) {
      const message = errorMessage(err, "Could not upload profile photo");
      setError(message);
      toast.error(message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  return (
    <div>
      <div className="relative group">
        <div className="pulse-avatar w-24 h-24 rounded-2xl text-3xl">
          {currentAvatarUrl ? (
            <MediaImage
              source={currentAvatarUrl}
              alt=""
              className="w-full h-full object-cover"
            />
          ) : (
            username[0]?.toUpperCase() || "?"
          )}
        </div>
        {!disabled && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFile}
              disabled={uploading}
            />
            <button
              type="button"
              aria-label="Change profile photo"
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="pulse-profile-camera"
            >
              {uploading ? (
                <span aria-hidden="true">…</span>
              ) : (
                <Camera size={16} />
              )}
            </button>
          </>
        )}
      </div>
      {error && (
        <p className="text-error text-sm mt-2" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
