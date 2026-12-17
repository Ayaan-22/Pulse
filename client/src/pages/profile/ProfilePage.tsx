import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { useAuthStore } from "../../store/useAuthStore";
import ThemePicker from "../../components/Theme/ThemePicker";
import { pushNotificationService } from "../../services/push-notification.service";
import { Button } from "../../components/ui/Button";
import { ArrowLeft, Palette, Bell, Loader2 } from "lucide-react";
import api from "../../lib/api";
import MediaImage from "../../components/Media/MediaImage";
import ProfilePictureUpload from "./ProfilePictureUpload";
import AccountSettings from "./AccountSettings";
import EditProfile from "./EditProfile";

interface ProfileUser {
  _id: string;
  username: string;
  avatarUrl?: string;
  bio?: string;
  status?: string;
  isOnline?: boolean;
  lastSeen?: string;
  temporaryStatus?: { message: string; expiresAt: string };
}

export default function ProfilePage() {
  const { id } = useParams<{ id?: string }>();
  const { user, checkAuth } = useAuthStore();
  const [publicProfile, setPublicProfile] = useState<ProfileUser | null>(null);
  const [publicLoading, setPublicLoading] = useState(true);
  const [showEdit, setShowEdit] = useState(false);
  const [appearance, setAppearance] = useState(false);
  const [notificationStatus, setNotificationStatus] = useState("");
  const isSelf = !id || id === user?._id;
  const profileUser = isSelf ? user : publicProfile;
  const loading =
    !isSelf &&
    (publicLoading || Boolean(publicProfile && publicProfile._id !== id));

  useEffect(() => {
    if (isSelf || !id) return;
    const controller = new AbortController();
    void api
      .get<ProfileUser>("/users/" + id, { signal: controller.signal })
      .then(({ data }) => {
        setPublicProfile(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) setPublicProfile(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setPublicLoading(false);
      });
    return () => controller.abort();
  }, [id, isSelf]);

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 size={32} className="animate-spin text-text-secondary" />
      </div>
    );
  }

  if (!profileUser) {
    return (
      <div className="min-h-screen bg-background flex flex-col items-center justify-center gap-4 p-4">
        <p className="text-text-secondary">Profile not found</p>
        <Link to="/">
          <Button variant="outline">Back to Chat</Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-text-primary pulse-profile">
      <header className="pulse-workspace-header">
        <Link
          to="/"
          className="flex items-center gap-2 text-text-secondary hover:text-text-primary transition-colors"
        >
          <ArrowLeft size={20} />
          <span>Back to inbox</span>
        </Link>
        {isSelf && <h1>Account settings</h1>}
        {isSelf && (
          <button
            type="button"
            className="pulse-icon"
            aria-label="Appearance"
            onClick={() => setAppearance(true)}
          >
            <Palette size={20} />
          </button>
        )}
      </header>

      <main
        className={
          isSelf
            ? "pulse-profile-grid"
            : "pulse-profile-grid pulse-profile-visitor"
        }
      >
        <section className="dui-card pulse-profile-card pulse-enter">
          <div className="pulse-profile-cover" aria-hidden="true" />
          <div className="pulse-profile-identity">
            {isSelf ? (
              <ProfilePictureUpload
                currentAvatarUrl={profileUser.avatarUrl}
                username={profileUser.username}
                onUploaded={checkAuth}
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-primary/20 flex items-center justify-center text-2xl font-bold text-primary overflow-hidden shrink-0">
                {profileUser.avatarUrl ? (
                  <MediaImage
                    source={profileUser.avatarUrl}
                    alt=""
                    className="w-full h-full object-cover"
                  />
                ) : (
                  profileUser.username[0]?.toUpperCase() || "?"
                )}
              </div>
            )}

            {isSelf ? (
              <h2>{profileUser.username}</h2>
            ) : (
              <h1>{profileUser.username}</h1>
            )}
            {profileUser.temporaryStatus?.message && (
              <p className="text-sm text-primary">
                {profileUser.temporaryStatus.message}
              </p>
            )}

            {(profileUser.status || profileUser.bio) && (
              <div className="w-full space-y-2 text-left">
                {profileUser.status && (
                  <p className="text-sm text-text-secondary">
                    {profileUser.status}
                  </p>
                )}
                {profileUser.bio && (
                  <p className="text-sm text-text-primary">{profileUser.bio}</p>
                )}
              </div>
            )}

            <div className="flex items-center gap-2 text-sm text-text-secondary">
              {profileUser.isOnline ? (
                <span className="pulse-presence" data-online="true">
                  Online
                </span>
              ) : profileUser.lastSeen ? (
                <span>
                  Last seen {new Date(profileUser.lastSeen).toLocaleString()}
                </span>
              ) : null}
            </div>

            {isSelf && (
              <div className="flex items-center gap-3 flex-wrap justify-center">
                <button
                  className="dui-btn dui-btn-primary pulse-primary"
                  onClick={() => setShowEdit(true)}
                >
                  Edit profile
                </button>
                <Button
                  variant="outline"
                  onClick={async () =>
                    setNotificationStatus(
                      await pushNotificationService.enable(),
                    )
                  }
                >
                  <Bell size={16} className="mr-2" /> Enable notifications
                </Button>
              </div>
            )}
            {notificationStatus && (
              <p className="text-sm text-text-secondary" role="status">
                {notificationStatus}
              </p>
            )}
          </div>
        </section>
        {isSelf && user && <AccountSettings user={user} />}
      </main>
      {appearance && <ThemePicker onClose={() => setAppearance(false)} />}
      {showEdit && (
        <EditProfile
          initialBio={profileUser.bio || ""}
          initialStatus={profileUser.status || ""}
          onClose={() => setShowEdit(false)}
          onSaved={checkAuth}
        />
      )}
    </div>
  );
}
