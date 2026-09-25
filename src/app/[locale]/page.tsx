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
 *
 * Content is never hidden behind JavaScript: the entrance animations are pure
 * CSS, and the scroll reveals carry a CSS failsafe that forces them visible if
 * the reveal script has not run. See the MOTION SAFETY note in landing.css.
 */
export default function HomePage() {
  return (
    <div className="lp">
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
