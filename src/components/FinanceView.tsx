import { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
  ArrowDownLeft,
  ArrowUpRight,
  Wallet,
  Clock,
} from 'lucide-react';
import type {
  CashflowType,
  ConsignmentRecord,
  PaymentMethod,
  SaleRecord,
  TrackingRecord,
} from '../types';
import { EXTRA_OUTFLOW_CATEGORIES, INFLOW_CATEGORIES } from '../data/seed';
import {
  formatDateId,
  formatRupiah,
  parsePositiveInt,
  shiftDaysIso,
  todayIso,
} from '../utils/format';
import { ColorfulKpiCard } from './ColorfulKpiCard';

interface FinanceViewProps {
  tracking: TrackingRecord[];
  sales: SaleRecord[];
  konsinyasi: ConsignmentRecord[];
  budgetCategories: string[];
  paymentMethods?: string[];
  onCreateTracking: (payload: {
    tanggal: string;
    tipe: CashflowType;
    kategori: string;
    nominal: number;
    metodeBayar: PaymentMethod;
    keterangan: string;
  }) => void;
  onDeleteTracking: (txId: string) => void;
}

const DEFAULT_PAID_METHODS: PaymentMethod[] = [
  'Tunai',
  'QRIS',
  'Transfer BCA',
  'Transfer Mandiri',
  'E-Wallet',
];

export function FinanceView({
  tracking,
  sales,
  konsinyasi,
  budgetCategories,
  paymentMethods,
  onCreateTracking,
  onDeleteTracking,
}: FinanceViewProps) {
  const paidMethods = useMemo(
    () => (paymentMethods && paymentMethods.length > 0 ? paymentMethods : DEFAULT_PAID_METHODS),
    [paymentMethods]
  );

  const outflowCategories = useMemo(() => {
    return Array.from(new Set([...budgetCategories, ...EXTRA_OUTFLOW_CATEGORIES]));
  }, [budgetCategories]);

  const [tanggal, setTanggal] = useState(todayIso());
  const [tipe, setTipe] = useState<CashflowType>('Outflow');
  const [kategori, setKategori] = useState(outflowCategories[0] ?? 'Buah');
  const [nominal, setNominal] = useState(0);
  const [metodeBayar, setMetodeBayar] = useState<PaymentMethod>(paidMethods[0] ?? 'Tunai');
  const [keterangan, setKeterangan] = useState('');
  const [formError, setFormError] = useState('');

  const [search, setSearch] = useState('');
  const [filterTipe, setFilterTipe] = useState<'Semua' | CashflowType>('Semua');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleTipeChange = (next: CashflowType) => {
    setTipe(next);
    const list = next === 'Inflow' ? INFLOW_CATEGORIES : outflowCategories;
    setKategori(list[0] ?? 'Lainnya');
  };

  const kpi = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => shiftDaysIso(i - 6));
    const inSeries = days.map((d) =>
      tracking.filter((t) => t.tipe === 'Inflow' && t.tanggal === d).reduce((s, t) => s + t.nominal, 0)
    );
    const outSeries = days.map((d) =>
      tracking.filter((t) => t.tipe === 'Outflow' && t.tanggal === d).reduce((s, t) => s + t.nominal, 0)
    );
    const netSeries = inSeries.map((v, i) => v - outSeries[i]);

    const inflow = tracking.filter((t) => t.tipe === 'Inflow').reduce((s, t) => s + t.nominal, 0);
    const outflow = tracking.filter((t) => t.tipe === 'Outflow').reduce((s, t) => s + t.nominal, 0);
    const piutangSales = sales.reduce((s, r) => s + r.piutang, 0);
    const piutangKons = konsinyasi.reduce((s, r) => s + r.belumDisetor, 0);
    return {
      inflow,
      outflow,
      bersih: inflow - outflow,
      piutangTotal: piutangSales + piutangKons,
      piutangSales,
      piutangKons,
      inSeries,
      outSeries,
      netSeries,
    };
  }, [tracking, sales, konsinyasi]);

  const filteredTracking = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tracking.filter((t) => {
      if (filterTipe !== 'Semua' && t.tipe !== filterTipe) return false;
      if (!q) return true;
      return (
        t.kategori.toLowerCase().includes(q) ||
        t.keterangan.toLowerCase().includes(q) ||
        t.metodeBayar.toLowerCase().includes(q)
      );
    });
  }, [tracking, search, filterTipe]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (nominal <= 0) {
      setFormError('Masukkan nominal lebih dari Rp 0.');
      return;
    }
    setFormError('');
    onCreateTracking({
      tanggal: tanggal || todayIso(),
      tipe,
      kategori,
      nominal,
      metodeBayar,
      keterangan: keterangan.trim() || kategori,
    });
    setNominal(0);
    setKeterangan('');
  };

  const activeCategories = tipe === 'Inflow' ? INFLOW_CATEGORIES : outflowCategories;

  return (
    <div className="space-y-5">
      {/* 4 Colorful KPI Cards */}
      <section aria-label="Ringkasan arus kas" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <ColorfulKpiCard
          tone="emerald"
          icon={ArrowDownLeft}
          label="Uang Masuk (Inflow)"
          value={formatRupiah(kpi.inflow)}
          hint="Penjualan, pelunasan & modal"
          sparkline={kpi.inSeries}
        />
        <ColorfulKpiCard
          tone="rose"
          icon={ArrowUpRight}
          label="Uang Keluar (Outflow)"
          value={formatRupiah(kpi.outflow)}
          hint="Terhubung ke Budgeting"
          sparkline={kpi.outSeries}
        />
        <ColorfulKpiCard
          tone="violet"
          icon={Wallet}
          label="Saldo Bersih"
          value={formatRupiah(kpi.bersih)}
          hint="Inflow dikurangi Outflow"
          sparkline={kpi.netSeries}
        />
        <ColorfulKpiCard
          tone="amber"
          icon={Clock}
          label="Sisa Piutang"
          value={formatRupiah(kpi.piutangTotal)}
          hint={`POS ${formatRupiah(kpi.piutangSales)} · Konsinyasi ${formatRupiah(kpi.piutangKons)}`}
          sparkline={[kpi.piutangSales, kpi.piutangKons, kpi.piutangTotal]}
        />
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Form */}
        <section className="glass-panel rounded-2xl p-4 sm:p-5 lg:col-span-4">
          <h2 className="mb-1 font-display text-base font-bold text-[#132019]">
            Catat Arus Kas
          </h2>
          <p className="mb-4 text-xs text-[#4B6356]">
            Pengeluaran bahan baku otomatis menambah realisasi Budgeting.
          </p>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <span className="mb-1 block text-xs font-medium text-[#3B5245]">Tipe Transaksi</span>
              <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/70 bg-white/50 p-1">
                <button
                  type="button"
                  onClick={() => handleTipeChange('Inflow')}
                  className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold whitespace-nowrap ${
                    tipe === 'Inflow' ? 'bg-white text-[#059669] shadow-xs' : 'text-[#3B5245]'
                  }`}
                >
                  Inflow (Masuk)
                </button>
                <button
                  type="button"
                  onClick={() => handleTipeChange('Outflow')}
                  className={`min-h-[38px] rounded-lg px-2 text-xs font-semibold whitespace-nowrap ${
                    tipe === 'Outflow' ? 'bg-white text-[#E11D48] shadow-xs' : 'text-[#3B5245]'
                  }`}
                >
                  Outflow (Keluar)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="fin-tgl" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Tanggal
                </label>
                <input
                  id="fin-tgl"
                  type="date"
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="glass-input h-11 w-full rounded-xl px-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="fin-metode" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Metode
                </label>
                <select
                  id="fin-metode"
                  value={metodeBayar}
                  onChange={(e) => setMetodeBayar(e.target.value as PaymentMethod)}
                  className="glass-input h-11 w-full rounded-xl px-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none"
                >
                  {paidMethods.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="fin-kat" className="mb-1 block text-xs font-medium text-[#3B5245]">
                Kategori
              </label>
              <select
                id="fin-kat"
                value={kategori}
                onChange={(e) => setKategori(e.target.value)}
                className="glass-input h-11 w-full rounded-xl px-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none"
              >
                {activeCategories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fin-nominal" className="mb-1 block text-xs font-medium text-[#3B5245]">
                Nominal
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#4B6356]">
                  Rp
                </span>
                <input
                  id="fin-nominal"
                  type="number"
                  min={0}
                  step={1000}
                  inputMode="numeric"
                  placeholder="0"
                  value={nominal || ''}
                  onChange={(e) => setNominal(parsePositiveInt(e.target.value, 0))}
                  className="glass-input h-11 w-full rounded-xl pl-9 pr-3 text-right text-sm font-semibold text-[#132019] focus:border-[#10B981] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="fin-ket" className="mb-1 block text-xs font-medium text-[#3B5245]">
                Keterangan
              </label>
              <input
                id="fin-ket"
                type="text"
                placeholder="Mis. Belanja mangga pasar induk"
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                className="glass-input h-11 w-full rounded-xl px-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none"
              />
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#DC2626]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="glass-pill-active flex h-12 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap"
            >
              <Plus className="h-4 w-4" />
              <span>Simpan {tipe}</span>
            </button>
          </form>
        </section>

        {/* Ledger */}
        <section className="glass-panel rounded-2xl lg:col-span-8">
          <div className="space-y-3 border-b border-white/65 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#132019]">
                Buku Kas
              </h2>
              <span className="text-xs text-[#4B6356] tabular-nums">
                {filteredTracking.length} mutasi
              </span>
            </div>
            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B6356]" />
                <input
                  type="search"
                  placeholder="Cari kategori atau keterangan..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="glass-input h-10 w-full rounded-xl pl-9 pr-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/70 bg-white/50 p-1">
                {(['Semua', 'Inflow', 'Outflow'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterTipe(t)}
                    className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                      filterTipe === t ? 'bg-white text-[#132019] shadow-xs' : 'text-[#3B5245]'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredTracking.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-[#132019]">Belum ada mutasi kas.</p>
              <p className="mt-1 text-xs text-[#4B6356]">
                Catat uang masuk atau keluar lewat form di samping.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/55">
              {filteredTracking.map((t) => {
                const isIn = t.tipe === 'Inflow';
                const isDeleting = confirmDeleteId === t.txId;
                return (
                  <div
                    key={t.txId}
                    className="flex items-start justify-between gap-3 px-4 py-3.5 hover:bg-white/30 sm:px-5"
                  >
                    <div className="flex min-w-0 flex-1 items-start gap-3">
                      <div
                        className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                          isIn ? 'bg-[#ECFDF5] text-[#10B981]' : 'bg-[#FFF1F4] text-[#E11D48]'
                        }`}
                      >
                        {isIn ? (
                          <ArrowDownLeft className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#132019] truncate">
                          {t.keterangan}
                        </p>
                        <p className="mt-0.5 text-xs text-[#64748B] tabular-nums">
                          {t.kategori} · {formatDateId(t.tanggal)} · {t.metodeBayar}
                          {t.syncStatus === 'pending' && (
                            <span className="font-semibold text-[#D97706]"> · Menunggu Sync</span>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <div className="text-right">
                        <p
                          className={`font-display text-sm font-bold tabular-nums ${
                            isIn ? 'text-[#059669]' : 'text-[#E11D48]'
                          }`}
                        >
                          {isIn ? '+' : '-'} {formatRupiah(t.nominal)}
                        </p>
                        <p className="text-[11px] text-[#64748B]">{t.tipe}</p>
                      </div>
                      {isDeleting ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteTracking(t.txId);
                              setConfirmDeleteId(null);
                            }}
                            className="h-8 rounded-lg bg-[#DC2626] px-2 text-xs font-semibold text-white"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="h-8 rounded-lg border border-[#DCE4EC] px-2 text-xs text-[#475569]"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(t.txId)}
                          aria-label={`Hapus mutasi ${t.keterangan}`}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
