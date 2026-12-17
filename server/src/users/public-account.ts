import type { UserDocument } from './schemas/user.schema';

export function publicAccount(user: UserDocument) {
  return {
    _id: user._id.toString(),
    username: user.username,
    email: user.email,
    avatarUrl: user.avatarUrl,
    bio: user.bio,
    status: user.status,
    isOnline: user.isOnline,
    isInvisible: user.isInvisible,
    hideLastSeen: user.hideLastSeen,
    showReadReceipts: user.showReadReceipts,
    lastSeen: user.lastSeen,
    isAdmin: user.isAdmin,
    isModerator: user.isModerator,
    temporaryStatus:
      user.temporaryStatus?.expiresAt > new Date()
        ? user.temporaryStatus
        : undefined,
  };
}
