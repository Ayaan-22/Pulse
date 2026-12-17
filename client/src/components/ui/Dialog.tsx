import {
  useLayoutEffect,
  useId,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import { X } from "lucide-react";

export default function Dialog({
  title,
  onClose,
  children,
  wide = false,
  drawer = false,
  closeLabel = "Close dialog",
  initialFocus,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  drawer?: boolean;
  closeLabel?: string;
  initialFocus?: RefObject<HTMLElement | null>;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedBackdrop = useRef(false);
  const heading = useId();
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    initialFocus?.current?.focus();
    return () => dialog?.close();
  }, [initialFocus]);

  const close = () => {
    const dialog = ref.current;
    if (!dialog || dialog.dataset.closing) return;
    dialog.dataset.closing = "true";
    const finish = () => {
      if (ref.current !== dialog) return;
      dialog.close();
      onClose();
    };
    const animations = dialog.getAnimations?.() ?? [];
    if (!animations.length) {
      finish();
      return;
    }
    void Promise.allSettled(
      animations.map((animation) => animation.finished),
    ).then(finish);
  };

  const isBackdrop = (event: React.MouseEvent<HTMLDialogElement>) => {
    if (event.target !== event.currentTarget) return false;
    const { left, right, top, bottom } =
      event.currentTarget.getBoundingClientRect();
    return (
      event.clientX < left ||
      event.clientX > right ||
      event.clientY < top ||
      event.clientY > bottom
    );
  };

  return (
    <dialog
      ref={ref}
      aria-labelledby={heading}
      className={
        "pulse-dialog" +
        (wide ? " pulse-dialog-wide" : "") +
        (drawer ? " pulse-dialog-drawer" : "")
      }
      onPointerDown={(event) => {
        pressedBackdrop.current = isBackdrop(event);
      }}
      onClick={(event) => {
        if (pressedBackdrop.current && isBackdrop(event)) close();
        pressedBackdrop.current = false;
      }}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
    >
      <header className="pulse-dialog-head">
        <h2 id={heading}>{title}</h2>
        <button
          type="button"
          className="dui-btn dui-btn-ghost pulse-icon"
          aria-label={closeLabel}
          onClick={close}
        >
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
