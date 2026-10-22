import { useId } from "react";
import { cn } from "@/lib/cn";

const TONES = {
  brand: { from: "#8cc0d3", to: "#3f86a0", line: "#3f86a0", soft: "rgba(80,147,172,0.22)" },
  secondary: { from: "#d9a9cc", to: "#a06b96", line: "#a06b96", soft: "rgba(160,107,150,0.2)" },
} as const;

export type ChartTone = keyof typeof TONES;

/** Five rising bars — the decorative mini chart on each KPI card. Heights follow `fill` (0–1). */
export function MiniBars({ tone = "brand", fill = 0.8 }: { tone?: ChartTone; fill?: number }) {
  const id = useId().replace(/:/g, "");
  const colors = TONES[ tone ];
  const level = Math.max(0.35, Math.min(1, fill));
  const heights = [ 0.35, 0.55, 0.45, 0.8, 1 ].map((h) => 8 + h * 30 * level);

  return (
    <svg viewBox="0 0 54 42" className="h-10 w-14 shrink-0" aria-hidden>
      <defs>
        <linearGradient id={`${id}-bar`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colors.to} />
          <stop offset="1" stopColor={colors.from} stopOpacity="0.6" />
        </linearGradient>
      </defs>
      {heights.map((height, index) => (
        <rect
          key={index}
          x={2 + index * 11}
          y={42 - height}
          width="6"
          height={height}
          rx="3"
          fill={`url(#${id}-bar)`}
          opacity={0.45 + index * 0.13}
        />
      ))}
    </svg>
  );
}

/** Ring chart for "Estado de ocupación". */
export function Donut({ value, size = 150, label }: { value: number; size?: number; label: string }) {
  const id = useId().replace(/:/g, "");
  const stroke = 24;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.max(0, Math.min(100, value));

  return (
    <div className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" width={size} height={size} aria-hidden>
        <defs>
          <linearGradient id={`${id}-ring`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6aaac2" />
            <stop offset="1" stopColor="#2f7d9c" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#dcebf2" strokeWidth={stroke} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={`url(#${id}-ring)`}
          strokeWidth={stroke}
          strokeDasharray={`${(pct / 100) * circumference} ${circumference}`}
        />
      </svg>
      <div className="absolute inset-[30px] flex flex-col items-center justify-center rounded-full bg-surface-0 shadow-[0_6px_18px_rgba(80,147,172,0.18)]">
        <span className="font-heading text-2xl leading-none font-bold text-brand-900">{Math.round(pct)}%</span>
        <span className="mt-1 text-[11px] text-text-secondary">{label}</span>
      </div>
    </div>
  );
}

/** Smooth curve through `values` (Catmull–Rom → cubic Bézier). */
function smoothPath(points: { x: number; y: number }[]) {
  if (points.length < 2) return "";
  let d = `M${points[ 0 ].x},${points[ 0 ].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[ i - 1 ] ?? points[ i ];
    const p1 = points[ i ];
    const p2 = points[ i + 1 ];
    const p3 = points[ i + 2 ] ?? p2;
    const c1x = p1.x + (p2.x - p0.x) / 6;
    const c1y = p1.y + (p2.y - p0.y) / 6;
    const c2x = p2.x - (p3.x - p1.x) / 6;
    const c2y = p2.y - (p3.y - p1.y) / 6;
    d += ` C${c1x},${c1y} ${c2x},${c2y} ${p2.x},${p2.y}`;
  }
  return d;
}

/** Area line chart used in the income / portfolio cards. */
export function AreaChart({ values, tone = "brand", className }: { values: number[]; tone?: ChartTone; className?: string }) {
  const id = useId().replace(/:/g, "");
  const colors = TONES[ tone ];
  const width = 260;
  const height = 80;
  const pad = 6;

  const series = values.length >= 2 ? values : [ 0, ...(values.length ? values : [ 0 ]) ];
  const max = Math.max(...series);
  const min = Math.min(...series);
  const range = max - min || 1;
  const points = series.map((value, index) => ({
    x: pad + (index * (width - pad * 2)) / (series.length - 1),
    y: max === min ? height * 0.6 : pad + (1 - (value - min) / range) * (height - pad * 2 - 8),
  }));
  const line = smoothPath(points);
  const area = `${line} L${points[ points.length - 1 ].x},${height} L${points[ 0 ].x},${height} Z`;

  return (
    <svg viewBox={`0 0 ${width} ${height}`} className={cn("h-auto w-full", className)} aria-hidden>
      <defs>
        <linearGradient id={`${id}-area`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colors.soft} />
          <stop offset="1" stopColor={colors.soft} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={area} fill={`url(#${id}-area)`} />
      <path d={line} fill="none" stroke={colors.line} strokeWidth="1.75" vectorEffect="non-scaling-stroke" />
      {points.map((point, index) => (
        <circle
          key={index}
          cx={point.x}
          cy={point.y}
          r={index === points.length - 1 ? 3.2 : 2.4}
          fill={index === points.length - 1 ? colors.line : "#fff"}
          stroke={colors.line}
          strokeWidth="1.5"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}
