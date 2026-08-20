import { notFound } from "next/navigation";

/**
 * Catch-all so unknown paths under `[locale]` (e.g. /en/does-not-exist) invoke
 * `[locale]/not-found.tsx` inside the locale layout instead of the root
 * HTTP-access fallback / DefaultLayout path.
 */
export default function CatchAllPage() {
  notFound();
}
