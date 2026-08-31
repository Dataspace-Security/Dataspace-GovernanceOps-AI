"use client";

import { useEffect, useId, useState } from "react";
import { Link2 } from "lucide-react";
import { Button, inputClass } from "@/components/ui";
import { cn } from "@/lib/utils";

/** Normalize and validate a user-entered evidence URL. Returns null if invalid. */
export function normalizeEvidenceUrl(raw: string): string | null {
  let url = raw.trim();
  if (!url) return null;
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`;
  try {
    new URL(url);
    return url;
  } catch {
    return null;
  }
}

type EvidenceLinkModalProps = {
  open: boolean;
  busy?: boolean;
  onClose: () => void;
  onSubmit: (url: string) => void | Promise<void>;
};

export function EvidenceLinkModal({
  open,
  busy = false,
  onClose,
  onSubmit,
}: EvidenceLinkModalProps) {
  const titleId = useId();
  const inputId = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      setValue("");
      setError(null);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !busy) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy, onClose]);

  if (!open) return null;

  const submit = async () => {
    const url = normalizeEvidenceUrl(value);
    if (!url) {
      setError("Enter a valid URL (e.g. https://example.com/doc).");
      return;
    }
    setError(null);
    await onSubmit(url);
  };

  return (
    <div
      className="animate-in fade-in fixed inset-0 z-[100] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm duration-200"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !busy) onClose();
      }}
    >
      <div className="border-border bg-card shadow-lift w-full max-w-md space-y-4 rounded-xl border p-6">
        <div className="flex items-start gap-3">
          <div className="bg-primary/10 text-primary shrink-0 rounded-lg p-2.5">
            <Link2 className="h-5 w-5" aria-hidden />
          </div>
          <div className="min-w-0 space-y-1">
            <h2 id={titleId} className="text-base font-bold tracking-tight">
              Add evidence link
            </h2>
            <p className="text-muted-foreground text-xs leading-relaxed">
              Paste a full URL to a policy, screenshot, or other supporting
              document.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <label
            htmlFor={inputId}
            className="text-foreground text-xs font-semibold"
          >
            URL
          </label>
          <input
            id={inputId}
            type="url"
            inputMode="url"
            autoComplete="url"
            autoFocus
            placeholder="https://…"
            value={value}
            disabled={busy}
            aria-invalid={Boolean(error)}
            aria-describedby={error ? `${inputId}-error` : undefined}
            className={cn(inputClass)}
            onChange={(e) => {
              setValue(e.target.value);
              if (error) setError(null);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void submit();
              }
            }}
          />
          {error ? (
            <p id={`${inputId}-error`} className="text-danger text-xs">
              {error}
            </p>
          ) : (
            <p className="text-muted-foreground text-[11px]">
              Domains without https:// are accepted and prefixed automatically.
            </p>
          )}
        </div>

        <div className="border-border flex items-center justify-end gap-2 border-t pt-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={busy || !value.trim()}
            onClick={() => void submit()}
          >
            {busy ? "Saving…" : "Add link"}
          </Button>
        </div>
      </div>
    </div>
  );
}
