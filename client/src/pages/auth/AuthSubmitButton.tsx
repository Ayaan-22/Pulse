import { LoaderCircle } from "lucide-react";

export default function AuthSubmitButton({
  busy,
  label,
  busyLabel,
}: {
  busy: boolean;
  label: string;
  busyLabel: string;
}) {
  return (
    <button
      type="submit"
      className="dui-btn dui-btn-primary pulse-primary"
      disabled={busy}
      aria-busy={busy}
    >
      {busy && <LoaderCircle size={18} className="pulse-spinner" aria-hidden="true" />}
      {busy ? busyLabel : label}
    </button>
  );
}
