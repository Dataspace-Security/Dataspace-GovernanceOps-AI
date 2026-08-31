"use client";

import Image from "next/image";
import { Lock } from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { motion, useInView, useMotionValue, useSpring } from "framer-motion";

/* ──────────────────────────────────────────────────────
   Spring physics config
   ────────────────────────────────────────────────────── */
export const SPRING = {
  soft: { stiffness: 80, damping: 20, mass: 1 },
  wobbly: { stiffness: 60, damping: 10, mass: 1 },
  stiff: { stiffness: 200, damping: 20, mass: 1 },
} as const;

/* ──────────────────────────────────────────────────────
   useReveal — legacy scroll observer (kept for Counter)
   ────────────────────────────────────────────────────── */
export function useReveal(threshold = 0.15) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setVisible(true);
          obs.disconnect();
        }
      },
      { threshold },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [threshold]);
  return { ref, visible };
}

/* ──────────────────────────────────────────────────────
   Reveal — smooth Framer Motion reveal wrapper
   ────────────────────────────────────────────────────── */
export function Reveal({
  children,
  delay = 0,
  className = "",
  direction = "up",
  duration = 0.8,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  direction?: "up" | "down" | "left" | "right" | "scale";
  duration?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-10% 0px" });

  const offsetMap = {
    up: 40,
    down: -30,
    left: -30,
    right: 30,
    scale: 0,
  };
  const offset = offsetMap[direction];
  const x = direction === "left" || direction === "right" ? offset : 0;
  const y = direction === "up" || direction === "down" ? offset : 0;
  const scale = direction === "scale" ? 0.9 : 1;

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y, x, scale }}
      animate={
        isInView
          ? { opacity: 1, y: 0, x: 0, scale: 1 }
          : { opacity: 0, y, x, scale }
      }
      transition={{ duration, delay: delay / 1000, ease: [0.16, 1, 0.3, 1] }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

/* ──────────────────────────────────────────────────────
   Animated counter
   ────────────────────────────────────────────────────── */
export function Counter({
  end,
  suffix = "",
  label,
  icon: Icon,
}: {
  end: number;
  suffix?: string;
  label: string;
  icon: React.ElementType;
}) {
  const [n, setN] = useState(0);
  const [counting, setCounting] = useState(false);
  const { ref, visible } = useReveal();

  useEffect(() => {
    if (!visible) return;
    const timer = window.setTimeout(() => {
      setCounting(true);
      let start = 0;
      const dur = 1800;
      const step = 16;
      const inc = end / (dur / step);
      const interval = window.setInterval(() => {
        start += inc;
        if (start >= end) {
          setN(end);
          window.clearInterval(interval);
        } else setN(Math.floor(start));
      }, step);
      window.setTimeout(() => window.clearInterval(interval), dur + step);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [visible, end]);

  return (
    <div ref={ref} className="flex flex-col items-center text-center">
      <span className="bg-primary/10 text-primary grid h-14 w-14 place-items-center rounded-2xl">
        <Icon className="h-7 w-7" />
      </span>
      <p className="text-primary mt-5 text-5xl font-extrabold tracking-tight">
        {counting ? n : "0"}
        {suffix}
      </p>
      <p className="text-muted-foreground mt-2 text-sm font-medium">{label}</p>
    </div>
  );
}

/* ──────────────────────────────────────────────────────
   BrowserFrame — screenshot with subtle 3D tilt on hover
   ────────────────────────────────────────────────────── */
export function BrowserFrame({
  src,
  alt,
  url,
  priority = false,
  className,
}: {
  src: string;
  alt: string;
  url: string;
  priority?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { once: true, margin: "-5% 0px" });

  const rotateX = useMotionValue(0);
  const rotateY = useMotionValue(0);
  const springRotateX = useSpring(rotateX, SPRING.stiff);
  const springRotateY = useSpring(rotateY, SPRING.stiff);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    rotateY.set((x - 0.5) * 4);
    rotateX.set(-(y - 0.5) * 4);
  };

  const handleMouseLeave = () => {
    rotateX.set(0);
    rotateY.set(0);
  };

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 40 }}
      animate={isInView ? { opacity: 1, y: 0 } : { opacity: 0, y: 40 }}
      transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
      onMouseMove={handleMouseMove}
      onMouseLeave={handleMouseLeave}
      style={{
        rotateX: springRotateX,
        rotateY: springRotateY,
        perspective: 1200,
      }}
      className={[
        "group border-border relative overflow-hidden rounded-2xl border shadow-lg transition-shadow duration-300 hover:shadow-2xl",
        className ?? "",
      ].join(" ")}
    >
      {/* Browser chrome */}
      <div className="border-border bg-surface-muted flex items-center gap-2 border-b px-4 py-2.5">
        <span className="flex gap-1.5" aria-hidden>
          <span className="h-3 w-3 rounded-full bg-[#ff5f57] transition-transform group-hover:scale-110" />
          <span className="h-3 w-3 rounded-full bg-[#febc2e] transition-transform group-hover:scale-110" />
          <span className="h-3 w-3 rounded-full bg-[#28c840] transition-transform group-hover:scale-110" />
        </span>
        <span className="bg-card text-muted-foreground border-border mx-auto flex items-center gap-1.5 rounded-md border px-3 py-0.5 text-[11px]">
          <Lock className="h-2.5 w-2.5" />
          {url}
        </span>
      </div>
      {/* Screenshot image — no gradient overlay on hover */}
      <div className="relative">
        <Image
          src={src}
          alt={alt}
          width={1440}
          height={900}
          priority={priority}
          className="block w-full"
        />
      </div>
    </motion.div>
  );
}

/* ──────────────────────────────────────────────────────
   FloatingOrbs — background decoration
   ────────────────────────────────────────────────────── */
export function FloatingOrbs() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        className="from-primary/20 to-accent/10 absolute -top-40 -right-40 h-[500px] w-[500px] rounded-full bg-gradient-to-br blur-3xl"
        style={{ animation: "float 20s ease-in-out infinite" }}
      />
      <div
        className="from-accent/15 to-primary/10 absolute -bottom-32 -left-32 h-[400px] w-[400px] rounded-full bg-gradient-to-tr blur-3xl"
        style={{ animation: "float 25s ease-in-out infinite reverse" }}
      />
      <div
        className="from-violet/10 absolute top-1/4 left-1/3 h-[300px] w-[300px] rounded-full bg-gradient-to-br to-transparent blur-2xl"
        style={{ animation: "float 18s ease-in-out infinite 5s" }}
      />
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage:
            "radial-gradient(circle, #534ab7 1px, transparent 1px)",
          backgroundSize: "40px 40px",
        }}
      />
    </div>
  );
}

/* ──────────────────────────────────────────────────────
   TrustStrip — logo strip with staggered reveal
   ────────────────────────────────────────────────────── */
export function TrustStrip({ logos }: { logos?: string[] }) {
  const defaultLogos = [
    "Fintech India",
    "Healthcare",
    "Manufacturing",
    "SaaS",
    "Consulting",
    "BFSI",
    "Insurance",
    "EdTech",
  ];
  const items = logos ?? defaultLogos;

  return (
    <div className="border-border bg-surface-muted/50 border-t border-b backdrop-blur-sm">
      <div className="layout-container flex flex-wrap items-center justify-center gap-x-10 gap-y-4 py-6">
        <p className="text-muted-foreground text-xs font-semibold tracking-widest uppercase">
          Trusted by teams at
        </p>
        {items.map((l: string, i: number) => (
          <motion.span
            key={l}
            initial={{ opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.3 + i * 0.05, duration: 0.4 }}
            className="text-text-tertiary hover:text-foreground text-sm font-semibold tracking-tight transition-colors"
          >
            {l}
          </motion.span>
        ))}
      </div>
    </div>
  );
}
