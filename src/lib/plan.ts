// Pure plan arithmetic for on-screen previews. The database enforces the real rules;
// every rate and amount passed in here comes from the plan settings stored there.

const round2 = (n: number) => Math.round(n * 100) / 100;

export const money = (n: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }).format(n);

export const rupees = (n: number) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 0, maximumFractionDigits: 2 }).format(n);

export const PAY_METHODS = ["bank", "upi", "crypto"] as const;
export type PayMethod = (typeof PAY_METHODS)[number];
export const methodLabel = (method: string | null) =>
  method === "bank" ? "Bank" : method === "upi" ? "UPI" : method === "crypto" ? "Crypto" : "—";

/** Bank and UPI move rupees; crypto moves dollars. */
export const methodCurrency = (method: PayMethod) => (method === "crypto" ? "USD" : "INR");
export const paidMoney = (amount: number, currency: string | null) => (currency === "INR" ? rupees(amount) : money(amount));

/** Dollars credited for what a member paid, at the saved dollar rate. */
export const depositUsd = (method: PayMethod, paid: number, rate: number) => (method === "crypto" ? paid : round2(paid / rate));
/** What a member must pay, in the method's currency, for a dollar amount. */
export const usdToPaid = (method: PayMethod, usd: number, rate: number) => (method === "crypto" ? usd : round2(usd * rate));

/** Charge, net amount and what is actually sent for a withdrawal. */
export function withdrawalBreakdown(amount: number, chargePct: number, rate: number, method: PayMethod) {
  const charge = round2((amount * chargePct) / 100);
  const net = round2(amount - charge);
  return { charge, net, payout: usdToPaid(method, net, rate), currency: methodCurrency(method) };
}

/** Returns why a top-up amount is not allowed, or null when it is. */
export function topupError(amount: number, min: number, step: number): string | null {
  if (!Number.isFinite(amount) || amount < min) return `The minimum top-up is ${money(min)}`;
  if (Math.round(amount * 100) % Math.round(step * 100) !== 0) return `Top-ups must be in multiples of ${money(step)}`;
  return null;
}

export const monthlyRoi = (principal: number, ratePct: number) => round2((principal * ratePct) / 100);

/** Whole months between two dates (a month counts once its day of the month comes round again). */
export function completedMonths(start: Date, now: Date) {
  const months = (now.getFullYear() - start.getFullYear()) * 12 + (now.getMonth() - start.getMonth()) - (now.getDate() < start.getDate() ? 1 : 0);
  return Math.max(0, months);
}

/** Whole days from one calendar date to another. */
const daysBetween = (start: Date, now: Date) =>
  Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - Date.UTC(start.getFullYear(), start.getMonth(), start.getDate())) / 86_400_000);

/** Payouts that have fallen due: the first after firstDays, then one every cycleDays. */
export function payoutsDue(start: Date, now: Date, firstDays: number, cycleDays: number) {
  const days = daysBetween(start, now);
  return days < firstDays ? 0 : Math.floor((days - firstDays) / cycleDays) + 1;
}

/** Estimated ROI an investment has earned so far: one payout of ROI for each payout that has fallen due. */
export const earnedToDate = (amount: number, ratePct: number, start: Date, now: Date, firstDays: number, cycleDays: number) =>
  round2(monthlyRoi(amount, ratePct) * payoutsDue(start, now, firstDays, cycleDays));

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

// 60-month cashback from the business plan: 0.5% of the investment slab each month, for 60 months.
export const CASHBACK_MONTHS = 60;
export const CASHBACK_MONTHLY_PCT = 0.5;
export const CASHBACK_SLABS_INR = [50_000, 100_000, 200_000, 500_000, 1_000_000, 1_500_000, 2_000_000, 2_500_000, 5_000_000, 10_000_000];
export const cashbackMonthly = (slabInr: number) => round2((slabInr * CASHBACK_MONTHLY_PCT) / 100);

/** The member's cashback slab is the highest one their investment (in rupees) has reached. */
export function cashbackPreview(investedUsd: number, usdInrRate: number, activatedAt: Date | null, now: Date) {
  const investedInr = round2(investedUsd * usdInrRate);
  const slab = CASHBACK_SLABS_INR.filter((s) => investedInr >= s).at(-1) ?? null;
  return {
    investedInr,
    slab,
    monthly: slab === null ? 0 : cashbackMonthly(slab),
    next: CASHBACK_SLABS_INR.find((s) => s > investedInr) ?? null,
    monthsDone: activatedAt ? Math.min(CASHBACK_MONTHS, completedMonths(activatedAt, now)) : 0,
  };
}
