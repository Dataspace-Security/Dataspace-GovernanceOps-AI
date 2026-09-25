import {
  HomeCapabilities,
  HomeCta,
  HomeDna,
  HomeFaq,
  HomeHero,
  HomeHowItWorks,
  HomeImpact,
  HomeIndustries,
  HomeIntegrations,
  HomeMotion,
  HomePreview,
  HomePricingTeaser,
  HomeProducts,
  HomeSolutions,
  HomeStats,
  HomeTrust,
  HomeVoices,
} from "@/components/landing/home";
import "../landing.css";

/**
 * Marketing home page.
 *
 * Every section is a Server Component; `HomeMotion` is the only client island
 * and exists purely to drive the scroll reveals, counters and progress bars.
 * All layout lives in `landing.css`, scoped under the `.lp` wrapper below.
 */
export default function HomePage() {
  return (
    <div className="lp">
      {/* Without JS the reveal classes never resolve, so pin them visible. */}
      <noscript>
        <style>{`.lp .rv{opacity:1!important;transform:none!important}.lp .an,.lp .fcard{opacity:1!important;animation:none!important}`}</style>
      </noscript>
      <HomeMotion />
      <HomeHero />
      <HomeIndustries />
      <HomeStats />
      <HomePreview />
      <HomeIntegrations />
      <HomeSolutions />
      <HomeProducts />
      <HomeCapabilities />
      <HomeHowItWorks />
      <HomeTrust />
      <HomeImpact />
      <HomeDna />
      <HomeVoices />
      <HomePricingTeaser />
      <HomeFaq />
      <HomeCta />
    </div>
  );
}
