import type { Metadata } from "next";
import DocsPortal from "./DocsPortal";

export const metadata: Metadata = {
  title: "Documentation",
  description:
    "Product guides, governance workflows, and API reference for Dataspace GovernanceOps AI.",
};

export default function DocumentationPage() {
  return <DocsPortal />;
}
