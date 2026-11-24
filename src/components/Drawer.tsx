"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Right-side slide-over drawer used across the ISO consoles for "New / Add"
 * forms and row detail views. Backdrop click, the ✕ button, and Escape all
 * close it. Renders nothing when `open` is false.
 *
 * Accessibility: a labelled modal dialog. On open, focus moves into the panel
 * (so screen readers announce it); Tab/Shift+Tab are trapped within the panel;
 * on close, focus is restored to whatever was focused before it opened.
 */
export function Drawer({
  open,
  onClose,
  title,
  subtitle,
  footer,
  children,
  ariaLabel,
}: {
  open: boolean;
  onClose: () => void;
  /** Header title (omit header entirely if both title and subtitle are absent). */
  title?: ReactNode;
  subtitle?: ReactNode;
  /** Sticky footer (e.g. Cancel + Save). */
  footer?: ReactNode;
  children: ReactNode;
  ariaLabel?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  // FE-02: read the latest onClose through a ref so the focus/keydown effect
  // does NOT re-run on every parent render. 32 of 33 call sites pass an
  // inline `onClose` (new identity each render); if the effect depended on
  // `onClose`, every keystroke in a drawer form re-ran the effect — its
  // cleanup jumped focus to the trigger and it re-fired `panel.focus()`, so
  // the input lost focus after each character.
  const onCloseRef = useRef(onClose);
  // Keep the ref current after every render (writing a ref inside render
  // trips the react-hooks/refs rule). By the time a keydown fires the ref
  // holds the latest onClose.
  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    // Capture the trigger BEFORE we move focus in, so we can restore it on
    // close. This runs only on the open->close transition (dep [open]), not
    // on re-renders while open.
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    // Move focus into the dialog so it is announced and keys are captured.
    panel?.focus();

    const visibleFocusables = () =>
      panel
        ? Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
            (el) => el.offsetParent !== null,
          )
        : [];

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (e.key !== "Tab") return;
      const items = visibleFocusables();
      if (items.length === 0) {
        e.preventDefault();
        panel?.focus();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (e.shiftKey && (active === first || active === panel)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
      // Restore focus to the trigger that opened the drawer (close only).
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? "drawer-title" : undefined}
        aria-label={!title ? ariaLabel : undefined}
        tabIndex={-1}
        className="bg-card border-border shadow-lift absolute inset-y-0 right-0 flex w-full max-w-lg flex-col border-l outline-none"
      >
        {(title || subtitle) && (
          <div className="border-border flex items-start justify-between gap-3 border-b px-5 py-3.5">
            <div className="min-w-0">
              {title && (
                <div id="drawer-title" className="font-semibold">
                  {title}
                </div>
              )}
              {subtitle && (
                <div className="text-text-tertiary mt-0.5 text-xs">
                  {subtitle}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="text-muted-foreground hover:text-foreground hover:bg-surface-muted rounded-btn shrink-0 p-1"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        )}
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="border-border flex items-center justify-end gap-2 border-t px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
