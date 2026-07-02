"use client";

import { useEffect, useRef, useState } from "react";
import { countUpValue } from "@/lib/ui/charts";

/**
 * Animated count-up. Renders the final value server-side (no CLS / SEO-safe),
 * then animates from 0 on mount. Honours prefers-reduced-motion.
 */
export function CountUp({
  to,
  duration = 1100,
  prefix = "",
  suffix = "",
  className,
}: {
  to: number;
  duration?: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const [val, setVal] = useState(to);
  const raf = useRef<number | null>(null);

  useEffect(() => {
    // State already initialises to the final value (SSR-safe, no CLS). Skip
    // animating when reduced motion is preferred; otherwise the first rAF tick
    // sets ~0 and eases up — setState only ever runs inside the callback.
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const start = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setVal(countUpValue(to, p));
      if (p < 1) raf.current = requestAnimationFrame(tick);
    };
    raf.current = requestAnimationFrame(tick);
    return () => {
      if (raf.current) cancelAnimationFrame(raf.current);
    };
  }, [to, duration]);

  return (
    <span className={className}>
      {prefix}
      {val.toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}
