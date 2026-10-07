import { useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

export function HelpHint({ text }: { text: string }) {
  const id = useId(),
    trigger = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const dismiss = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const host = open
    ? (trigger.current?.closest('dialog') ?? document.body)
    : null;
  const cancel = () => {
    clearTimeout(dismiss.current);
  };
  const leave = () => {
    cancel();
    dismiss.current = setTimeout(() => setOpen(false), 120);
  };
  useLayoutEffect(() => {
    if (!open || !host) return;
    const button = trigger.current!,
      hint = panel.current!;
    const position = () => {
      const anchor = button.getBoundingClientRect(),
        frame = host.getBoundingClientRect(),
        r = hint.getBoundingClientRect();
      const left = Math.max(
        frame.left + 14,
        Math.min(anchor.left - 14, frame.right - r.width - 14),
      );
      const below = anchor.bottom + 10;
      const top = Math.max(
        frame.top + 14,
        Math.min(
          below + r.height <= frame.bottom - 14
            ? below
            : anchor.top - r.height - 10,
          frame.bottom - r.height - 14,
        ),
      );
      hint.style.left = `${left - frame.left - host.clientLeft + host.scrollLeft}px`;
      hint.style.top = `${top - frame.top - host.clientTop + host.scrollTop}px`;
      hint.style.setProperty(
        '--hint-anchor',
        `${Math.max(18, Math.min(anchor.left + anchor.width / 2 - left, r.width - 18))}px`,
      );
    };
    const outside = (event: PointerEvent) => {
      if (
        !button.contains(event.target as Node) &&
        !hint.contains(event.target as Node)
      )
        setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setOpen(false);
      }
    };
    const scroll = (event: Event) => {
      if (event.target !== hint && !hint.contains(event.target as Node))
        setOpen(false);
    };
    position();
    const observer = new ResizeObserver(position);
    observer.observe(hint);
    observer.observe(host);
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('keydown', escape, true);
    document.addEventListener('scroll', scroll, true);
    window.addEventListener('resize', position);
    return () => {
      cancel();
      observer.disconnect();
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('keydown', escape, true);
      document.removeEventListener('scroll', scroll, true);
      window.removeEventListener('resize', position);
    };
  }, [open, host]);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className="account-help"
        aria-label={text}
        aria-describedby={open ? id : undefined}
        aria-expanded={open}
        onMouseEnter={() => {
          cancel();
          setOpen(true);
        }}
        onMouseLeave={leave}
        onFocus={() => {
          cancel();
          setOpen(true);
        }}
        onBlur={leave}
        onClick={() => {
          cancel();
          setOpen(true);
        }}
      >
        ?
      </button>
      {open &&
        host &&
        createPortal(
          <div
            ref={panel}
            id={id}
            role="tooltip"
            className="pocket-hint"
            onMouseEnter={cancel}
            onMouseLeave={leave}
          >
            {text}
          </div>,
          host,
        )}
    </>
  );
}
