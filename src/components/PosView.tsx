import { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Minus,
  Trash2,
  Receipt,
  Search,
  CheckCircle2,
  Calendar,
  ShoppingBag,
  TrendingUp,
  ArrowUpRight,
  Clock,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  Pencil,
  SlidersHorizontal,
} from 'lucide-react';
import type {
  AppSettings,
  BottleSize,
  CustomerPointSummary,
  CustomerType,
  PaymentMethod,
  PaymentStatus,
  ProductRef,
  SaleItem,
  SaleRecord,
} from '../types';
import {
  addDaysToIso,
  formatDateId,
  formatFullDateId,
  formatNumber,
  formatRupiah,
  getGreetingId,
  normalizeCustomerKey,
  parsePositiveInt,
  shiftDaysIso,
  todayIso,
} from '../utils/format';
import { ColorfulKpiCard } from './ColorfulKpiCard';
import { PosMenuManagerModal } from './PosMenuManagerModal';
import {
  getProductImageForSize,
  getProductPrice,
  isProductAvailableForSize,
} from '../utils/product';

interface PosViewProps {
  sales: SaleRecord[];
  settings: AppSettings;
  customerPoints: CustomerPointSummary[];
  onCreateSale: (payload: {
    tanggal: string;
    namaPelanggan: string;
    tipePelanggan: CustomerType;
    items: SaleItem[];
    statusBayar: PaymentStatus;
    metodeBayar: PaymentMethod;
    catatan: string;
  }) => void;
  onUpdateSale: (
    txId: string,
    patch: {
      statusBayar: PaymentStatus;
      metodeBayar: PaymentMethod;
      catatan: string;
    }
  ) => void;
  onSettleSale: (txId: string, metode: PaymentMethod) => void;
  onDeleteSale: (txId: string) => void;
  onOpenReceipt: (sale: SaleRecord) => void;
  onUpdateProducts: (next: ProductRef[]) => void;
  onNotify: (tone: 'success' | 'info' | 'warning' | 'error', text: string) => void;
}

const BOTTLE_SIZES: BottleSize[] = ['100ml', '250ml'];
const CUSTOMER_TYPES: CustomerType[] = ['Reguler', 'Member', 'Reseller'];

function ProductImage({ product, size }: { product: ProductRef; size: BottleSize }) {
  const imageUrl = getProductImageForSize(product, size);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  if (!imageUrl || failed) {
    return (
      <div
        className="flex aspect-square w-full items-center justify-center rounded-xl"
        style={{ backgroundColor: `${product.accentHex ?? '#10B981'}20` }}
      >
        <div
          className="flex h-12 w-12 items-center justify-center rounded-2xl text-white font-display text-lg font-bold"
          style={{ backgroundColor: product.accentHex ?? '#10B981' }}
        >
          {product.nama.replace('Jus ', '').slice(0, 2).toUpperCase()}
        </div>
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={`${product.nama} ${size}`}
      loading="lazy"
      decoding="async"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="aspect-square w-full rounded-xl object-cover bg-white/60"
    />
  );
}

export function PosView({
  sales,
  settings,
  customerPoints,
  onCreateSale,
  onUpdateSale,
  onSettleSale,
  onDeleteSale,
  onOpenReceipt,
  onUpdateProducts,
  onNotify,
}: PosViewProps) {
  const paymentOptions = useMemo(() => {
    const base =
      Array.isArray(settings.paymentMethods) && settings.paymentMethods.length > 0
        ? settings.paymentMethods
        : ['Tunai', 'QRIS', 'Transfer BCA', 'Transfer Mandiri', 'E-Wallet'];
    return base;
  }, [settings.paymentMethods]);

  const today = todayIso();
  // Daily Shift mode: defaults to today so every new day starts crisp & clear!
  const [viewMode, setViewMode] = useState<'harian' | 'semua'>('harian');
  const [activeDate, setActiveDate] = useState<string>(today);

  const [selectedSize, setSelectedSize] = useState<BottleSize>('250ml');
  const [namaPelanggan, setNamaPelanggan] = useState('');
  const [tipePelanggan, setTipePelanggan] = useState<CustomerType>('Reguler');
  const [cart, setCart] = useState<SaleItem[]>([]);
  const [statusBayar, setStatusBayar] = useState<PaymentStatus>('Lunas');
  const [metodeBayar, setMetodeBayar] = useState<PaymentMethod>(paymentOptions[0] ?? 'Tunai');
  const [catatan, setCatatan] = useState('');
  const [formError, setFormError] = useState('');

  // Custom item quick add & menu manager modal
  const [showCustom, setShowCustom] = useState(false);
  const [showMenuManager, setShowMenuManager] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customPrice, setCustomPrice] = useState(10000);

  // History filter & inline edit
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'Semua' | PaymentStatus>('Semua');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [settleTargetId, setSettleTargetId] = useState<string | null>(null);
  const [settleMethod, setSettleMethod] = useState<PaymentMethod>(paymentOptions[0] ?? 'Tunai');
  const [editingSaleId, setEditingSaleId] = useState<string | null>(null);
  const [editSaleStatus, setEditSaleStatus] = useState<PaymentStatus>('Lunas');
  const [editSaleMethod, setEditSaleMethod] = useState<PaymentMethod>('Tunai');
  const [editSaleCatatan, setEditSaleCatatan] = useState('');

  const greeting = useMemo(() => getGreetingId(new Date()), []);
  const fullDateLabel = useMemo(() => formatFullDateId(new Date()), []);
  const ownerDisplay = settings.auth?.ownerName?.trim() || 'Owner';
  const subtitleText =
    settings.posSubtitle?.trim() ||
    'Pantau penjualan botol segar dan catat pesanan POS hari ini.';

  const handleChangeCustomerType = (nextType: CustomerType) => {
    setTipePelanggan(nextType);
    setCart((prev) =>
      prev.map((item) => {
        if (!item.ukuran) return item;
        const baseName = item.varian.replace(` ${item.ukuran}`, '').trim();
        const found = settings.produkList.find((p) => p.nama === baseName);
        if (!found) return item;
        const nextPrice = getProductPrice(found, item.ukuran, nextType);
        if (nextPrice <= 0) return item;
        return { ...item, hargaSatuan: nextPrice };
      })
    );
  };

  const visibleProducts = useMemo(
    () =>
      settings.produkList.filter((product) =>
        isProductAvailableForSize(product, selectedSize, tipePelanggan)
      ),
    [settings.produkList, selectedSize, tipePelanggan]
  );

  const handleNameChange = (value: string) => {
    setNamaPelanggan(value);
    const key = normalizeCustomerKey(value);
    const match = customerPoints.find((c) => c.key === key);
    if (match && match.tipe !== tipePelanggan) {
      handleChangeCustomerType(match.tipe);
    }
  };

  const handleTapProduct = (product: ProductRef) => {
    const label = `${product.nama} ${selectedSize}`;
    const price = getProductPrice(product, selectedSize, tipePelanggan);
    setFormError('');
    setCart((prev) => {
      const idx = prev.findIndex((i) => i.varian === label);
      if (idx >= 0) {
        return prev.map((it, i) => (i === idx ? { ...it, qty: it.qty + 1 } : it));
      }
      return [
        ...prev,
        {
          id: `it-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          varian: label,
          qty: 1,
          hargaSatuan: price,
          ukuran: selectedSize,
        },
      ];
    });
  };

  const handleAddCustom = () => {
    if (!customName.trim() || customPrice <= 0) return;
    const label = `${customName.trim()} ${selectedSize}`;
    setCart((prev) => [
      ...prev,
      {
        id: `it-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        varian: label,
        qty: 1,
        hargaSatuan: customPrice,
        ukuran: selectedSize,
      },
    ]);
    setCustomName('');
    setShowCustom(false);
    setFormError('');
  };

  const updateCartItem = (id: string, patch: Partial<SaleItem>) => {
    setCart((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const removeCartItem = (id: string) => {
    setCart((prev) => prev.filter((it) => it.id !== id));
  };

  const getQtyInCartForProduct = (product: ProductRef, size: BottleSize) => {
    const label = `${product.nama} ${size}`;
    return cart.find((i) => i.varian === label)?.qty ?? 0;
  };

  const totalQty = cart.reduce((s, i) => s + Math.max(0, i.qty), 0);
  const totalHarga = cart.reduce((s, i) => s + Math.max(0, i.qty) * Math.max(0, i.hargaSatuan), 0);
  const kasMasuk = statusBayar === 'Lunas' ? totalHarga : 0;
  const piutang = statusBayar === 'Piutang' ? totalHarga : 0;
  const poinDidapat = tipePelanggan === 'Reguler' ? 0 : totalQty * settings.poinPerQty;

  const existingPoints = useMemo(() => {
    if (tipePelanggan === 'Reguler' || !namaPelanggan.trim()) return 0;
    const key = normalizeCustomerKey(namaPelanggan);
    return customerPoints.find((c) => c.key === key)?.totalPoin ?? 0;
  }, [customerPoints, namaPelanggan, tipePelanggan]);

  // Scoped sales depending on Daily Shift vs All Days
  const scopedSales = useMemo(() => {
    if (viewMode === 'semua') return sales;
    return sales.filter((s) => s.tanggal === activeDate);
  }, [sales, viewMode, activeDate]);

  // KPI + 7-day sparklines (KPI numbers reflect active day when in Per Hari mode!)
  const kpi = useMemo(() => {
    const days = Array.from({ length: 7 }, (_, i) => shiftDaysIso(i - 6));
    const qtySeries = days.map((d) =>
      sales.filter((s) => s.tanggal === d).reduce((sum, s) => sum + s.totalQty, 0)
    );
    const kasSeries = days.map((d) =>
      sales.filter((s) => s.tanggal === d).reduce((sum, s) => sum + s.kasMasuk, 0)
    );
    const kotorSeries = days.map((d) =>
      sales.filter((s) => s.tanggal === d).reduce((sum, s) => sum + s.totalHarga, 0)
    );
    const piutangSeries = days.map((d) =>
      sales.filter((s) => s.tanggal === d).reduce((sum, s) => sum + s.piutang, 0)
    );

    const totals = scopedSales.reduce(
      (acc, s) => {
        acc.qty += s.totalQty;
        acc.kotor += s.totalHarga;
        acc.kas += s.kasMasuk;
        acc.piutang += s.piutang;
        acc.poin += s.poin;
        if (s.statusBayar === 'Piutang') acc.piutangCount += 1;
        return acc;
      },
      { qty: 0, kotor: 0, kas: 0, piutang: 0, poin: 0, piutangCount: 0 }
    );

    return { ...totals, count: scopedSales.length, qtySeries, kasSeries, kotorSeries, piutangSeries };
  }, [sales, scopedSales]);

  const filteredSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return scopedSales.filter((s) => {
      if (filterStatus !== 'Semua' && s.statusBayar !== filterStatus) return false;
      if (!q) return true;
      return (
        s.namaPelanggan.toLowerCase().includes(q) ||
        s.txId.toLowerCase().includes(q) ||
        s.items.some((i) => i.varian.toLowerCase().includes(q))
      );
    });
  }, [scopedSales, search, filterStatus]);

  // Group sales by date for clean daily clarity in "Semua" mode
  const groupedSales = useMemo(() => {
    const map = new Map<string, { date: string; totalQty: number; totalHarga: number; rows: SaleRecord[] }>();
    for (const s of filteredSales) {
      const existing = map.get(s.tanggal);
      if (!existing) {
        map.set(s.tanggal, { date: s.tanggal, totalQty: s.totalQty, totalHarga: s.totalHarga, rows: [s] });
      } else {
        existing.totalQty += s.totalQty;
        existing.totalHarga += s.totalHarga;
        existing.rows.push(s);
      }
    }
    return Array.from(map.values()).sort((a, b) => b.date.localeCompare(a.date));
  }, [filteredSales]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0 || totalQty <= 0) {
      setFormError('Tap menu jus di sebelah kiri untuk menambahkan pesanan ke keranjang.');
      return;
    }
    if (tipePelanggan !== 'Reguler' && !namaPelanggan.trim()) {
      setFormError(`Isi nama pelanggan agar poin ${tipePelanggan} tercatat.`);
      return;
    }
    setFormError('');
    onCreateSale({
      tanggal: activeDate || today,
      namaPelanggan: namaPelanggan.trim() || 'Pelanggan Umum',
      tipePelanggan,
      items: cart.filter((i) => i.qty > 0),
      statusBayar,
      metodeBayar: statusBayar === 'Piutang' ? 'Tempo' : metodeBayar,
      catatan: catatan.trim(),
    });
    setCart([]);
    setNamaPelanggan('');
    setTipePelanggan('Reguler');
    setStatusBayar('Lunas');
    setMetodeBayar(paymentOptions[0] ?? 'Tunai');
    setCatatan('');
  };

  const scopeLabel =
    viewMode === 'semua'
      ? 'Semua'
      : activeDate === today
      ? 'Hari Ini'
      : formatDateId(activeDate);

  const startEditSale = (sale: SaleRecord) => {
    setEditingSaleId(sale.txId);
    setEditSaleStatus(sale.statusBayar);
    setEditSaleMethod(
      sale.statusBayar === 'Piutang' ? paymentOptions[0] ?? 'Tunai' : sale.metodeBayar
    );
    setEditSaleCatatan(sale.catatan ?? '');
    setSettleTargetId(null);
    setConfirmDeleteId(null);
  };

  return (
    <div className="space-y-5">
      {/* Greeting + Daily Shift Date Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-[#132019] sm:text-[28px]">
            {greeting}, {ownerDisplay}!
          </h1>
          <p className="mt-0.5 text-sm text-[#4B5E53]">{subtitleText}</p>
        </div>

        {/* Daily Shift Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="glass-panel inline-flex items-center gap-1 rounded-full p-1">
            <button
              type="button"
              onClick={() => {
                setViewMode('harian');
                setActiveDate(today);
              }}
              className={`soft-tap min-h-[34px] rounded-full px-3.5 text-xs font-semibold whitespace-nowrap ${
                viewMode === 'harian' && activeDate === today
                  ? 'glass-pill-active'
                  : 'text-[#424B65] hover:text-[#141824]'
              }`}
            >
              Hari Ini
            </button>
            <button
              type="button"
              onClick={() => setViewMode('semua')}
              className={`soft-tap min-h-[34px] rounded-full px-3.5 text-xs font-semibold whitespace-nowrap ${
                viewMode === 'semua'
                  ? 'glass-pill-active'
                  : 'text-[#424B65] hover:text-[#141824]'
              }`}
            >
              Semua
            </button>
          </div>

          <div className="glass-panel inline-flex items-center gap-1 rounded-full px-1.5 py-1">
            <button
              type="button"
              aria-label="Hari sebelumnya"
              onClick={() => {
                setViewMode('harian');
                setActiveDate((d) => addDaysToIso(d, -1));
              }}
              className="soft-tap flex h-8 w-8 items-center justify-center rounded-full text-[#424B65] hover:bg-white/75"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <label className="relative flex cursor-pointer items-center gap-1.5 px-1.5 text-xs font-semibold text-[#141824]">
              <Calendar className="h-3.5 w-3.5 text-[#5B50F6]" />
              <span className="tabular-nums whitespace-nowrap">
                {activeDate === today && viewMode === 'harian'
                  ? fullDateLabel
                  : formatDateId(activeDate)}
              </span>
              <input
                type="date"
                aria-label="Pilih tanggal transaksi"
                value={activeDate}
                onChange={(e) => {
                  if (e.target.value) {
                    setViewMode('harian');
                    setActiveDate(e.target.value);
                  }
                }}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              aria-label="Hari berikutnya"
              onClick={() => {
                setViewMode('harian');
                setActiveDate((d) => addDaysToIso(d, 1));
              }}
              className="soft-tap flex h-8 w-8 items-center justify-center rounded-full text-[#424B65] hover:bg-white/75"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Colorful Glass KPI Cards */}
      <section aria-label="Ringkasan POS" className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <ColorfulKpiCard
          tone="violet"
          icon={ShoppingBag}
          label="Total Terjual"
          value={`${formatNumber(kpi.qty)} btl`}
          hint={`${kpi.count} order · ${formatNumber(kpi.poin)} poin`}
          sparkline={kpi.qtySeries}
        />
        <ColorfulKpiCard
          tone="emerald"
          icon={TrendingUp}
          label="Kas Masuk"
          value={formatRupiah(kpi.kas)}
          hint="Pembayaran status lunas"
          sparkline={kpi.kasSeries}
        />
        <ColorfulKpiCard
          tone="amber"
          icon={Clock}
          label="Piutang"
          value={formatRupiah(kpi.piutang)}
          hint={kpi.piutangCount > 0 ? `${kpi.piutangCount} pesanan belum lunas` : 'Semua lunas'}
          sparkline={kpi.piutangSeries}
        />
        <ColorfulKpiCard
          tone="blue"
          icon={ArrowUpRight}
          label="Omzet Kotor"
          value={formatRupiah(kpi.kotor)}
          hint={`Total tersimpan: ${sales.length} trx`}
          sparkline={kpi.kotorSeries}
        />
      </section>

      {/* Main POS Workspace */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Visual Product Menu Grid (clean — no customer type switcher here!) */}
        <section className="glass-panel rounded-2xl p-4 sm:p-5 lg:col-span-7">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-[#132019]">
                Pilih Menu Jus
              </h2>
              <p className="text-xs text-[#4B5E53]">
                {visibleProducts.length} menu aktif ukuran {selectedSize}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
              {/* Bottle Size Toggle: 100ml vs 250ml */}
              <div className="inline-grid grid-cols-2 gap-1 rounded-full border border-white/85 bg-white/50 p-1">
                {BOTTLE_SIZES.map((sz) => {
                  const active = selectedSize === sz;
                  return (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => setSelectedSize(sz)}
                      className={`soft-tap min-h-[36px] rounded-full px-3.5 text-xs font-bold whitespace-nowrap ${
                        active
                          ? 'glass-pill-active'
                          : 'text-[#424B65] hover:text-[#141824]'
                      }`}
                    >
                      {sz}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => setShowCustom((v) => !v)}
                className="soft-tap inline-flex h-[44px] items-center gap-1 rounded-full border border-white/85 bg-white/70 px-3 text-xs font-semibold text-[#132019] hover:bg-white/95 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                Custom
              </button>

              <button
                type="button"
                onClick={() => setShowMenuManager(true)}
                className="soft-tap inline-flex h-[44px] items-center gap-1.5 rounded-full border border-white/85 bg-white/75 px-3.5 text-xs font-semibold text-[#141824] hover:bg-white whitespace-nowrap"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-[#5B50F6]" />
                Kelola Menu
              </button>
            </div>
          </div>

          {showCustom && (
            <div className="mb-4 flex flex-col gap-2 rounded-xl bg-white/65 p-3 ring-1 ring-[#D5E1DA]/70 sm:flex-row">
              <input
                type="text"
                placeholder="Nama varian custom (mis. Jus Sirsak)"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                className="glass-input h-10 flex-1 rounded-lg px-3 text-xs"
              />
              <input
                type="number"
                min={0}
                step={500}
                value={customPrice}
                onChange={(e) => setCustomPrice(parsePositiveInt(e.target.value, 0))}
                className="glass-input h-10 w-full rounded-lg px-3 text-right text-xs font-semibold tabular-nums sm:w-28"
              />
              <button
                type="button"
                onClick={handleAddCustom}
                className="h-10 rounded-lg bg-[#10B981] px-4 text-xs font-semibold text-white hover:bg-[#059669] whitespace-nowrap"
              >
                Tambah
              </button>
            </div>
          )}

          {/* Photo Product Grid — only active items with price > 0 for selected size */}
          {visibleProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/45 px-4 py-12 text-center">
              <p className="text-sm font-semibold text-[#141824]">
                Belum ada menu untuk ukuran {selectedSize}.
              </p>
              <button
                type="button"
                onClick={() => setShowMenuManager(true)}
                className="glass-pill-active soft-tap mt-3 inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-xs font-semibold"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                Kelola Menu {selectedSize}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {visibleProducts.map((product) => {
                const price = getProductPrice(product, selectedSize, tipePelanggan);
                const qtyActive = getQtyInCartForProduct(product, selectedSize);

                return (
                  <button
                    key={`${product.id}-${selectedSize}`}
                    type="button"
                    onClick={() => handleTapProduct(product)}
                    className={`soft-tap group relative flex flex-col overflow-hidden rounded-[20px] border p-2 text-left ${
                      qtyActive > 0
                        ? 'border-[#6E60FF]/80 bg-white/78 shadow-[0_12px_26px_-12px_rgba(91,80,246,0.45)] ring-1 ring-[#6E60FF]/35'
                        : 'border-white/85 bg-white/48 hover:border-white hover:bg-white/75'
                    }`}
                  >
                    <div className="relative">
                      <ProductImage product={product} size={selectedSize} />
                      {qtyActive > 0 && (
                        <span className="glass-pill-active absolute right-2 top-2 flex h-7 min-w-[28px] items-center justify-center rounded-full px-2 font-display text-xs font-bold tabular-nums">
                          {qtyActive}
                        </span>
                      )}
                    </div>
                    <div className="mt-2.5 px-1 pb-1">
                      <p className="font-display text-sm font-bold text-[#132019] truncate">
                        {product.nama}
                      </p>
                      <div className="mt-0.5 flex items-baseline justify-between gap-1">
                        <span className="text-xs font-bold text-[#059669] tabular-nums">
                          {formatRupiah(price)}
                        </span>
                        <span className="text-[11px] font-medium text-[#5C7265] tabular-nums">
                          {selectedSize}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Cart & Checkout Panel (with Tipe Pelanggan dropdown moved here!) */}
        <section className="glass-panel-strong rounded-2xl p-4 sm:p-5 lg:col-span-5 lg:sticky lg:top-6">
          <div className="mb-3 flex items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#132019]">
                Keranjang Pesanan
              </h2>
              <p className="text-[11px] text-[#5C7265] tabular-nums">
                Tanggal simpan: <strong className="text-[#132019]">{formatDateId(activeDate)}</strong>
              </p>
            </div>
            <span className="text-xs font-bold text-[#059669] tabular-nums">
              {totalQty} botol
            </span>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {/* Cart Items */}
            {cart.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#B7C9BE] bg-white/50 px-4 py-7 text-center">
                <p className="text-sm font-medium text-[#3B5245]">Keranjang masih kosong</p>
                <p className="mt-1 text-xs text-[#5C7265]">
                  Pilih ukuran botol lalu tap gambar menu jus.
                </p>
              </div>
            ) : (
              <div className="max-h-56 divide-y divide-[#132019]/8 overflow-y-auto pr-1">
                {cart.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-[#132019] truncate">{item.varian}</p>
                      <p className="text-xs text-[#5C7265] tabular-nums">
                        {formatRupiah(item.hargaSatuan)} / btl
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <div className="flex items-center rounded-lg border border-[#D5E1DA] bg-white/80">
                        <button
                          type="button"
                          aria-label="Kurangi"
                          onClick={() =>
                            item.qty <= 1
                              ? removeCartItem(item.id)
                              : updateCartItem(item.id, { qty: item.qty - 1 })
                          }
                          className="flex h-8 w-8 items-center justify-center rounded-l-lg text-[#132019] hover:bg-[#E8F3EC]"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-7 text-center text-xs font-bold text-[#132019] tabular-nums">
                          {item.qty}
                        </span>
                        <button
                          type="button"
                          aria-label="Tambah"
                          onClick={() => updateCartItem(item.id, { qty: item.qty + 1 })}
                          className="flex h-8 w-8 items-center justify-center rounded-r-lg text-[#132019] hover:bg-[#E8F3EC]"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label={`Hapus ${item.varian}`}
                        onClick={() => removeCartItem(item.id)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-[#5C7265] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Nama & Tipe Pelanggan (dropdown select inside Cart!) */}
            <div className="grid grid-cols-1 gap-3 border-t border-[#132019]/10 pt-3 sm:grid-cols-2">
              <div>
                <label htmlFor="pos-nama" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Nama Pelanggan
                </label>
                <input
                  id="pos-nama"
                  type="text"
                  list="pos-customer-list"
                  placeholder="Mis. Rina Kusuma"
                  value={namaPelanggan}
                  onChange={(e) => handleNameChange(e.target.value)}
                  className="glass-input h-10 w-full rounded-xl px-3 text-xs text-[#132019]"
                />
                <datalist id="pos-customer-list">
                  {customerPoints.map((c) => (
                    <option key={c.key} value={c.nama} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="pos-tipe" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Kategori Pelanggan
                </label>
                <select
                  id="pos-tipe"
                  value={tipePelanggan}
                  onChange={(e) => handleChangeCustomerType(e.target.value as CustomerType)}
                  className="glass-input h-10 w-full rounded-xl px-3 text-xs font-semibold text-[#132019]"
                >
                  {CUSTOMER_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <span className="mb-1 block text-xs font-medium text-[#3B5245]">Status Bayar</span>
                <div className="grid grid-cols-2 gap-1 rounded-xl bg-white/60 p-1 ring-1 ring-[#D5E1DA]/80">
                  {(['Lunas', 'Piutang'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => {
                        setStatusBayar(st);
                        setMetodeBayar(
                          st === 'Piutang'
                            ? 'Tempo'
                            : metodeBayar === 'Tempo'
                            ? paymentOptions[0] ?? 'Tunai'
                            : metodeBayar
                        );
                      }}
                      className={`min-h-[34px] rounded-lg px-1.5 text-xs font-semibold ${
                        statusBayar === st
                          ? st === 'Lunas'
                            ? 'bg-[#10B981] text-white shadow-xs'
                            : 'bg-[#F59E0B] text-white shadow-xs'
                          : 'text-[#3B5245]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="pos-metode" className="mb-1 block text-xs font-medium text-[#3B5245]">
                  Metode Bayar
                </label>
                <select
                  id="pos-metode"
                  value={statusBayar === 'Piutang' ? 'Tempo' : metodeBayar}
                  disabled={statusBayar === 'Piutang'}
                  onChange={(e) => setMetodeBayar(e.target.value as PaymentMethod)}
                  className="glass-input h-[42px] w-full rounded-xl px-2.5 text-xs text-[#132019] disabled:opacity-70"
                >
                  {statusBayar === 'Piutang' ? (
                    <option value="Tempo">Tempo</option>
                  ) : (
                    paymentOptions.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            <input
              type="text"
              placeholder="Catatan pesanan (opsional)"
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              className="glass-input h-10 w-full rounded-xl px-3 text-xs"
            />

            {/* Totals */}
            <div className="space-y-1.5 rounded-xl border border-white/80 bg-white/55 p-3.5 text-xs tabular-nums">
              <div className="flex items-center justify-between text-[#3B5245]">
                <span>Total Pesanan ({totalQty} btl)</span>
                <span className="font-display text-lg font-bold text-[#132019]">
                  {formatRupiah(totalHarga)}
                </span>
              </div>
              <div className="flex items-center justify-between text-[#5C7265]">
                <span>{statusBayar === 'Lunas' ? 'Kas Masuk' : 'Masuk Piutang'}</span>
                <span className={`font-semibold ${statusBayar === 'Lunas' ? 'text-[#059669]' : 'text-[#B45309]'}`}>
                  {formatRupiah(statusBayar === 'Lunas' ? kasMasuk : piutang)}
                </span>
              </div>
              {tipePelanggan !== 'Reguler' && (
                <div className="flex items-center justify-between text-[#6D28D9]">
                  <span className="inline-flex items-center gap-1 font-medium">
                    <Sparkles className="h-3.5 w-3.5" />
                    Poin {tipePelanggan}
                  </span>
                  <span className="font-semibold">
                    +{poinDidapat} poin
                    {existingPoints > 0 ? ` (total ${existingPoints + poinDidapat})` : ''}
                  </span>
                </div>
              )}
            </div>

            {formError && (
              <p role="alert" className="text-xs font-medium text-[#DC2626]">
                {formError}
              </p>
            )}

            <button
              type="submit"
              className="glass-pill-active flex h-12 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-bold transition-transform active:scale-[0.99] whitespace-nowrap"
            >
              <Receipt className="h-4 w-4" />
              <span>Simpan &amp; Buat Nota</span>
            </button>
          </form>
        </section>
      </div>

      {/* Transaction History (Grouped by Day or Filtered to Active Day) */}
      <section className="glass-panel overflow-hidden rounded-2xl">
        <div className="space-y-3 border-b border-[#132019]/8 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#132019]">
                {viewMode === 'semua'
                  ? 'Arsip Transaksi per Hari'
                  : activeDate === today
                  ? 'Transaksi Hari Ini'
                  : `Transaksi Tanggal ${formatDateId(activeDate)}`}
              </h2>
              {viewMode === 'semua' && (
                <p className="text-xs text-[#5C7265]">
                  Semua riwayat dikelompokkan rapi per tanggal.
                </p>
              )}
            </div>
            <span className="text-xs font-semibold text-[#3B5245] tabular-nums">
              {filteredSales.length} transaksi
            </span>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#5C7265]" />
              <input
                type="search"
                placeholder="Cari pelanggan, varian, atau no. nota..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="glass-input h-10 w-full rounded-xl pl-9 pr-3 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-1 rounded-xl bg-white/60 p-1 ring-1 ring-[#D5E1DA]/80">
              {(['Semua', 'Lunas', 'Piutang'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setFilterStatus(st)}
                  className={`min-h-[34px] rounded-lg px-3 text-xs font-semibold whitespace-nowrap ${
                    filterStatus === st ? 'bg-[#FFFFFF] text-[#132019] shadow-xs' : 'text-[#4B5E53]'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        </div>

        {groupedSales.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-semibold text-[#132019]">
              {viewMode === 'semua'
                ? 'Belum ada transaksi tersimpan.'
                : `Belum ada transaksi pada ${scopeLabel}.`}
            </p>
            <p className="mt-1 text-xs text-[#5C7265]">
              Hari ini masih bersih dan siap menerima pesanan baru.
            </p>
          </div>
        ) : (
          <div>
            {groupedSales.map((group) => (
              <div key={group.date}>
                {viewMode === 'semua' && (
                  <div className="flex items-center justify-between gap-2 border-y border-[#132019]/8 bg-white/50 px-4 py-2 text-xs sm:px-5">
                    <span className="font-semibold text-[#132019]">
                      {group.date === today ? `Hari Ini · ${formatDateId(group.date)}` : formatDateId(group.date)}
                    </span>
                    <span className="font-medium text-[#3B5245] tabular-nums">
                      {group.totalQty} btl · <strong>{formatRupiah(group.totalHarga)}</strong>
                    </span>
                  </div>
                )}

                <div className="divide-y divide-[#132019]/6">
                  {group.rows.map((sale) => {
                    const summary =
                      sale.items.length === 1
                        ? `${sale.items[0].varian} (${sale.items[0].qty})`
                        : `${sale.items[0].varian} +${sale.items.length - 1} lainnya`;
                    const isSettling = settleTargetId === sale.txId;
                    const isEditing = editingSaleId === sale.txId;
                    const isDeleting = confirmDeleteId === sale.txId;

                    return (
                      <div
                        key={sale.txId}
                        className="px-4 py-3.5 transition-colors hover:bg-white/50 sm:px-5"
                      >
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                              <p className="text-sm font-semibold text-[#132019] truncate">
                                {sale.namaPelanggan}
                              </p>
                              <span className="text-xs text-[#5C7265]">{sale.tipePelanggan}</span>
                              {sale.poin > 0 && (
                                <span className="text-xs font-semibold text-[#6D28D9] tabular-nums">
                                  · +{sale.poin} poin
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[#3B5245] truncate">
                              {summary} · {sale.totalQty} btl
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#5C7265] tabular-nums">
                              {sale.txId} · {sale.jam} · {sale.metodeBayar}
                              {sale.catatan ? ` · ${sale.catatan}` : ''}
                              {sale.syncStatus === 'pending' && (
                                <span className="font-semibold text-[#B45309]"> · Menunggu Sync</span>
                              )}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
                            <div className="sm:text-right">
                              <p className="font-display text-sm font-bold text-[#132019] tabular-nums">
                                {formatRupiah(sale.totalHarga)}
                              </p>
                              <p
                                className={`text-xs font-semibold ${
                                  sale.statusBayar === 'Lunas' ? 'text-[#059669]' : 'text-[#B45309]'
                                }`}
                              >
                                {sale.statusBayar}
                              </p>
                            </div>

                            <div className="flex items-center gap-1.5">
                              {isSettling ? (
                                <>
                                  <select
                                    aria-label="Metode pelunasan"
                                    value={settleMethod}
                                    onChange={(e) => setSettleMethod(e.target.value as PaymentMethod)}
                                    className="glass-input h-9 rounded-lg px-2 text-xs"
                                  >
                                    {paymentOptions.map((m) => (
                                      <option key={m} value={m}>
                                        {m}
                                      </option>
                                    ))}
                                  </select>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onSettleSale(sale.txId, settleMethod);
                                      setSettleTargetId(null);
                                    }}
                                    className="h-9 rounded-lg bg-[#10B981] px-2.5 text-xs font-semibold text-white whitespace-nowrap"
                                  >
                                    Lunas
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setSettleTargetId(null)}
                                    className="h-9 rounded-lg border border-[#D5E1DA] bg-white/70 px-2 text-xs text-[#3B5245]"
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : isDeleting ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      onDeleteSale(sale.txId);
                                      setConfirmDeleteId(null);
                                    }}
                                    className="h-9 rounded-lg bg-[#DC2626] px-2.5 text-xs font-semibold text-white"
                                  >
                                    Hapus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="h-9 rounded-lg border border-[#D5E1DA] bg-white/70 px-2 text-xs text-[#3B5245]"
                                  >
                                    Batal
                                  </button>
                                </>
                              ) : (
                                <>
                                  {sale.statusBayar === 'Piutang' && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSettleTargetId(sale.txId);
                                        setSettleMethod(paymentOptions[0] ?? 'Tunai');
                                      }}
                                      className="inline-flex h-9 items-center gap-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5]/90 px-2.5 text-xs font-semibold text-[#059669] hover:bg-[#D1FAE5] whitespace-nowrap"
                                    >
                                      <CheckCircle2 className="h-3.5 w-3.5" />
                                      Lunasi
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    aria-label={`Ubah pembayaran ${sale.txId}`}
                                    onClick={() => startEditSale(sale)}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/85 bg-white/70 text-[#3B5245] hover:bg-white"
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onOpenReceipt(sale)}
                                    className="inline-flex h-9 items-center gap-1 rounded-lg border border-white/85 bg-white/70 px-2.5 text-xs font-medium text-[#132019] hover:bg-white whitespace-nowrap"
                                  >
                                    <Receipt className="h-3.5 w-3.5" />
                                    Nota
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteId(sale.txId)}
                                    aria-label={`Hapus transaksi ${sale.txId}`}
                                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#5C7265] hover:bg-[#FEF2F2] hover:text-[#DC2626]"
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </button>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Inline Payment Edit Row */}
                        {isEditing && (
                          <div className="mt-3 grid grid-cols-1 gap-2 border-t border-[#132019]/8 pt-3 sm:grid-cols-12 sm:items-center">
                            <select
                              aria-label="Ubah status bayar"
                              value={editSaleStatus}
                              onChange={(e) => {
                                const st = e.target.value as PaymentStatus;
                                setEditSaleStatus(st);
                                if (st === 'Piutang') setEditSaleMethod('Tempo');
                                else if (editSaleMethod === 'Tempo')
                                  setEditSaleMethod(paymentOptions[0] ?? 'Tunai');
                              }}
                              className="glass-input h-9 rounded-lg px-2 text-xs sm:col-span-2"
                            >
                              <option value="Lunas">Lunas</option>
                              <option value="Piutang">Piutang</option>
                            </select>
                            <select
                              aria-label="Ubah metode bayar"
                              value={editSaleStatus === 'Piutang' ? 'Tempo' : editSaleMethod}
                              disabled={editSaleStatus === 'Piutang'}
                              onChange={(e) => setEditSaleMethod(e.target.value as PaymentMethod)}
                              className="glass-input h-9 rounded-lg px-2 text-xs disabled:opacity-60 sm:col-span-3"
                            >
                              {editSaleStatus === 'Piutang' ? (
                                <option value="Tempo">Tempo</option>
                              ) : (
                                paymentOptions.map((m) => (
                                  <option key={m} value={m}>
                                    {m}
                                  </option>
                                ))
                              )}
                            </select>
                            <input
                              type="text"
                              placeholder="Ubah catatan..."
                              value={editSaleCatatan}
                              onChange={(e) => setEditSaleCatatan(e.target.value)}
                              className="glass-input h-9 rounded-lg px-2.5 text-xs sm:col-span-4"
                            />
                            <div className="flex justify-end gap-1.5 sm:col-span-3">
                              <button
                                type="button"
                                onClick={() => {
                                  onUpdateSale(sale.txId, {
                                    statusBayar: editSaleStatus,
                                    metodeBayar:
                                      editSaleStatus === 'Piutang' ? 'Tempo' : editSaleMethod,
                                    catatan: editSaleCatatan.trim(),
                                  });
                                  setEditingSaleId(null);
                                }}
                                className="h-9 rounded-lg bg-[#10B981] px-3 text-xs font-semibold text-white whitespace-nowrap"
                              >
                                Simpan
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingSaleId(null)}
                                className="h-9 rounded-lg border border-[#D5E1DA] bg-white/70 px-2.5 text-xs text-[#3B5245]"
                              >
                                Batal
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <PosMenuManagerModal
        open={showMenuManager}
        products={settings.produkList}
        initialSizeTab={selectedSize}
        onClose={() => setShowMenuManager(false)}
        onSaveProducts={onUpdateProducts}
        onNotify={onNotify}
      />
    </div>
  );
}
