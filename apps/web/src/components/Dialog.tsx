import { useEffect, useRef, useId, type ReactNode, type Ref } from 'react';
import { Icon } from './Icon';
export function Dialog({
  title,
  closeLabel,
  onClose,
  children,
  wide = false,
  className = '',
  decoration,
  frameRef,
  closeOnBackdrop = true,
}: {
  title: string;
  closeLabel: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
  closeOnBackdrop?: boolean;
  className?: string;
  decoration?: ReactNode;
  frameRef?: Ref<HTMLDivElement>;
}) {
  const titleId = useId();
  const ref = useRef<HTMLDialogElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    const dialog = ref.current;
    const previous = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      dialog?.close();
      document.body.style.overflow = overflow;
      previous?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      className={`dialog ${wide ? 'dialog-wide' : ''} ${className}`}
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        close.current();
      }}
      onClick={(event) => {
        if (closeOnBackdrop && event.target === event.currentTarget)
          close.current();
      }}
    >
      {decoration}
      <div className="dialog-inner" ref={frameRef}>
        <div className="dialog-heading">
          <h2 id={titleId}>{title}</h2>
          <button
            className="icon-button"
            onClick={onClose}
            aria-label={closeLabel}
          >
            <Icon name="close" />
          </button>
        </div>
        <div className="dialog-body">{children}</div>
      </div>
    </dialog>
  );
}
