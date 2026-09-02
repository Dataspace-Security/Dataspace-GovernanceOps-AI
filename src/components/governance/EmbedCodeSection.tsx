"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { Code2, Copy, Check } from "lucide-react";
import { cn } from "@/lib/utils";

type EmbedMode = "iframe" | "script";

/**
 * Shared "embed on your website" block for the Notice and Consent consoles.
 * Shows the generated iframe **and** script snippet (toggle) on the left and a
 * live preview of the actual embed on the right. Everything is derived from the
 * public embed URL — no hardcoded content.
 */
export function EmbedCodeSection({
  embedUrl,
  title,
  label,
  notReadyMessage,
}: {
  embedUrl: string | null;
  title: string;
  /** Optional heading; defaults to "<title> — embed on your website". */
  label?: string;
  notReadyMessage?: string;
}) {
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState<EmbedMode>("iframe");

  if (!embedUrl) {
    if (!notReadyMessage) return null;
    return (
      <div className="border-border text-muted-foreground mt-3 rounded-md border border-dashed p-3 text-xs">
        <Code2 className="text-text-tertiary mr-1.5 inline h-3.5 w-3.5" />
        {notReadyMessage}
      </div>
    );
  }

  const iframeCode = `<iframe
  src="${embedUrl}"
  title="${title}"
  width="100%"
  height="600"
  frameborder="0"
  style="border: 1px solid #e5e7eb; border-radius: 8px;"
></iframe>`;

  const scriptCode = `<div id="dataspace-embed"></div>
<script>
  (function () {
    var mount = document.getElementById("dataspace-embed");
    var frame = document.createElement("iframe");
    frame.src = "${embedUrl}";
    frame.title = "${title}";
    frame.width = "100%";
    frame.height = "600";
    frame.setAttribute("frameborder", "0");
    frame.style.cssText = "border:1px solid #e5e7eb;border-radius:8px;";
    mount.appendChild(frame);
  })();
</script>`;

  const code = mode === "iframe" ? iframeCode : scriptCode;

  async function copyToClipboard(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success("Embed code copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Failed to copy");
    }
  }

  return (
    <div className="border-border mt-3 rounded-md border p-3">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-text-secondary flex items-center gap-1.5 text-xs font-semibold">
          <Code2 className="h-3.5 w-3.5" />
          {label ?? `${title} — embed on your website`}
        </p>
        <div className="border-border inline-flex rounded-full border p-0.5">
          {(["iframe", "script"] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={cn(
                "rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize transition",
                mode === m
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-3 lg:grid-cols-2">
        {/* Left: copyable snippet */}
        <div className="flex min-w-0 flex-col">
          <pre className="border-border bg-muted/50 max-h-56 flex-1 overflow-auto rounded border p-2 text-[11px] leading-relaxed">
            {code}
          </pre>
          <button
            type="button"
            onClick={() => copyToClipboard(code)}
            className="bg-primary text-primary-foreground mt-2 inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" /> Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" /> Copy {mode} code
              </>
            )}
          </button>
        </div>

        {/* Right: live preview of the actual embed */}
        <div className="flex min-w-0 flex-col">
          <p className="text-text-secondary mb-1.5 text-[11px] font-semibold">
            Live preview
          </p>
          <iframe
            src={embedUrl}
            title={`${title} preview`}
            className="border-border h-56 w-full flex-1 rounded border bg-white"
          />
        </div>
      </div>
    </div>
  );
}
