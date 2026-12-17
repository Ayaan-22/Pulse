import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";

export default function TypingIndicator() {
  const typingUsers = useChatStore((state) => state.typingUsers);
  const user = useAuthStore((state) => state.user);

  const typingUsernames = Array.from(typingUsers.values()).filter(
    (username) => username !== user?.username,
  );

  if (typingUsernames.length === 0) return null;

  const displayText =
    typingUsernames.length === 1
      ? `${typingUsernames[0]} is typing`
      : typingUsernames.length === 2
        ? `${typingUsernames[0]} and ${typingUsernames[1]} are typing`
        : `${typingUsernames.length} people are typing`;

  return (
    <div className="pulse-typing pulse-enter" role="status">
      <span aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
      {displayText}
    </div>
  );
}
