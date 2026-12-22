const labels = ["Invest", "Plan", "Launch", "Grow", "Scale", "Sustain", "Prosper", "Review"];
const growth = [0.86, 0.62, 0.9, 0.7, 0.58, 0.95, 0.66, 0.8];
const stability = [0.6, 0.88, 0.64, 0.92, 0.82, 0.6, 0.9, 0.56];

const C = 200;
const R = 130;

function point(i: number, r: number): [number, number] {
  const a = (Math.PI * 2 * i) / labels.length - Math.PI / 2;
  return [C + Math.cos(a) * r, C + Math.sin(a) * r];
}

/** Closed smooth path through the points (Catmull-Rom to cubic Bézier). */
function blob(values: number[]): string {
  const pts = values.map((v, i) => point(i, v * R));
  const n = pts.length;
  const at = (i: number): [number, number] => pts[((i % n) + n) % n] ?? [C, C];
  let d = `M${at(0)[0].toFixed(1)},${at(0)[1].toFixed(1)}`;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0]?.toFixed(1)},${c1[1]?.toFixed(1)} ${c2[0]?.toFixed(1)},${c2[1]?.toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return `${d}Z`;
}

export function RadarChart() {
  return (
    <figure className="mx-auto w-full max-w-[420px]">
      <svg viewBox="0 0 400 400" role="img" aria-label="Illustration of balanced growth and stability across the business journey" className="w-full">
        {[1, 0.66, 0.33].map((k) => (
          <circle key={k} cx={C} cy={C} r={R * k} fill="none" className="stroke-foreground/10" />
        ))}
        {labels.map((l, i) => {
          const [x, y] = point(i, R);
          const [lx, ly] = point(i, R + 26);
          return (
            <g key={l}>
              <line x1={C} y1={C} x2={x} y2={y} className="stroke-foreground/10" />
              <text x={lx} y={ly} textAnchor="middle" dominantBaseline="middle" className="fill-muted-foreground text-[10px]">
                {l}
              </text>
            </g>
          );
        })}
        <path d={blob(growth)} className="fill-gold/85" />
        <path d={blob(stability)} className="fill-blue/60 mix-blend-multiply" />
      </svg>
      <figcaption className="mt-4 flex justify-center gap-8 text-[11px] font-medium tracking-[0.04em] uppercase">
        <span className="inline-flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-blue" /> Stability
        </span>
        <span className="inline-flex items-center gap-2">
          <span className="size-1.5 rounded-full bg-gold" /> Growth
        </span>
      </figcaption>
    </figure>
  );
}
