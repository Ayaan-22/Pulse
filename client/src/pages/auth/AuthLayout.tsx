import type { ReactNode } from "react";
import { useState } from "react";
import { Activity, AudioLines, CheckCheck, MessagesSquare, Palette } from "lucide-react";
import { Link } from "react-router-dom";
import ThemePicker from "../../components/Theme/ThemePicker";

function Brand({ mobile = false }: { mobile?: boolean }) {
  return (
    <Link
      to="/"
      className={"pulse-auth-brand" + (mobile ? " pulse-auth-mobile" : "")}
    >
      <span className="pulse-mark">
        <Activity size={21} />
      </span>{" "}
      Pulse
    </Link>
  );
}

export default function AuthLayout({ children }: { children: ReactNode }) {
  const [appearance, setAppearance] = useState(false);
  return (
    <main className="pulse-auth">
      <div className="pulse-auth-art">
        <Brand />
        <div className="pulse-auth-showcase">
          <div className="pulse-auth-graphic" aria-hidden="true">
            <div className="pulse-auth-orbit" />
            <div className="pulse-auth-orbit pulse-auth-orbit-inner" />
            <span className="pulse-auth-message pulse-auth-message-main">
              <MessagesSquare size={53} strokeWidth={1.35} />
            </span>
            <span className="pulse-auth-message pulse-auth-message-audio">
              <AudioLines size={29} strokeWidth={1.55} />
            </span>
            <span className="pulse-auth-message pulse-auth-message-read">
              <CheckCheck size={27} strokeWidth={1.6} />
            </span>
          </div>
          <h2>Keep in touch.</h2>
          <p>
            Send messages, share files, and make calls with the people you chat
            with.
          </p>
        </div>
        <div aria-hidden="true" />
      </div>
      <section className="pulse-auth-content">
        <button
          type="button"
          className="pulse-auth-appearance"
          aria-haspopup="dialog"
          onClick={() => setAppearance(true)}
        >
          <Palette size={18} aria-hidden="true" /> Appearance
        </button>
        <div className="pulse-auth-form pulse-enter">
          <Brand mobile />
          {children}
        </div>
      </section>
      {appearance && <ThemePicker onClose={() => setAppearance(false)} />}
    </main>
  );
}
