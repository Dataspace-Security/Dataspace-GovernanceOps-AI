import { IsoHubTabs } from "@/components/IsoHubTabs";

// Renders the per-hub sub-navigation tab bar above every ISO workspace page.
export default function IsoWorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <IsoHubTabs />
      {children}
    </>
  );
}
