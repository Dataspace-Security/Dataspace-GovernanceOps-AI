/**
 * Dependency-tier phasing for the Controls roadmap view. A control's tier is its
 * longest prerequisite chain depth: tier 0 = no prerequisites (start here),
 * tier N = depends on something at tier N-1. Grouping controls by tier yields a
 * natural "phase journey" where later phases unlock as earlier ones are met —
 * used when an assessment has no AI-authored roadmap.
 *
 * Pure + dependency-only: `deps` maps a control code to the codes it depends on.
 * Prerequisites outside the map (not in scope) are ignored; cycles are broken
 * defensively (a control on a cycle resolves to tier 0 rather than looping).
 */
export function assignControlTiers(
  deps: Record<string, string[]>,
): Record<string, number> {
  const tier: Record<string, number> = {};
  const path: string[] = []; // current DFS stack, in order
  const onPath = new Set<string>();
  const cyclic = new Set<string>(); // nodes proven to sit on a cycle

  const compute = (code: string): number => {
    if (tier[code] !== undefined) return tier[code];
    const ds = deps[code];
    if (!ds || ds.length === 0) {
      tier[code] = 0;
      return 0;
    }
    if (onPath.has(code)) {
      // Back edge: every node from `code` up to the top of the path is on
      // the cycle. Mark them so they deterministically resolve to tier 0.
      for (let i = path.length - 1; i >= 0; i--) {
        cyclic.add(path[i]);
        if (path[i] === code) break;
      }
      return 0;
    }
    path.push(code);
    onPath.add(code);
    let maxPrereq = -1;
    for (const d of ds) {
      if (deps[d] === undefined) continue; // prerequisite out of scope
      maxPrereq = Math.max(maxPrereq, compute(d));
    }
    path.pop();
    onPath.delete(code);
    const t = cyclic.has(code) ? 0 : maxPrereq < 0 ? 0 : maxPrereq + 1;
    tier[code] = t;
    return t;
  };

  for (const code of Object.keys(deps)) compute(code);
  return tier;
}
