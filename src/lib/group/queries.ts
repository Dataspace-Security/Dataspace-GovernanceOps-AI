import {
  getConsultantPortfolio,
  type PortfolioRow,
  type PortfolioSummary,
} from "@/lib/consultant/portfolio";

/**
 * Option B group rollup. The consultant portfolio aggregator already produces
 * exactly the rollup we need (each managed org's hub state + Trust Score +
 * overdue counts), keyed by the manager's engagement set. We reuse it verbatim,
 * forcing the *scoped* branch by passing a non-super role — so even a SUPER_ADMIN
 * brand manager sees only their OWN engagements in the Group cockpit, never the
 * platform-wide "all engagements" view (which is the consultant cockpit's job).
 */
export async function getGroupPortfolio(
  brandDpoUserId: string,
): Promise<{ rows: PortfolioRow[]; summary: PortfolioSummary }> {
  return getConsultantPortfolio(brandDpoUserId, "ADMIN");
}
