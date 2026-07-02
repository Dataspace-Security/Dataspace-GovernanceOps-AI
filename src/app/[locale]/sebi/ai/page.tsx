import { AiPageContent } from "../../ai/AiPageContent";

export const dynamic = "force-dynamic";

/** SEBI CSCRF AI Advisor — the SEBI-workspace counterpart to /ai (DPDP). */
export default async function SebiAiPage() {
  return <AiPageContent framework="sebi_cscrf" />;
}
