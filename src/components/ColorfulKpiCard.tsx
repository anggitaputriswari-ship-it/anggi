import type { LucideIcon } from 'lucide-react';

export type KpiTone = 'violet' | 'emerald' | 'amber' | 'blue' | 'rose';

const TONE_MAP: Record<
  KpiTone,
  {
    holoClass: string;
    iconBg: string;
    labelText: string;
    accentStroke: string;
    accentText: string;
    trackBg: string;
    barBg: string;
  }
> = {
  violet: {
    holoClass: 'holo-violet',
    iconBg: 'bg-gradient-to-br from-[#6E60FF] to-[#4F46E5]',
    labelText: 'text-[#3730A3]',
    accentStroke: '#4F46E5',
    accentText: 'text-[#4338CA]',
    trackBg: 'bg-white/55',
    barBg: 'bg-gradient-to-r from-[#6E60FF] to-[#4F46E5]',
  },
  emerald: {
    holoClass: 'holo-emerald',
    iconBg: 'bg-gradient-to-br from-[#10B981] to-[#059669]',
    labelText: 'text-[#065F46]',
    accentStroke: '#059669',
    accentText: 'text-[#047857]',
    trackBg: 'bg-white/55',
    barBg: 'bg-gradient-to-r from-[#10B981] to-[#059669]',
  },
  amber: {
    holoClass: 'holo-amber',
    iconBg: 'bg-gradient-to-br from-[#F59E0B] to-[#D97706]',
    labelText: 'text-[#92400E]',
    accentStroke: '#D97706',
    accentText: 'text-[#B45309]',
    trackBg: 'bg-white/55',
    barBg: 'bg-gradient-to-r from-[#F59E0B] to-[#EA580C]',
  },
  blue: {
    holoClass: 'holo-blue',
    iconBg: 'bg-gradient-to-br from-[#3B82F6] to-[#4F46E5]',
    labelText: 'text-[#1E40AF]',
    accentStroke: '#2563EB',
    accentText: 'text-[#1D4ED8]',
    trackBg: 'bg-white/55',
    barBg: 'bg-gradient-to-r from-[#3B82F6] to-[#4F46E5]',
  },
  rose: {
    holoClass: 'holo-rose',
    iconBg: 'bg-gradient-to-br from-[#EC4899] to-[#E11D48]',
    labelText: 'text-[#9F1239]',
    accentStroke: '#E11D48',
    accentText: 'text-[#BE123C]',
    trackBg: 'bg-white/55',
    barBg: 'bg-gradient-to-r from-[#EC4899] to-[#E11D48]',
  },
};

function buildSparkPath(values: number[], width: number, height: number): string {
  const safe = values.length >= 2 ? values : [1, 2, 1.5, 3, 2.6, 4];
  const max = Math.max(...safe, 1);
  const min = Math.min(...safe, 0);
  const range = Math.max(max - min, 1);
  const padY = 4;
  const usableH = height - padY * 2;
  const stepX = width / (safe.length - 1);

  const pts = safe.map((v, i) => ({
    x: i * stepX,
    y: padY + usableH - ((v - min) / range) * usableH,
  }));

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cx = ((prev.x + curr.x) / 2).toFixed(1);
    d += ` C ${cx} ${prev.y.toFixed(1)}, ${cx} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

interface ColorfulKpiCardProps {
  tone: KpiTone;
  icon: LucideIcon;
  label: string;
  value: string;
  hint?: string;
  sparkline?: number[];
  progressPercent?: number;
  progressLabel?: string;
}

export function ColorfulKpiCard({
  tone,
  icon: Icon,
  label,
  value,
  hint,
  sparkline,
  progressPercent,
  progressLabel,
}: ColorfulKpiCardProps) {
  const palette = TONE_MAP[tone];
  const path = sparkline ? buildSparkPath(sparkline, 180, 34) : null;
  const clampedPct = progressPercent !== undefined ? Math.max(0, Math.min(100, progressPercent)) : 0;

  return (
    <div
      className={`holo-card flex flex-col justify-between rounded-[22px] p-4 backdrop-blur-xl transition-transform duration-150 hover:-translate-y-0.5 ${palette.holoClass}`}
    >
      <div className="relative z-10">
        <div className="flex items-start justify-between gap-2">
          <p className={`text-xs font-semibold leading-snug ${palette.labelText}`}>{label}</p>
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white shadow-md ring-2 ring-white/75 ${palette.iconBg}`}
          >
            <Icon className="h-[18px] w-[18px]" strokeWidth={2.2} aria-hidden="true" />
          </div>
        </div>
        <p className="mt-2 font-display text-xl font-bold tracking-tight text-[#141824] tabular-nums truncate sm:text-[23px]">
          {value}
        </p>
      </div>

      <div className="relative z-10 mt-2.5">
        {progressPercent !== undefined ? (
          <div className="space-y-1.5">
            <div className={`h-2 w-full overflow-hidden rounded-full ring-1 ring-white/60 ${palette.trackBg}`}>
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  progressPercent > 100 ? 'bg-[#DC2626]' : palette.barBg
                }`}
                style={{ width: `${clampedPct}%` }}
              />
            </div>
            {progressLabel && (
              <p className="text-[11px] font-medium text-[#374151] tabular-nums truncate">
                {progressLabel}
              </p>
            )}
          </div>
        ) : (
          <>
            {hint && (
              <p className={`text-[11px] font-semibold tabular-nums truncate ${palette.accentText}`}>
                {hint}
              </p>
            )}
            {path && (
              <svg
                viewBox="0 0 180 34"
                className="mt-1.5 h-7 w-full overflow-visible"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path
                  d={path}
                  fill="none"
                  stroke={palette.accentStroke}
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity="0.85"
                />
              </svg>
            )}
          </>
        )}
      </div>
    </div>
  );
}
