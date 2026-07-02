import { AiPageContent } from "./AiPageContent";

export const dynamic = "force-dynamic";

/** DPDP AI Advisor. The SEBI CSCRF advisor lives at /sebi/ai. */
export default async function AiCopilotPage() {
  return <AiPageContent framework="dpdp" />;
}
