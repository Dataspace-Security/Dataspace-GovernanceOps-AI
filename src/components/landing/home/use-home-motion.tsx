"use client";

import { useEffect } from "react";

/** Count-up duration for the stat / impact numbers. */
const COUNT_MS = 1400;
/** Reveal once the element's top is within this fraction of the viewport. */
const REVEAL_RATIO = 0.9;

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Ease-out so counters decelerate into their final value. */
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);

function runCounter(el: HTMLElement) {
  const target = Number(el.dataset.count ?? "0");
  const suffix = el.dataset.suffix ?? "";
  if (!Number.isFinite(target)) return;

  if (prefersReducedMotion() || target === 0) {
    el.textContent = `${target}${suffix}`;
    return;
  }

  const start = performance.now();
  const tick = (now: number) => {
    const progress = Math.min((now - start) / COUNT_MS, 1);
    el.textContent = `${Math.round(target * easeOut(progress))}${suffix}`;
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/**
 * Grows the framework progress bars to their `data-fill` percentage.
 *
 * The CSS already renders each bar at its true width (via the `--fill` custom
 * property) so a JS failure still shows honest numbers. To animate, collapse to
 * zero first, then let the next frame transition out to the real value.
 */
function fillBars(root: HTMLElement) {
  const bars = root.querySelectorAll<HTMLElement>("[data-fill]");
  if (bars.length === 0) return;

  bars.forEach((bar) => {
    bar.style.transition = "none";
    bar.style.width = "0%";
  });

  requestAnimationFrame(() => {
    bars.forEach((bar) => {
      bar.style.transition = "";
      bar.style.width = `${bar.dataset.fill}%`;
    });
  });
}

function reveal(el: HTMLElement) {
  el.classList.add("in");
  el.querySelectorAll<HTMLElement>("[data-count]").forEach(runCounter);
  fillBars(el);
}

/**
 * Drives the landing page's scroll choreography:
 *
 * - adds `.in` to `.rv` elements once they reach the fold (the CSS owns the
 *   actual transition),
 * - counts `[data-count]` numbers up as their band appears,
 * - grows `[data-fill]` progress bars inside the product mockups.
 *
 * Implemented as a rAF-throttled sweep rather than an IntersectionObserver on
 * purpose: an observer drops elements that are scrolled past between two
 * callbacks, which left whole sections of this page permanently invisible
 * after a fast flick-scroll or a jump to an anchor. The sweep re-checks every
 * pending element, so content can never be stranded hidden. Elements are
 * dropped from the pending set once revealed, and the listeners detach when
 * the set empties.
 */
export function useHomeMotion() {
  useEffect(() => {
    const pending = new Set(
      document.querySelectorAll<HTMLElement>(".lp .rv:not(.in)"),
    );
    if (pending.size === 0) return;

    // Reduced motion: show everything at once, no scroll work at all.
    if (prefersReducedMotion()) {
      pending.forEach(reveal);
      return;
    }

    let frame = 0;

    const sweep = () => {
      frame = 0;
      const limit = window.innerHeight * REVEAL_RATIO;
      for (const el of pending) {
        const { top, bottom } = el.getBoundingClientRect();
        // Reveal anything at or above the fold — including elements already
        // scrolled past (bottom < 0), which an observer would have missed.
        if (top < limit && bottom > -window.innerHeight) {
          reveal(el);
          pending.delete(el);
        } else if (bottom <= -window.innerHeight) {
          // Far above the viewport (anchor jump): show it, skip the animation.
          el.classList.add("in");
          el.querySelectorAll<HTMLElement>("[data-count]").forEach((n) => {
            n.textContent = `${n.dataset.count ?? ""}${n.dataset.suffix ?? ""}`;
          });
          fillBars(el);
          pending.delete(el);
        }
      }
      if (pending.size === 0) detach();
    };

    const schedule = () => {
      if (frame) return;
      frame = requestAnimationFrame(sweep);
    };

    function detach() {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      if (frame) cancelAnimationFrame(frame);
      frame = 0;
    }

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule, { passive: true });
    sweep();

    return detach;
  }, []);
}

/**
 * Renders nothing — it exists so the landing page can stay a Server Component
 * while still wiring up the scroll choreography on the client.
 */
export function HomeMotion() {
  useHomeMotion();
  return null;
}
