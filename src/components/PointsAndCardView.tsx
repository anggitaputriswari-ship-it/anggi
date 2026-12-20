import { useMemo, useState } from 'react';
import { Award, Users, CreditCard, Search, ShoppingBag } from 'lucide-react';
import type { CardKind, CardTemplateSettings, CustomerPointSummary } from '../types';
import { formatDateId, formatNumber, formatRupiah } from '../utils/format';
import { ColorfulKpiCard } from './ColorfulKpiCard';
import { CardGeneratorView } from './CardGeneratorView';

interface PointsAndCardViewProps {
  brandName: string;
  cards: Record<CardKind, CardTemplateSettings>;
  customerPoints: CustomerPointSummary[];
  onUpdateCardSettings: (kind: CardKind, next: CardTemplateSettings) => void;
  onNotify: (tone: 'success' | 'info' | 'warning' | 'error', text: string) => void;
}

export function PointsAndCardView({
  brandName,
  cards,
  customerPoints,
  onUpdateCardSettings,
  onNotify,
}: PointsAndCardViewProps) {
  const [subTab, setSubTab] = useState<'poin' | 'kartu'>('poin');
  const [prefill, setPrefill] = useState<{ kind: CardKind; nama: string } | null>(null);
  const [search, setSearch] = useState('');
  const [filterTipe, setFilterTipe] = useState<'Semua' | 'Member' | 'Reseller'>('Semua');

  const stats = useMemo(() => {
    const members = customerPoints.filter((c) => c.tipe === 'Member').length;
    const resellers = customerPoints.filter((c) => c.tipe === 'Reseller').length;
    const totalPoin = customerPoints.reduce((s, c) => s + c.totalPoin, 0);
    const totalBotol = customerPoints.reduce((s, c) => s + c.totalBotol, 0);
    return { members, resellers, totalPoin, totalBotol };
  }, [customerPoints]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return customerPoints.filter((c) => {
      if (filterTipe !== 'Semua' && c.tipe !== filterTipe) return false;
      if (!q) return true;
      return c.nama.toLowerCase().includes(q);
    });
  }, [customerPoints, search, filterTipe]);

  return (
    <div className="space-y-5">
      {/* Sub-tabs */}
      <div className="inline-grid grid-cols-2 gap-1 rounded-xl border border-white/80 bg-white/55 p-1 backdrop-blur-md">
        <button
          type="button"
          onClick={() => setSubTab('poin')}
          className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
            subTab === 'poin' ? 'bg-white text-[#132019] shadow-xs' : 'text-[#3B5245]'
          }`}
        >
          Rekap Poin ({customerPoints.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('kartu')}
          className={`soft-tap min-h-[40px] rounded-lg px-4 text-sm font-semibold whitespace-nowrap ${
            subTab === 'kartu' ? 'bg-white text-[#132019] shadow-xs' : 'text-[#3B5245]'
          }`}
        >
          Buat Kartu
        </button>
      </div>

      {subTab === 'poin' ? (
        <div className="space-y-5">
          {/* Colorful Summary KPIs */}
          <section className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            <ColorfulKpiCard
              tone="violet"
              icon={Award}
              label="Total Akumulasi Poin"
              value={`${formatNumber(stats.totalPoin)} poin`}
              hint="Member & Reseller aktif"
              sparkline={customerPoints.map((c) => c.totalPoin).reverse()}
            />
            <ColorfulKpiCard
              tone="emerald"
              icon={Users}
              label="Member Aktif"
              value={`${stats.members} org`}
              hint="Pelanggan loyal"
              sparkline={[1, 2, 2, stats.members || 1]}
            />
            <ColorfulKpiCard
              tone="amber"
              icon={CreditCard}
              label="Reseller Aktif"
              value={`${stats.resellers} org`}
              hint="Mitra penjualan"
              sparkline={[1, 1, stats.resellers || 1]}
            />
            <ColorfulKpiCard
              tone="blue"
              icon={ShoppingBag}
              label="Botol Terbeli"
              value={`${formatNumber(stats.totalBotol)} btl`}
              hint="Akumulasi pembelian poin"
              sparkline={customerPoints.map((c) => c.totalBotol).reverse()}
            />
          </section>

          {/* Points Table */}
          <section className="glass-panel rounded-2xl">
            <div className="space-y-3 border-b border-white/65 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-bold text-[#132019]">
                  Daftar Poin Member &amp; Reseller
                </h2>
                <button
                  type="button"
                  onClick={() => setSubTab('kartu')}
                  className="glass-pill-active soft-tap inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold whitespace-nowrap"
                >
                  <CreditCard className="h-3.5 w-3.5" />
                  Buat Kartu
                </button>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B6356]" />
                  <input
                    type="search"
                    placeholder="Cari nama Member atau Reseller..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="glass-input h-10 w-full rounded-xl pl-9 pr-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/70 bg-white/50 p-1">
                  {(['Semua', 'Member', 'Reseller'] as const).map((t) => (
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

            {filtered.length === 0 ? (
              <div className="px-6 py-14 text-center">
                <p className="text-sm font-medium text-[#132019]">Belum ada data poin pelanggan.</p>
                <p className="mt-1 text-xs text-[#4B6356]">
                  Catat transaksi dengan tipe Member atau Reseller di menu POS untuk mengumpulkan poin.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-white/60 text-xs font-semibold text-[#4B6356]">
                      <th className="px-5 py-3">Pelanggan</th>
                      <th className="px-4 py-3 text-right">Order</th>
                      <th className="px-4 py-3 text-right">Total Botol</th>
                      <th className="px-4 py-3 text-right">Total Belanja</th>
                      <th className="px-4 py-3 text-right">Akumulasi Poin</th>
                      <th className="px-5 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/55">
                    {filtered.map((c) => (
                      <tr key={c.key} className="hover:bg-white/35">
                        <td className="px-5 py-3.5">
                          <p className="font-semibold text-[#132019]">{c.nama}</p>
                          <p className="text-xs text-[#64748B]">
                            {c.tipe} · Terakhir {formatDateId(c.terakhirBelanja)}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-right text-[#475569] tabular-nums">
                          {formatNumber(c.totalTransaksi)}
                        </td>
                        <td className="px-4 py-3.5 text-right text-[#475569] tabular-nums">
                          {formatNumber(c.totalBotol)} btl
                        </td>
                        <td className="px-4 py-3.5 text-right text-[#132019] tabular-nums">
                          {formatRupiah(c.totalBelanja)}
                        </td>
                        <td className="px-4 py-3.5 text-right font-display font-bold text-[#6D28D9] tabular-nums">
                          {formatNumber(c.totalPoin)} poin
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setPrefill({
                                kind: c.tipe === 'Reseller' ? 'reseller' : 'member',
                                nama: c.nama,
                              });
                              setSubTab('kartu');
                            }}
                            className="glass-input inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-[#132019] hover:border-[#10B981] hover:bg-[#ECFDF5] whitespace-nowrap"
                          >
                            <CreditCard className="h-3.5 w-3.5" />
                            Buat Kartu
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        <CardGeneratorView
          brandName={brandName}
          cards={cards}
          customerPoints={customerPoints}
          prefill={prefill}
          onClearPrefill={() => setPrefill(null)}
          onUpdateCardSettings={onUpdateCardSettings}
          onNotify={onNotify}
        />
      )}
    </div>
  );
}
