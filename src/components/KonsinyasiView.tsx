import { useMemo, useState } from 'react';
import {
  Store,
  Search,
  Pencil,
  Trash2,
  CheckCircle2,
  Package,
  TrendingUp,
  RotateCcw,
  Clock,
  MapPin,
  Phone,
  ExternalLink,
} from 'lucide-react';
import type {
  ConsignmentRecord,
  ConsignmentStatus,
  PaymentMethod,
  WarungRef,
} from '../types';
import {
  buildGoogleMapsUrl,
  buildWhatsAppUrl,
  formatDateId,
  formatNumber,
  formatRupiah,
  parsePositiveInt,
  splitLokasiKontak,
  todayIso,
} from '../utils/format';
import { ColorfulKpiCard } from './ColorfulKpiCard';

interface KonsinyasiViewProps {
  records: ConsignmentRecord[];
  warungList: WarungRef[];
  paymentMethods?: string[];
  onCreate: (payload: {
    namaWarung: string;
    lokasi: string;
    kontak: string;
    tanggalTitip: string;
    jumlahDititip: number;
    jumlahTerjual: number;
    jumlahRetur: number;
    hargaSetoran: number;
    statusSetoran: ConsignmentStatus;
    catatan: string;
  }) => void;
  onUpdate: (
    txId: string,
    patch: {
      lokasi: string;
      kontak: string;
      jumlahTerjual: number;
      jumlahRetur: number;
      statusSetoran: ConsignmentStatus;
      catatan: string;
    },
    metodeSetor?: PaymentMethod
  ) => void;
  onDelete: (txId: string) => void;
}

const DEFAULT_PAID_METHODS: PaymentMethod[] = [
  'Tunai',
  'QRIS',
  'Transfer BCA',
  'Transfer Mandiri',
  'E-Wallet',
];

function getRecordLokasi(r: ConsignmentRecord): string {
  return r.lokasi?.trim() || splitLokasiKontak(r.lokasiKontak).lokasi;
}

function getRecordKontak(r: ConsignmentRecord): string {
  return r.kontak?.trim() || splitLokasiKontak(r.lokasiKontak).kontak;
}

export function KonsinyasiView({
  records,
  warungList,
  paymentMethods,
  onCreate,
  onUpdate,
  onDelete,
}: KonsinyasiViewProps) {
  const paidMethods = useMemo(
    () => (paymentMethods && paymentMethods.length > 0 ? paymentMethods : DEFAULT_PAID_METHODS),
    [paymentMethods]
  );

  // Dynamically merge default warungs + any previously entered warung names
  const allWarungOptions = useMemo(() => {
    const map = new Map<
      string,
      { nama: string; lokasi: string; kontak: string; hargaSetoran: number }
    >();
    for (const w of warungList) {
      const fallback = splitLokasiKontak(w.lokasiKontak);
      map.set(w.nama.toLowerCase(), {
        nama: w.nama,
        lokasi: w.lokasi?.trim() || fallback.lokasi,
        kontak: w.kontak?.trim() || fallback.kontak,
        hargaSetoran: w.hargaSetoranDefault,
      });
    }
    for (const r of records) {
      const k = r.namaWarung.toLowerCase();
      if (!map.has(k)) {
        map.set(k, {
          nama: r.namaWarung,
          lokasi: getRecordLokasi(r),
          kontak: getRecordKontak(r),
          hargaSetoran: r.hargaSetoran,
        });
      }
    }
    return Array.from(map.values());
  }, [warungList, records]);

  const [namaWarung, setNamaWarung] = useState(allWarungOptions[0]?.nama ?? '');
  const [lokasi, setLokasi] = useState(allWarungOptions[0]?.lokasi ?? '');
  const [kontak, setKontak] = useState(allWarungOptions[0]?.kontak ?? '');
  const [tanggalTitip, setTanggalTitip] = useState(todayIso());
  const [jumlahDititip, setJumlahDititip] = useState(12);
  const [jumlahTerjual, setJumlahTerjual] = useState(0);
  const [jumlahRetur, setJumlahRetur] = useState(0);
  const [hargaSetoran, setHargaSetoran] = useState(allWarungOptions[0]?.hargaSetoran ?? 8500);
  const [statusSetoran, setStatusSetoran] = useState<ConsignmentStatus>('Belum Setor');
  const [catatan, setCatatan] = useState('');
  const [formError, setFormError] = useState('');

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Semua' | ConsignmentStatus>('Semua');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLokasi, setEditLokasi] = useState('');
  const [editKontak, setEditKontak] = useState('');
  const [editTerjual, setEditTerjual] = useState(0);
  const [editRetur, setEditRetur] = useState(0);
  const [editStatus, setEditStatus] = useState<ConsignmentStatus>('Belum Setor');
  const [editCatatan, setEditCatatan] = useState('');
  const [editMetode, setEditMetode] = useState<PaymentMethod>(paidMethods[0] ?? 'Tunai');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const handleWarungInput = (val: string) => {
    setNamaWarung(val);
    const match = allWarungOptions.find((w) => w.nama.toLowerCase() === val.trim().toLowerCase());
    if (match) {
      if (match.lokasi) setLokasi(match.lokasi);
      if (match.kontak) setKontak(match.kontak);
      if (match.hargaSetoran > 0) setHargaSetoran(match.hargaSetoran);
    }
  };

  const previewTagihan = jumlahTerjual * hargaSetoran;
  const previewBelumDisetor = statusSetoran === 'Lunas Setor' ? 0 : previewTagihan;
  const previewSisa = jumlahDititip - jumlahTerjual - jumlahRetur;
  const formMapsUrl = buildGoogleMapsUrl(lokasi);
  const formWaUrl = buildWhatsAppUrl(kontak);

  const kpi = useMemo(() => {
    return records.reduce(
      (acc, r) => {
        acc.dititip += r.jumlahDititip;
        acc.terjual += r.jumlahTerjual;
        acc.retur += r.jumlahRetur;
        acc.tagihan += r.totalTagihan;
        acc.belum += r.belumDisetor;
        return acc;
      },
      { dititip: 0, terjual: 0, retur: 0, tagihan: 0, belum: 0 }
    );
  }, [records]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return records.filter((r) => {
      if (filterStatus !== 'Semua' && r.statusSetoran !== filterStatus) return false;
      if (!q) return true;
      const loc = getRecordLokasi(r).toLowerCase();
      const con = getRecordKontak(r).toLowerCase();
      return (
        r.namaWarung.toLowerCase().includes(q) ||
        loc.includes(q) ||
        con.includes(q) ||
        r.txId.toLowerCase().includes(q)
      );
    });
  }, [records, search, filterStatus]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = namaWarung.trim();
    if (!cleanName) {
      setFormError('Isi nama toko / tempat terlebih dahulu.');
      return;
    }
    if (jumlahDititip <= 0) {
      setFormError('Jumlah botol dititip harus lebih dari 0.');
      return;
    }
    if (jumlahTerjual + jumlahRetur > jumlahDititip) {
      setFormError('Total terjual + retur tidak boleh melebihi jumlah botol dititip.');
      return;
    }
    setFormError('');
    onCreate({
      namaWarung: cleanName,
      lokasi: lokasi.trim(),
      kontak: kontak.trim(),
      tanggalTitip: tanggalTitip || todayIso(),
      jumlahDititip,
      jumlahTerjual,
      jumlahRetur,
      hargaSetoran,
      statusSetoran,
      catatan: catatan.trim(),
    });
    setJumlahDititip(12);
    setJumlahTerjual(0);
    setJumlahRetur(0);
    setStatusSetoran('Belum Setor');
    setCatatan('');
  };

  const startEdit = (r: ConsignmentRecord) => {
    setEditingId(r.txId);
    setEditLokasi(getRecordLokasi(r));
    setEditKontak(getRecordKontak(r));
    setEditTerjual(r.jumlahTerjual);
    setEditRetur(r.jumlahRetur);
    setEditStatus(r.statusSetoran);
    setEditCatatan(r.catatan ?? '');
    setEditMetode(paidMethods[0] ?? 'Tunai');
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-5">
      {/* 4 Colorful KPI Cards */}
      <section aria-label="Ringkasan konsinyasi" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <ColorfulKpiCard
          tone="blue"
          icon={Package}
          label="Total Botol Dititip"
          value={`${formatNumber(kpi.dititip)} btl`}
          hint={`Dari ${allWarungOptions.length} toko / tempat`}
          sparkline={records.map((r) => r.jumlahDititip).reverse()}
        />
        <ColorfulKpiCard
          tone="emerald"
          icon={TrendingUp}
          label="Botol Terjual"
          value={`${formatNumber(kpi.terjual)} btl`}
          hint={`Tagihan ${formatRupiah(kpi.tagihan)}`}
          sparkline={records.map((r) => r.jumlahTerjual).reverse()}
        />
        <ColorfulKpiCard
          tone="rose"
          icon={RotateCcw}
          label="Retur / Rusak"
          value={`${formatNumber(kpi.retur)} btl`}
          hint="Tercatat dari pengecekan"
          sparkline={records.map((r) => r.jumlahRetur).reverse()}
        />
        <ColorfulKpiCard
          tone="amber"
          icon={Clock}
          label="Piutang"
          value={formatRupiah(kpi.belum)}
          hint="Menunggu pelunasan toko"
          sparkline={records.map((r) => r.belumDisetor).reverse()}
        />
      </section>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Form */}
        <section className="glass-panel rounded-2xl p-4 sm:p-5 lg:col-span-5">
          <h2 className="mb-4 font-display text-base font-bold text-[#132019]">
            Catat Titip / Konsinyasi
          </h2>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="kons-warung-nama" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Nama Toko / Tempat
                </label>
                <input
                  id="kons-warung-nama"
                  type="text"
                  list="jusku-warung-datalist"
                  placeholder="Pilih atau ketik nama toko / tempat..."
                  value={namaWarung}
                  onChange={(e) => handleWarungInput(e.target.value)}
                  className="glass-input h-11 w-full rounded-xl px-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none"
                />
                <datalist id="jusku-warung-datalist">
                  {allWarungOptions.map((w) => (
                    <option key={w.nama} value={w.nama} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="kons-tgl" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Tanggal Titip
                </label>
                <input
                  id="kons-tgl"
                  type="date"
                  value={tanggalTitip}
                  onChange={(e) => setTanggalTitip(e.target.value)}
                  className="glass-input h-11 w-full rounded-xl px-2.5 text-xs text-[#132019] focus:border-[#10B981] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            {/* Separate Lokasi (Google Maps) & Kontak (WhatsApp) */}
            <div className="space-y-3 rounded-xl border border-white/80 bg-white/50 p-3">
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label htmlFor="kons-lokasi" className="flex items-center gap-1 text-xs font-medium text-[#3B5245]">
                    <MapPin className="h-3.5 w-3.5 text-[#059669]" />
                    <span>Alamat</span>
                  </label>
                  {formMapsUrl && (
                    <a
                      href={formMapsUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] hover:text-[#047857]"
                    >
                      Cek Maps
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <input
                  id="kons-lokasi"
                  type="text"
                  placeholder="Contoh: Jl. Diponegoro No. 12 atau paste link Maps"
                  value={lokasi}
                  onChange={(e) => setLokasi(e.target.value)}
                  className="glass-input h-10 w-full rounded-xl px-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label htmlFor="kons-kontak" className="flex items-center gap-1 text-xs font-medium text-[#3B5245]">
                    <Phone className="h-3.5 w-3.5 text-[#059669]" />
                    <span>Kontak</span>
                  </label>
                  {formWaUrl && (
                    <a
                      href={formWaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] hover:text-[#047857]"
                    >
                      Chat WA
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                </div>
                <input
                  id="kons-kontak"
                  type="tel"
                  placeholder="Contoh: 0812-3456-7890"
                  value={kontak}
                  onChange={(e) => setKontak(e.target.value)}
                  className="glass-input h-10 w-full rounded-xl px-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label htmlFor="kons-dititip" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Dititip
                </label>
                <input
                  id="kons-dititip"
                  type="number"
                  min={1}
                  inputMode="numeric"
                  value={jumlahDititip}
                  onChange={(e) => setJumlahDititip(parsePositiveInt(e.target.value, 0))}
                  className="glass-input h-11 w-full rounded-xl px-3 text-sm font-semibold text-[#132019] focus:border-[#10B981] focus:outline-none tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="kons-terjual" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Terjual
                </label>
                <input
                  id="kons-terjual"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={jumlahTerjual}
                  onChange={(e) => setJumlahTerjual(parsePositiveInt(e.target.value, 0))}
                  className="glass-input h-11 w-full rounded-xl px-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="kons-retur" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Retur/Rusak
                </label>
                <input
                  id="kons-retur"
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={jumlahRetur}
                  onChange={(e) => setJumlahRetur(parsePositiveInt(e.target.value, 0))}
                  className="glass-input h-11 w-full rounded-xl px-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="kons-harga" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Harga Setoran / Botol
                </label>
                <div className="relative">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs text-[#4B6356]">
                    Rp
                  </span>
                  <input
                    id="kons-harga"
                    type="number"
                    min={0}
                    step={500}
                    inputMode="numeric"
                    value={hargaSetoran}
                    onChange={(e) => setHargaSetoran(parsePositiveInt(e.target.value, 0))}
                    className="glass-input h-11 w-full rounded-xl pl-9 pr-3 text-right text-sm text-[#132019] focus:border-[#10B981] focus:outline-none tabular-nums"
                  />
                </div>
              </div>
              <div>
                <span className="mb-1 block text-xs font-medium text-[#3B5245]">Status Setoran</span>
                <div className="grid grid-cols-2 gap-1 rounded-xl border border-white/70 bg-white/50 p-1">
                  {(['Belum Setor', 'Lunas Setor'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusSetoran(st)}
                      className={`soft-tap min-h-[36px] rounded-lg px-2 text-xs font-semibold whitespace-nowrap ${
                        statusSetoran === st
                          ? st === 'Lunas Setor'
                            ? 'bg-white text-[#059669] shadow-xs'
                            : 'bg-white text-[#D97706] shadow-xs'
                          : 'text-[#3B5245]'
                      }`}
                    >
                      {st === 'Belum Setor' ? 'Piutang' : 'Lunas'}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <input
              type="text"
              placeholder="Catatan (opsional)"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="glass-input h-10 w-full rounded-xl px-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none"
            />

            <div className="space-y-1 rounded-xl border border-white/80 bg-white/60 p-3 text-xs tabular-nums">
              <div className="flex justify-between text-[#4B6356]">
                <span>Sisa stok di toko / tempat</span>
                <span className={`font-semibold ${previewSisa < 0 ? 'text-[#DC2626]' : 'text-[#132019]'}`}>
                  {previewSisa} btl
                </span>
              </div>
              <div className="flex justify-between text-sm text-[#2E4236]">
                <span>Total Tagihan</span>
                <span className="font-display font-bold text-[#132019]">
                  {formatRupiah(previewTagihan)}
                </span>
              </div>
              <div className="flex justify-between text-[#4B6356]">
                <span>Piutang</span>
                <span className={`font-semibold ${previewBelumDisetor > 0 ? 'text-[#D97706]' : 'text-[#059669]'}`}>
                  {formatRupiah(previewBelumDisetor)}
                </span>
              </div>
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
              <Store className="h-4 w-4" />
              <span>Simpan Titipan</span>
            </button>
          </form>
        </section>

        {/* List */}
        <section className="glass-panel rounded-2xl lg:col-span-7">
          <div className="space-y-3 border-b border-white/65 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-base font-bold text-[#132019]">
                Daftar Stok Titipan
              </h2>
              <span className="text-xs text-[#4B6356] tabular-nums">{filtered.length} catatan</span>
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4B6356]" />
                <input
                  type="search"
                  placeholder="Cari toko / tempat, alamat, atau kontak..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="glass-input h-10 w-full rounded-xl pl-9 pr-3 text-sm text-[#132019] focus:border-[#10B981] focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-3 gap-1 rounded-xl border border-white/70 bg-white/50 p-1">
                {(['Semua', 'Belum Setor', 'Lunas Setor'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilterStatus(st)}
                    className={`soft-tap min-h-[34px] rounded-lg px-2.5 text-xs font-semibold whitespace-nowrap ${
                      filterStatus === st ? 'bg-white text-[#132019] shadow-xs' : 'text-[#3B5245]'
                    }`}
                  >
                    {st === 'Belum Setor' ? 'Piutang' : st === 'Lunas Setor' ? 'Lunas' : 'Semua'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-[#132019]">Belum ada data konsinyasi.</p>
            </div>
          ) : (
            <div className="divide-y divide-white/55">
              {filtered.map((r) => {
                const sisa = Math.max(0, r.jumlahDititip - r.jumlahTerjual - r.jumlahRetur);
                const loc = getRecordLokasi(r);
                const con = getRecordKontak(r);
                const mapsUrl = buildGoogleMapsUrl(loc);
                const waUrl = buildWhatsAppUrl(con);
                const isEditing = editingId === r.txId;
                const isDeleting = confirmDeleteId === r.txId;
                const editTagihan = editTerjual * r.hargaSetoran;
                const editInvalid = editTerjual + editRetur > r.jumlahDititip;

                return (
                  <div key={r.txId} className="px-4 py-4 transition-colors hover:bg-white/30 sm:px-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-semibold text-[#132019] truncate">
                          {r.namaWarung}
                          {r.syncStatus === 'pending' && (
                            <span className="ml-1.5 text-[11px] font-semibold text-[#D97706]">
                              · Menunggu Sync
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-[#4B6356] tabular-nums">
                          {formatDateId(r.tanggalTitip)}
                          {r.catatan ? ` · ${r.catatan}` : ''}
                        </p>

                        {/* Separated Lokasi (Maps) & Kontak (WhatsApp) columns */}
                        {(loc || con) && (
                          <div className="grid grid-cols-1 gap-1.5 pt-1 text-xs sm:grid-cols-2">
                            <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-white/75 bg-white/55 px-2.5 py-1.5">
                              <span className="flex min-w-0 items-center gap-1.5 text-[#2E4236]">
                                <MapPin className="h-3.5 w-3.5 shrink-0 text-[#059669]" />
                                <span className="truncate">{loc || 'Belum diisi'}</span>
                              </span>
                              {mapsUrl && (
                                <a
                                  href={mapsUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Buka Google Maps ${r.namaWarung}`}
                                  className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[#059669] hover:text-[#047857]"
                                >
                                  Maps
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>

                            <div className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-white/75 bg-white/55 px-2.5 py-1.5">
                              <span className="flex min-w-0 items-center gap-1.5 text-[#2E4236] tabular-nums">
                                <Phone className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                                <span className="truncate">{con || 'Belum diisi'}</span>
                              </span>
                              {waUrl && (
                                <a
                                  href={waUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Hubungi WhatsApp ${r.namaWarung}`}
                                  className="inline-flex shrink-0 items-center gap-0.5 text-[11px] font-semibold text-[#2563EB] hover:text-[#1D4ED8]"
                                >
                                  WA
                                  <ExternalLink className="h-3 w-3" />
                                </a>
                              )}
                            </div>
                          </div>
                        )}

                        <p className="pt-1 text-xs text-[#3B5245] tabular-nums">
                          Titip <strong className="text-[#132019]">{r.jumlahDititip}</strong> · Laku{' '}
                          <strong className="text-[#059669]">{r.jumlahTerjual}</strong> · Retur{' '}
                          <strong className={r.jumlahRetur > 0 ? 'text-[#E11D48]' : 'text-[#132019]'}>
                            {r.jumlahRetur}
                          </strong>{' '}
                          · Sisa <strong className="text-[#132019]">{sisa}</strong>
                        </p>
                      </div>
                      <div className="shrink-0 text-right">
                        <p className="font-display text-sm font-bold text-[#132019] tabular-nums">
                          {formatRupiah(r.totalTagihan)}
                        </p>
                        <p className="text-[11px] text-[#4B6356] tabular-nums">
                          @{formatRupiah(r.hargaSetoran)}
                        </p>
                        <p
                          className={`mt-0.5 text-xs font-semibold ${
                            r.statusSetoran === 'Lunas Setor' ? 'text-[#059669]' : 'text-[#D97706]'
                          }`}
                        >
                          {r.statusSetoran === 'Lunas Setor' ? 'Lunas' : 'Piutang'}
                        </p>
                      </div>
                    </div>

                    {isEditing ? (
                      <div className="mt-3 space-y-2.5 border-t border-white/60 pt-3">
                        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#3B5245]">
                              Alamat
                            </label>
                            <input
                              type="text"
                              value={editLokasi}
                              onChange={(e) => setEditLokasi(e.target.value)}
                              placeholder="Alamat atau URL Google Maps"
                              className="glass-input h-9 w-full rounded-lg px-2.5 text-xs text-[#132019]"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#3B5245]">
                              Kontak
                            </label>
                            <input
                              type="tel"
                              value={editKontak}
                              onChange={(e) => setEditKontak(e.target.value)}
                              placeholder="0812-xxxx-xxxx"
                              className="glass-input h-9 w-full rounded-lg px-2.5 text-xs text-[#132019] tabular-nums"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#3B5245]">
                              Terjual
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={r.jumlahDititip}
                              value={editTerjual}
                              onChange={(e) => setEditTerjual(parsePositiveInt(e.target.value, 0))}
                              className="glass-input h-9 w-full rounded-lg px-2.5 text-sm text-[#132019] tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#3B5245]">
                              Retur
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={r.jumlahDititip}
                              value={editRetur}
                              onChange={(e) => setEditRetur(parsePositiveInt(e.target.value, 0))}
                              className="glass-input h-9 w-full rounded-lg px-2.5 text-sm text-[#132019] tabular-nums"
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#3B5245]">
                              Status
                            </label>
                            <select
                              value={editStatus}
                              onChange={(e) => setEditStatus(e.target.value as ConsignmentStatus)}
                              className="glass-input h-9 w-full rounded-lg px-2 text-xs text-[#132019]"
                            >
                              <option value="Belum Setor">Piutang</option>
                              <option value="Lunas Setor">Lunas</option>
                            </select>
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#3B5245]">
                              Metode
                            </label>
                            <select
                              value={editMetode}
                              disabled={editStatus !== 'Lunas Setor'}
                              onChange={(e) => setEditMetode(e.target.value as PaymentMethod)}
                              className="glass-input h-9 w-full rounded-lg px-2 text-xs text-[#132019] disabled:opacity-50"
                            >
                              {paidMethods.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          </div>
                        </div>
                        <input
                          type="text"
                          placeholder="Catatan"
                          value={editCatatan}
                          onChange={(e) => setEditCatatan(e.target.value)}
                          className="glass-input h-9 w-full rounded-lg px-2.5 text-xs text-[#132019]"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs text-[#3B5245] tabular-nums">
                            {editInvalid ? (
                              <span className="font-medium text-[#DC2626]">
                                Terjual + retur melebihi stok ({r.jumlahDititip}).
                              </span>
                            ) : (
                              <>
                                Tagihan: <strong>{formatRupiah(editTagihan)}</strong>
                              </>
                            )}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={editInvalid}
                              onClick={() => {
                                onUpdate(
                                  r.txId,
                                  {
                                    lokasi: editLokasi.trim(),
                                    kontak: editKontak.trim(),
                                    jumlahTerjual: editTerjual,
                                    jumlahRetur: editRetur,
                                    statusSetoran: editStatus,
                                    catatan: editCatatan.trim(),
                                  },
                                  editStatus === 'Lunas Setor' ? editMetode : undefined
                                );
                                setEditingId(null);
                              }}
                              className="h-9 rounded-lg bg-[#10B981] px-3 text-xs font-semibold text-white disabled:opacity-50"
                            >
                              Simpan
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingId(null)}
                              className="glass-input h-9 rounded-lg px-2.5 text-xs text-[#3B5245]"
                            >
                              Batal
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : isDeleting ? (
                      <div className="mt-2.5 flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onDelete(r.txId);
                            setConfirmDeleteId(null);
                          }}
                          className="h-9 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white"
                        >
                          Ya, Hapus
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="glass-input h-9 rounded-lg px-2.5 text-xs text-[#3B5245]"
                        >
                          Batal
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2.5 flex flex-wrap items-center justify-end gap-2">
                        {r.statusSetoran === 'Belum Setor' && r.totalTagihan > 0 && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdate(
                                r.txId,
                                {
                                  lokasi: loc,
                                  kontak: con,
                                  jumlahTerjual: r.jumlahTerjual,
                                  jumlahRetur: r.jumlahRetur,
                                  statusSetoran: 'Lunas Setor',
                                  catatan: r.catatan ?? '',
                                },
                                paidMethods[0] ?? 'Tunai'
                              )
                            }
                            className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5]/90 px-2.5 text-xs font-semibold text-[#059669] hover:bg-[#D1FAE5] whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Tandai Lunas
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => startEdit(r)}
                          className="glass-input inline-flex h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-medium text-[#132019] hover:bg-white/90 whitespace-nowrap"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Update Stok
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(r.txId)}
                          aria-label={`Hapus konsinyasi ${r.namaWarung}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#4B6356] hover:bg-[#FEF2F2]/90 hover:text-[#DC2626]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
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
