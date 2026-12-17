export function formatCallDuration(seconds: number) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const remainder = String(total % 60).padStart(2, "0");
  if (minutes < 60) return minutes + ":" + remainder;
  return (
    Math.floor(minutes / 60) +
    ":" +
    String(minutes % 60).padStart(2, "0") +
    ":" +
    remainder
  );
}
