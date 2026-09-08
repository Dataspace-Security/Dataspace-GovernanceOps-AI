import { FileText } from "lucide-react";

/**
 * Bare not-found for embed widgets — shown when a token is invalid, or the
 * notice/consent page is unpublished or its public link is disabled. Renders
 * inside the chrome-less embed layout so a customer's iframe never shows the
 * app's full 404 page.
 */
export default function EmbedNotFound() {
  return (
    <div className="flex min-h-[280px] flex-col items-center justify-center p-8 text-center">
      <span className="bg-muted text-muted-foreground grid h-12 w-12 place-items-center rounded-2xl">
        <FileText className="h-6 w-6" aria-hidden="true" />
      </span>
      <h1 className="text-foreground mt-4 text-base font-semibold">
        Notice not available
      </h1>
      <p className="text-muted-foreground mt-1 max-w-xs text-sm leading-relaxed">
        This page is not published yet, or its public link has been disabled.
      </p>
    </div>
  );
}
