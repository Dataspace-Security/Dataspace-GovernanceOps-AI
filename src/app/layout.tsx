/**
 * Pass-through root layout required so root `not-found.tsx` does not fall back
 * to Next.js `DefaultLayout` (bare `<html>/<body>`), which conflicts with the
 * document shell in `not-found` / `[locale]/layout` and causes hydration mismatches.
 *
 * Locale pages render their own `<html>` / `<body>` in `[locale]/layout.tsx`.
 * Root `not-found.tsx` and `global-error.tsx` supply their own document shells.
 */
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
