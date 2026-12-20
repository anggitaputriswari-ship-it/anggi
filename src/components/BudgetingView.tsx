import { useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Pencil,
  ShoppingCart,
  Wallet,
  TrendingDown,
  PiggyBank,
  PieChart as PieChartIcon,
  Award,
  X,
} from 'lucide-react';
import type { BudgetRecord, PaymentMethod, TrackingRecord } from '../types';
import {
  currentMonthIso,
  formatDateId,
  formatMonthId,
  formatRupiah,
  parsePositiveInt,
  todayIso,
} from '../utils/format';
import { ColorfulKpiCard } from './ColorfulKpiCard';

interface BudgetingViewProps {
  budgets: BudgetRecord[];
  tracking: TrackingRecord[];
  categories: string[];
  paymentMethods?: string[];
  onCreateBudget: (payload: {
    periode: string;
    kategori: string;
    keterangan: string;
    anggaran: number;
  }) => void;
  onUpdateBudget: (txId: string, patch: { anggaran: number; keterangan: string }) => void;
  onDeleteBudget: (txId: string) => void;
  onLogExpense: (payload: {
    tanggal: string;
    kategori: string;
    nominal: number;
    metodeBayar: PaymentMethod;
    keterangan: string;
    budgetTxId: string;
  }) => void;
}

const CHART_COLORS = [
  '#6D28D9', // Violet
  '#10B981', // Emerald
  '#F97316', // Orange
  '#2563EB', // Blue
  '#EC4899', // Pink
  '#06B6D4', // Cyan
  '#EAB308', // Yellow
  '#64748B', // Slate
];

const DEFAULT_PAID_METHODS: PaymentMethod[] = [
  'Tunai',
  'QRIS',
  'Transfer BCA',
  'Transfer Mandiri',
  'E-Wallet',
];

function formatCompactRp(v: number): string {
  if (Math.abs(v) >= 1_000_000) return `${(v / 1_000_000).toFixed(1).replace('.0', '')}jt`;
  if (Math.abs(v) >= 1_000) return `${Math.round(v / 1_000)}rb`;
  return String(Math.round(v));
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

function describeDonutArc(
  cx: number,
  cy: number,
  rOuter: number,
  rInner: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = Math.min(359.99, Math.max(0.1, endAngle - startAngle));
  const e = startAngle + sweep;
  const p1 = polarToCartesian(cx, cy, rOuter, startAngle);
  const p2 = polarToCartesian(cx, cy, rOuter, e);
  const p3 = polarToCartesian(cx, cy, rInner, e);
  const p4 = polarToCartesian(cx, cy, rInner, startAngle);
  const large = sweep > 180 ? 1 : 0;
  return [
    `M ${p1.x} ${p1.y}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${p2.x} ${p2.y}`,
    `L ${p3.x} ${p3.y}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${p4.x} ${p4.y}`,
    'Z',
  ].join(' ');
}

export function BudgetingView({
  budgets,
  tracking,
  categories,
  paymentMethods,
  onCreateBudget,
  onUpdateBudget,
  onDeleteBudget,
  onLogExpense,
}: BudgetingViewProps) {
  const paidMethods = useMemo(
    () => (paymentMethods && paymentMethods.length > 0 ? paymentMethods : DEFAULT_PAID_METHODS),
    [paymentMethods]
  );

  const [selectedPeriode, setSelectedPeriode] = useState(currentMonthIso());
  const [chartMode, setChartMode] = useState<'tren' | 'bar'>('tren');
  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);
  const [hoveredPointIdx, setHoveredPointIdx] = useState<number | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);

  // Add form
  const [periode, setPeriode] = useState(currentMonthIso());
  const [kategori, setKategori] = useState(categories[0] ?? 'Buah');
  const [customKategori, setCustomKategori] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [anggaran, setAnggaran] = useState(300000);
  const [formError, setFormError] = useState('');

  // Inline spend / edit / delete
  const [spendTargetId, setSpendTargetId] = useState<string | null>(null);
  const [spendNominal, setSpendNominal] = useState(50000);
  const [spendMetode, setSpendMetode] = useState<PaymentMethod>(paidMethods[0] ?? 'Tunai');
  const [spendKet, setSpendKet] = useState('');
  const [spendTanggal, setSpendTanggal] = useState(todayIso());

  const [editId, setEditId] = useState<string | null>(null);
  const [editAnggaran, setEditAnggaran] = useState(0);
  const [editKet, setEditKet] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const availablePeriods = useMemo(() => {
    const set = new Set<string>([currentMonthIso()]);
    budgets.forEach((b) => set.add(b.periode));
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [budgets]);

  const enrichedBudgets = useMemo(() => {
    const scoped =
      selectedPeriode === 'all'
        ? budgets
        : budgets.filter((b) => b.periode === selectedPeriode);

    const claimedCategoryPeriod = new Set<string>();
    const outflows = tracking.filter((t) => t.tipe === 'Outflow');

    return scoped.map((b, idx) => {
      const catKey = `${b.periode}::${b.kategori.toLowerCase()}`;
      const isFirstForCategory = !claimedCategoryPeriod.has(catKey);
      claimedCategoryPeriod.add(catKey);

      const linkedSum = outflows
        .filter((t) => {
          if (t.budgetTxId) return t.budgetTxId === b.txId;
          if (!isFirstForCategory) return false;
          return (
            t.kategori.toLowerCase() === b.kategori.toLowerCase() &&
            t.tanggal.startsWith(b.periode)
          );
        })
        .reduce((sum, t) => sum + t.nominal, 0);

      const realisasi = b.realisasiManual + linkedSum;
      const sisa = b.anggaran - realisasi;
      const persen = b.anggaran > 0 ? (realisasi / b.anggaran) * 100 : realisasi > 0 ? 100 : 0;
      const color = CHART_COLORS[idx % CHART_COLORS.length];

      return { ...b, realisasi, sisa, persen, color };
    });
  }, [budgets, tracking, selectedPeriode]);

  const kpi = useMemo(() => {
    const totalBudget = enrichedBudgets.reduce((s, b) => s + b.anggaran, 0);
    const totalRealisasi = enrichedBudgets.reduce((s, b) => s + b.realisasi, 0);
    const sisa = totalBudget - totalRealisasi;
    const persen = totalBudget > 0 ? (totalRealisasi / totalBudget) * 100 : 0;
    return { totalBudget, totalRealisasi, sisa, persen };
  }, [enrichedBudgets]);

  // Donut segments sorted by realization (or budget if zero spent)
  const donutData = useMemo(() => {
    const basisTotal = kpi.totalRealisasi > 0 ? kpi.totalRealisasi : kpi.totalBudget;
    const useRealisasi = kpi.totalRealisasi > 0;
    let angle = 0;

    const slices = enrichedBudgets
      .map((b) => ({
        id: b.txId,
        label: b.kategori,
        value: useRealisasi ? b.realisasi : b.anggaran,
        budget: b.anggaran,
        color: b.color,
      }))
      .filter((s) => s.value > 0)
      .sort((a, b) => b.value - a.value)
      .map((s) => {
        const share = basisTotal > 0 ? (s.value / basisTotal) * 100 : 0;
        const sweep = basisTotal > 0 ? (s.value / basisTotal) * 360 : 0;
        const startAngle = angle;
        const endAngle = angle + sweep;
        angle += sweep;
        return { ...s, share, startAngle, endAngle };
      });

    return { slices, total: basisTotal, useRealisasi, top: slices[0] ?? null };
  }, [enrichedBudgets, kpi.totalBudget, kpi.totalRealisasi]);

  // Cumulative expense trend points for line chart
  const trendPoints = useMemo(() => {
    const scopedOutflows = tracking
      .filter((t) => t.tipe === 'Outflow')
      .filter((t) => selectedPeriode === 'all' || t.tanggal.startsWith(selectedPeriode))
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));

    const byDate = new Map<string, number>();
    for (const t of scopedOutflows) {
      byDate.set(t.tanggal, (byDate.get(t.tanggal) ?? 0) + t.nominal);
    }

    let running = 0;
    const entries = Array.from(byDate.entries()).map(([tanggal, daily]) => {
      running += daily;
      return { tanggal, daily, cumulative: running };
    });

    if (entries.length === 1) {
      return [
        { tanggal: 'Awal', daily: 0, cumulative: 0 },
        entries[0],
      ];
    }
    return entries;
  }, [tracking, selectedPeriode]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const finalKat = kategori === '__custom__' ? customKategori.trim() : kategori;
    if (!finalKat) {
      setFormError('Pilih atau tulis nama kategori bahan baku.');
      return;
    }
    if (anggaran <= 0) {
      setFormError('Nominal anggaran harus lebih dari 0.');
      return;
    }
    setFormError('');
    onCreateBudget({
      periode: periode || currentMonthIso(),
      kategori: finalKat,
      keterangan: keterangan.trim() || `Anggaran ${finalKat}`,
      anggaran,
    });
    setKeterangan('');
    setCustomKategori('');
    setAnggaran(250000);
    setShowAddForm(false);
    if (selectedPeriode !== 'all' && selectedPeriode !== periode) {
      setSelectedPeriode(periode);
    }
  };

  // SVG line chart dimensions
  const lineW = 540;
  const lineH = 220;
  const padL = 52;
  const padR = 20;
  const padT = 22;
  const padB = 34;
  const innerW = lineW - padL - padR;
  const innerH = lineH - padT - padB;
  const maxTrend = Math.max(
    ...trendPoints.map((p) => p.cumulative),
    kpi.totalBudget > 0 ? Math.min(kpi.totalBudget, (trendPoints[trendPoints.length - 1]?.cumulative ?? 0) * 1.25 || kpi.totalBudget) : 100000,
    100000
  );
  const roundedMax = Math.ceil(maxTrend / 100000) * 100000;
  const computedPts = trendPoints.map((p, i) => {
    const x = padL + (trendPoints.length > 1 ? (i / (trendPoints.length - 1)) * innerW : innerW / 2);
    const y = padT + innerH - (p.cumulative / roundedMax) * innerH;
    return { ...p, x, y };
  });
  const linePath = computedPts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaPath =
    computedPts.length >= 2
      ? `${linePath} L ${computedPts[computedPts.length - 1].x.toFixed(1)} ${(padT + innerH).toFixed(1)} L ${computedPts[0].x.toFixed(1)} ${(padT + innerH).toFixed(1)} Z`
      : '';

  const activeHoverPt =
    hoveredPointIdx !== null
      ? computedPts[hoveredPointIdx]
      : computedPts[computedPts.length - 1] ?? null;

  const activeSlice = hoveredSlice
    ? donutData.slices.find((s) => s.id === hoveredSlice) ?? null
    : null;

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-[#4B6356]">
            Diagram serapan anggaran bahan baku
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Filter periode bulan"
            value={selectedPeriode}
            onChange={(e) => setSelectedPeriode(e.target.value)}
            className="glass-input h-10 rounded-xl px-3 text-xs font-semibold text-[#132019]"
          >
            {availablePeriods.map((p) => (
              <option key={p} value={p}>
                {formatMonthId(p)}
              </option>
            ))}
            <option value="all">Semua Periode</option>
          </select>
          <button
            type="button"
            onClick={() => setShowAddForm((v) => !v)}
            className="glass-pill-active inline-flex h-10 items-center gap-1.5 rounded-full px-4 text-xs font-semibold whitespace-nowrap"
          >
            {showAddForm ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{showAddForm ? 'Tutup Form' : 'Budget Baru'}</span>
          </button>
        </div>
      </div>

      {/* Collapsible Add Budget Form */}
      {showAddForm && (
        <section className="glass-panel rounded-2xl p-4 sm:p-5">
          <h2 className="mb-3 font-display text-base font-bold text-[#132019]">
            Tambah Pos Anggaran Bahan Baku
          </h2>
          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-end">
            <div className="sm:col-span-2">
              <label htmlFor="bud-periode" className="mb-1 block text-xs font-medium text-[#475569]">
                Periode
              </label>
              <input
                id="bud-periode"
                type="month"
                value={periode}
                onChange={(e) => setPeriode(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#DCE4EC] px-2.5 text-xs tabular-nums"
              />
            </div>
            <div className="sm:col-span-3">
              <label htmlFor="bud-kategori" className="mb-1 block text-xs font-medium text-[#475569]">
                Kategori
              </label>
              <select
                id="bud-kategori"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#DCE4EC] bg-[#FFFFFF] px-2.5 text-xs"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
                <option value="__custom__">+ Kategori Lainnya...</option>
              </select>
            </div>
            {kategori === '__custom__' && (
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-[#475569]">Nama Baru</label>
                <input
                  type="text"
                  placeholder="Mis. Topping"
                  value={customKategori}
                  onChange={(e) => setCustomKategori(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DCE4EC] px-2.5 text-xs"
                />
              </div>
            )}
            <div className={kategori === '__custom__' ? 'sm:col-span-2' : 'sm:col-span-3'}>
              <label htmlFor="bud-ket" className="mb-1 block text-xs font-medium text-[#475569]">
                Keterangan
              </label>
              <input
                id="bud-ket"
                type="text"
                placeholder="Mis. Mangga, alpukat"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#DCE4EC] px-2.5 text-xs"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="bud-nominal" className="mb-1 block text-xs font-medium text-[#475569]">
                Budget (Rp)
              </label>
              <input
                id="bud-nominal"
                type="number"
                min={0}
                step={10000}
                value={anggaran}
                onChange={(e) => setAnggaran(parsePositiveInt(e.target.value, 0))}
                className="h-10 w-full rounded-xl border border-[#DCE4EC] px-2.5 text-right text-xs font-bold tabular-nums"
              />
            </div>
            <div className="sm:col-span-1">
              <button
                type="submit"
                className="h-10 w-full rounded-xl bg-[#10B981] px-3 text-xs font-semibold text-white hover:bg-[#059669] whitespace-nowrap"
              >
                Simpan
              </button>
            </div>
          </form>
          {formError && <p className="mt-2 text-xs font-medium text-[#DC2626]">{formError}</p>}
        </section>
      )}

      {/* 4 Colorful KPI Cards */}
      <section aria-label="Ringkasan budgeting" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <ColorfulKpiCard
          tone="violet"
          icon={TrendingDown}
          label="Realisasi Terpakai"
          value={formatRupiah(kpi.totalRealisasi)}
          hint={`${enrichedBudgets.length} pos anggaran aktif`}
          sparkline={trendPoints.length >= 2 ? trendPoints.map((p) => p.cumulative) : [0, kpi.totalRealisasi || 1]}
        />
        <ColorfulKpiCard
          tone="emerald"
          icon={Wallet}
          label="Total Budget Bahan"
          value={formatRupiah(kpi.totalBudget)}
          hint={selectedPeriode === 'all' ? 'Semua periode' : formatMonthId(selectedPeriode)}
          sparkline={enrichedBudgets.map((b) => b.anggaran)}
        />
        <ColorfulKpiCard
          tone="amber"
          icon={PiggyBank}
          label="Sisa Budget"
          value={formatRupiah(kpi.sisa)}
          hint={kpi.sisa < 0 ? 'Melebihi anggaran!' : 'Masih aman tersedia'}
          sparkline={enrichedBudgets.map((b) => Math.max(0, b.sisa))}
        />
        <ColorfulKpiCard
          tone="blue"
          icon={PieChartIcon}
          label="Serapan Budget"
          value={`${Math.round(kpi.persen)}%`}
          progressPercent={kpi.persen}
          progressLabel={`dari ${formatRupiah(kpi.totalBudget)}`}
        />
      </section>

      {/* Main Presentation Diagrams Row (Donut + Trend/Bar) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Donut Chart */}
        <section className="glass-panel flex flex-col rounded-2xl p-5 lg:col-span-6">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#132019]">
                {donutData.useRealisasi ? 'Pengeluaran per Kategori' : 'Porsi Budget per Kategori'}
              </h2>
              <p className="text-xs text-[#64748B]">Arahkan atau ketuk warna untuk melihat detail</p>
            </div>
          </div>

          {donutData.slices.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-12 text-center text-xs text-[#64748B]">
              Belum ada data untuk ditampilkan dalam diagram.
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center gap-5 sm:flex-row">
              {/* SVG Donut */}
              <div className="relative h-52 w-52 shrink-0">
                <svg viewBox="0 0 220 220" className="h-full w-full" role="img" aria-label="Diagram donat anggaran per kategori">
                  {donutData.slices.map((s) => {
                    const isHover = hoveredSlice === s.id;
                    const path = describeDonutArc(
                      110,
                      110,
                      isHover ? 98 : 92,
                      60,
                      s.startAngle,
                      s.endAngle
                    );
                    return (
                      <path
                        key={s.id}
                        d={path}
                        fill={s.color}
                        stroke="#FFFFFF"
                        strokeWidth="2.5"
                        className="cursor-pointer transition-all duration-150"
                        opacity={hoveredSlice && !isHover ? 0.55 : 1}
                        onMouseEnter={() => setHoveredSlice(s.id)}
                        onMouseLeave={() => setHoveredSlice(null)}
                        onClick={() => setHoveredSlice(hoveredSlice === s.id ? null : s.id)}
                      />
                    );
                  })}
                </svg>
                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
                  <p className="font-display text-sm font-bold text-[#132019] tabular-nums leading-tight sm:text-base">
                    {formatRupiah(activeSlice ? activeSlice.value : donutData.total)}
                  </p>
                  <p className="mt-0.5 text-[11px] font-medium text-[#64748B] truncate max-w-[110px]">
                    {activeSlice ? `${activeSlice.label} (${activeSlice.share.toFixed(1)}%)` : 'Total'}
                  </p>
                </div>
              </div>

              {/* Legend */}
              <div className="w-full flex-1 space-y-2.5">
                {donutData.slices.map((s) => {
                  const isHover = hoveredSlice === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onMouseEnter={() => setHoveredSlice(s.id)}
                      onMouseLeave={() => setHoveredSlice(null)}
                      onClick={() => setHoveredSlice(hoveredSlice === s.id ? null : s.id)}
                      className={`flex w-full items-center justify-between gap-2 rounded-lg px-2 py-1 text-left text-xs transition-colors ${
                        isHover ? 'bg-[#F1F5F9]' : 'hover:bg-[#F8FAFC]'
                      }`}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span
                          className="h-3.5 w-3.5 shrink-0 rounded"
                          style={{ backgroundColor: s.color }}
                        />
                        <span className="font-medium text-[#132019] truncate">{s.label}</span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2.5 tabular-nums">
                        <span className="font-semibold text-[#132019]">
                          {formatRupiah(s.value)}
                        </span>
                        <span className="w-10 text-right text-[#64748B]">
                          {s.share.toFixed(1)}%
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {donutData.top && (
            <div className="mt-5 flex items-center gap-2 rounded-xl bg-[#F5F2FF] px-3.5 py-2.5 text-xs text-[#4C1D95]">
              <Award className="h-4 w-4 shrink-0 text-[#6D28D9]" />
              <span className="truncate">
                Kategori Terbesar: <strong>{donutData.top.label}</strong> (
                {donutData.top.share.toFixed(1)}% · {formatRupiah(donutData.top.value)})
              </span>
            </div>
          )}
        </section>

        {/* Right: Line Trend / Bar Comparison Chart */}
        <section className="glass-panel flex flex-col rounded-2xl p-5 lg:col-span-6">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#132019]">
                {chartMode === 'tren' ? 'Tren Pengeluaran Bahan' : 'Budget vs Realisasi'}
              </h2>
              <p className="text-xs text-[#4B6356]">
                {chartMode === 'tren' ? 'Akumulasi outflow berdasarkan tanggal' : 'Perbandingan per pos bahan baku'}
              </p>
            </div>
            <div className="inline-grid grid-cols-2 gap-1 rounded-lg border border-white/70 bg-white/50 p-0.5">
              <button
                type="button"
                onClick={() => setChartMode('tren')}
                className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                  chartMode === 'tren' ? 'bg-white text-[#6D28D9] shadow-xs' : 'text-[#3B5245]'
                }`}
              >
                Tren
              </button>
              <button
                type="button"
                onClick={() => setChartMode('bar')}
                className={`rounded-md px-2.5 py-1.5 text-[11px] font-semibold whitespace-nowrap ${
                  chartMode === 'bar' ? 'bg-white text-[#6D28D9] shadow-xs' : 'text-[#3B5245]'
                }`}
              >
                Batang
              </button>
            </div>
          </div>

          {chartMode === 'tren' ? (
            <>
              {computedPts.length === 0 ? (
                <div className="flex flex-1 items-center justify-center py-12 text-xs text-[#64748B]">
                  Belum ada catatan pengeluaran pada periode ini.
                </div>
              ) : (
                <div className="relative flex-1">
                  <svg viewBox={`0 0 ${lineW} ${lineH}`} className="h-56 w-full" role="img" aria-label="Grafik tren akumulasi pengeluaran">
                    <defs>
                      <linearGradient id="juskuTrendFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#6D28D9" stopOpacity="0.2" />
                        <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.01" />
                      </linearGradient>
                    </defs>

                    {/* Horizontal Grid Lines */}
                    {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                      const y = padT + innerH - t * innerH;
                      return (
                        <g key={t}>
                          <line
                            x1={padL}
                            y1={y}
                            x2={lineW - padR}
                            y2={y}
                            stroke="#E8EEF4"
                            strokeDasharray="4 4"
                          />
                          <text
                            x={padL - 8}
                            y={y + 4}
                            textAnchor="end"
                            fontSize="10"
                            fill="#64748B"
                            fontFamily="JetBrains Mono, monospace"
                          >
                            {formatCompactRp(roundedMax * t)}
                          </text>
                        </g>
                      );
                    })}

                    {/* Area + Line */}
                    {areaPath && <path d={areaPath} fill="url(#juskuTrendFill)" />}
                    <path
                      d={linePath}
                      fill="none"
                      stroke="#6D28D9"
                      strokeWidth="3"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />

                    {/* Data Points & X labels */}
                    {computedPts.map((p, i) => {
                      const isActive =
                        hoveredPointIdx === i ||
                        (hoveredPointIdx === null && i === computedPts.length - 1);
                      const showLabel =
                        computedPts.length <= 6 ||
                        i === 0 ||
                        i === computedPts.length - 1 ||
                        i === Math.floor(computedPts.length / 2);
                      return (
                        <g key={`${p.tanggal}-${i}`}>
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r="14"
                            fill="transparent"
                            className="cursor-pointer"
                            onMouseEnter={() => setHoveredPointIdx(i)}
                            onMouseLeave={() => setHoveredPointIdx(null)}
                            onClick={() => setHoveredPointIdx(i)}
                          />
                          <circle
                            cx={p.x}
                            cy={p.y}
                            r={isActive ? 5.5 : 4}
                            fill={isActive ? '#6D28D9' : '#FFFFFF'}
                            stroke="#6D28D9"
                            strokeWidth="2.5"
                            className="pointer-events-none"
                          />
                          {showLabel && (
                            <text
                              x={p.x}
                              y={lineH - 10}
                              textAnchor="middle"
                              fontSize="10"
                              fill="#64748B"
                            >
                              {p.tanggal === 'Awal' ? 'Awal' : formatDateId(p.tanggal).slice(0, 6)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>
              )}

              {activeHoverPt && (
                <div className="mt-4 flex items-center justify-between gap-2 rounded-xl bg-[#F5F2FF] px-3.5 py-2.5 text-xs tabular-nums">
                  <span className="text-[#4C1D95] truncate">
                    {activeHoverPt.tanggal === 'Awal'
                      ? 'Titik Awal'
                      : formatDateId(activeHoverPt.tanggal)}{' '}
                    · Harian {formatRupiah(activeHoverPt.daily)}
                  </span>
                  <strong className="text-[#6D28D9] shrink-0">
                    Total {formatRupiah(activeHoverPt.cumulative)}
                  </strong>
                </div>
              )}
            </>
          ) : (
            /* Grouped Bar Comparison Chart */
            <div className="flex-1 space-y-3.5 py-1">
              {enrichedBudgets.length === 0 ? (
                <p className="py-12 text-center text-xs text-[#64748B]">Belum ada data budget.</p>
              ) : (
                enrichedBudgets.map((b) => {
                  const maxPair = Math.max(b.anggaran, b.realisasi, 1);
                  const bPct = (b.anggaran / maxPair) * 100;
                  const rPct = (b.realisasi / maxPair) * 100;
                  return (
                    <div key={b.txId} className="space-y-1 text-xs">
                      <div className="flex items-center justify-between gap-2 tabular-nums">
                        <span className="font-semibold text-[#132019] truncate">{b.kategori}</span>
                        <span className="text-[#64748B] shrink-0">
                          {formatRupiah(b.realisasi)} / {formatRupiah(b.anggaran)}
                        </span>
                      </div>
                      <div className="space-y-1">
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EEF2F6]">
                          <div
                            className="h-full rounded-full bg-[#CBD5E1]"
                            style={{ width: `${bPct}%` }}
                          />
                        </div>
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EEF2F6]">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{
                              width: `${rPct}%`,
                              backgroundColor: b.persen > 100 ? '#DC2626' : b.color,
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div className="flex items-center gap-4 pt-2 text-[11px] text-[#64748B]">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#CBD5E1]" />
                  Target Budget
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-sm bg-[#6D28D9]" />
                  Realisasi Terpakai
                </span>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Colorful Budget Overview Cards Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-[#132019]">
            Ringkasan per Pos Anggaran
          </h2>
          <span className="text-xs text-[#64748B] tabular-nums">
            {enrichedBudgets.length} kategori
          </span>
        </div>

        {enrichedBudgets.length === 0 ? (
          <div className="glass-panel rounded-2xl px-6 py-12 text-center">
            <p className="text-sm font-medium text-[#132019]">Belum ada anggaran pada periode ini.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
            {enrichedBudgets.map((b) => {
              const isSpending = spendTargetId === b.txId;
              const isEditing = editId === b.txId;
              const isDeleting = confirmDeleteId === b.txId;
              const clamped = Math.max(0, Math.min(100, b.persen));

              return (
                <div
                  key={b.txId}
                  className="glass-panel flex flex-col justify-between rounded-2xl p-4 transition-shadow hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-2.5">
                        <div
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white font-display text-xs font-bold"
                          style={{ backgroundColor: b.color }}
                        >
                          {b.kategori.slice(0, 2).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-[#132019] truncate">{b.kategori}</h3>
                          <p className="text-[11px] text-[#64748B] truncate">{b.keterangan}</p>
                        </div>
                      </div>
                      <span
                        className={`font-display text-sm font-bold tabular-nums shrink-0 ${
                          b.persen > 100
                            ? 'text-[#DC2626]'
                            : b.persen >= 80
                            ? 'text-[#D97706]'
                            : 'text-[#132019]'
                        }`}
                      >
                        {Math.round(b.persen)}%
                      </span>
                    </div>

                    <div className="mt-3.5 space-y-1.5">
                      <p className="text-xs text-[#475569] tabular-nums">
                        <strong className="text-[#132019]">{formatRupiah(b.realisasi)}</strong> /{' '}
                        {formatRupiah(b.anggaran)}
                      </p>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#EEF2F6]">
                        <div
                          className="h-full rounded-full transition-all duration-300"
                          style={{
                            width: `${clamped}%`,
                            backgroundColor: b.persen > 100 ? '#DC2626' : b.color,
                          }}
                        />
                      </div>
                      <p
                        className={`text-[11px] font-medium tabular-nums ${
                          b.sisa < 0 ? 'text-[#DC2626]' : 'text-[#059669]'
                        }`}
                      >
                        {b.sisa < 0
                          ? `Melebihi ${formatRupiah(Math.abs(b.sisa))}`
                          : `Sisa ${formatRupiah(b.sisa)}`}
                        {b.syncStatus === 'pending' && (
                          <span className="text-[#D97706]"> · Menunggu Sync</span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Inline Actions */}
                  {isSpending ? (
                    <div className="mt-3 space-y-2 border-t border-[#EEF2F6] pt-3">
                      <div className="grid grid-cols-2 gap-1.5">
                        <input
                          type="date"
                          value={spendTanggal}
                          onChange={(e) => setSpendTanggal(e.target.value)}
                          className="h-9 rounded-lg border border-[#DCE4EC] px-2 text-[11px] tabular-nums"
                        />
                        <input
                          type="number"
                          min={1000}
                          step={1000}
                          value={spendNominal}
                          onChange={(e) => setSpendNominal(parsePositiveInt(e.target.value, 0))}
                          className="h-9 rounded-lg border border-[#DCE4EC] px-2 text-right text-xs font-semibold tabular-nums"
                        />
                      </div>
                      <select
                        value={spendMetode}
                        onChange={(e) => setSpendMetode(e.target.value as PaymentMethod)}
                        className="glass-input h-9 w-full rounded-lg px-2 text-xs text-[#132019]"
                      >
                        {paidMethods.map((m) => (
                          <option key={m} value={m}>
                            {m}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        placeholder="Keterangan belanja..."
                        value={spendKet}
                        onChange={(e) => setSpendKet(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#DCE4EC] px-2.5 text-xs"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onLogExpense({
                              tanggal: spendTanggal || todayIso(),
                              kategori: b.kategori,
                              nominal: spendNominal,
                              metodeBayar: spendMetode,
                              keterangan: spendKet.trim() || `Belanja ${b.kategori}`,
                              budgetTxId: b.txId,
                            });
                            setSpendTargetId(null);
                            setSpendKet('');
                          }}
                          className="h-8 rounded-lg bg-[#10B981] px-3 text-xs font-semibold text-white"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setSpendTargetId(null)}
                          className="h-8 rounded-lg border border-[#DCE4EC] px-2.5 text-xs text-[#475569]"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : isEditing ? (
                    <div className="mt-3 space-y-2 border-t border-[#EEF2F6] pt-3">
                      <input
                        type="number"
                        min={0}
                        step={10000}
                        value={editAnggaran}
                        onChange={(e) => setEditAnggaran(parsePositiveInt(e.target.value, 0))}
                        className="h-9 w-full rounded-lg border border-[#DCE4EC] px-2.5 text-right text-xs font-bold tabular-nums"
                      />
                      <input
                        type="text"
                        value={editKet}
                        onChange={(e) => setEditKet(e.target.value)}
                        className="h-9 w-full rounded-lg border border-[#DCE4EC] px-2.5 text-xs"
                      />
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onUpdateBudget(b.txId, {
                              anggaran: editAnggaran,
                              keterangan: editKet.trim() || b.keterangan,
                            });
                            setEditId(null);
                          }}
                          className="h-8 rounded-lg bg-[#6D28D9] px-3 text-xs font-semibold text-white"
                        >
                          Simpan
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditId(null)}
                          className="h-8 rounded-lg border border-[#DCE4EC] px-2.5 text-xs text-[#475569]"
                        >
                          Batal
                        </button>
                      </div>
                    </div>
                  ) : isDeleting ? (
                    <div className="mt-3 flex items-center justify-end gap-1.5 border-t border-[#EEF2F6] pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteBudget(b.txId);
                          setConfirmDeleteId(null);
                        }}
                        className="h-8 rounded-lg bg-[#DC2626] px-2.5 text-xs font-semibold text-white"
                      >
                        Hapus
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 rounded-lg border border-[#DCE4EC] px-2.5 text-xs text-[#475569]"
                      >
                        Batal
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-[#F1F5F9] pt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setSpendTargetId(b.txId);
                          setSpendNominal(50000);
                          setSpendKet('');
                          setSpendTanggal(todayIso());
                          setEditId(null);
                        }}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-[#ECFDF5] px-2.5 text-xs font-semibold text-[#059669] hover:bg-[#D1FAE5] whitespace-nowrap"
                      >
                        <ShoppingCart className="h-3.5 w-3.5" />
                        Belanja
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${b.kategori}`}
                          onClick={() => {
                            setEditId(b.txId);
                            setEditAnggaran(b.anggaran);
                            setEditKet(b.keterangan);
                            setSpendTargetId(null);
                          }}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#132019]"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Hapus ${b.kategori}`}
                          onClick={() => setConfirmDeleteId(b.txId)}
                          className="flex h-8 w-8 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
