// Pure plan arithmetic for on-screen previews. The database enforces the real rules;
// every rate and amount passed in here comes from the plan settings stored there.

const round2 = (n: number) => Math.round(n * 100) / 100;

export const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n);

export const rupees = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

/** Returns why a top-up amount is not allowed, or null when it is. */
export function topupError(amount: number, min: number, step: number): string | null {
  if (!Number.isFinite(amount) || amount < min) return `The minimum top-up is ${money(min)}`;
  if (Math.round(amount * 100) % Math.round(step * 100) !== 0) return `Top-ups must be in multiples of ${money(step)}`;
  return null;
}

export const monthlyRoi = (principal: number, ratePct: number) => round2((principal * ratePct) / 100);

export type BrokerageLevel = { level: number; percent: number };
export type TeamLevel = { level: number; members: number; active: number; short_principal: number; volume: number };

/** Brokerage is a share of each level's monthly Short-Term ROI, never of the principal. */
export function brokeragePreview(levels: BrokerageLevel[], team: TeamLevel[], roiPct: number) {
  const rows = levels.map((l) => {
    const t = team.find((x) => x.level === l.level);
    const roi = monthlyRoi(t?.short_principal ?? 0, roiPct);
    return {
      level: l.level,
      percent: l.percent,
      members: t?.members ?? 0,
      active: t?.active ?? 0,
      principal: t?.short_principal ?? 0,
      roi,
      brokerage: round2((roi * l.percent) / 100),
    };
  });
  return {
    rows,
    total: round2(rows.reduce((s, r) => s + r.brokerage, 0)),
    totalPercent: round2(levels.reduce((s, l) => s + l.percent, 0)),
  };
}

export const teamTotals = (team: TeamLevel[]) => ({
  members: team.reduce((s, t) => s + t.members, 0),
  active: team.reduce((s, t) => s + t.active, 0),
  volume: round2(team.reduce((s, t) => s + t.volume, 0)),
});

/** Where a client count stands on a ladder of milestones (sorted by clients, ascending). */
export function milestoneProgress<T extends { clients: number }>(clients: number, milestones: T[]) {
  const sorted = [...milestones].sort((a, b) => a.clients - b.clients);
  const reached = sorted.filter((m) => clients >= m.clients);
  const current = reached.at(-1) ?? null;
  const next = sorted[reached.length] ?? null;
  const from = current?.clients ?? 0;
  const percent = next ? Math.min(100, Math.max(0, Math.round(((clients - from) / (next.clients - from)) * 100))) : 100;
  return { current, next, percent };
}
