import { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Plus,
  Pencil,
  Trash2,
  Upload,
  ImageOff,
  Check,
  Sparkles,
  Copy,
  EyeOff,
} from 'lucide-react';
import type { BottleSize, ProductRef } from '../types';
import { compressImageFile, formatRupiah, parsePositiveInt } from '../utils/format';
import {
  getProductImageForSize,
  getProductPrice,
  isProductSizeEnabled,
} from '../utils/product';

interface PosMenuManagerModalProps {
  open: boolean;
  products: ProductRef[];
  initialSizeTab?: BottleSize;
  onClose: () => void;
  onSaveProducts: (next: ProductRef[]) => void;
  onNotify: (tone: 'success' | 'info' | 'warning' | 'error', text: string) => void;
}

type ListFilter = 'semua' | BottleSize;

const ACCENT_OPTIONS = ['#10B981', '#F59E0B', '#EC4899', '#6366F1', '#EF4444', '#0EA5E9', '#8B5CF6'];
const BOTTLE_SIZES: BottleSize[] = ['100ml', '250ml'];

const DEFAULT_TIER_BY_SIZE: Record<BottleSize, { reguler: number; member: number; reseller: number }> = {
  '100ml': { reguler: 8000, member: 7000, reseller: 6000 },
  '250ml': { reguler: 14000, member: 12000, reseller: 10500 },
};

interface DraftProduct {
  id: string | null; // null => create new
  nama: string;
  accentHex: string;
  available: Record<BottleSize, boolean>;
  images: Record<BottleSize, string>;
  prices: Record<BottleSize, { reguler: number; member: number; reseller: number }>;
}

function emptyDraft(listFilter: ListFilter): DraftProduct {
  const enable100 = listFilter === 'semua' || listFilter === '100ml';
  const enable250 = listFilter === 'semua' || listFilter === '250ml';
  return {
    id: null,
    nama: '',
    accentHex: ACCENT_OPTIONS[0],
    available: {
      '100ml': enable100,
      '250ml': enable250,
    },
    images: {
      '100ml': '',
      '250ml': '',
    },
    prices: {
      '100ml': { ...DEFAULT_TIER_BY_SIZE['100ml'] },
      '250ml': { ...DEFAULT_TIER_BY_SIZE['250ml'] },
    },
  };
}

function draftFromProduct(p: ProductRef): DraftProduct {
  const enabled100 = isProductSizeEnabled(p, '100ml');
  const enabled250 = isProductSizeEnabled(p, '250ml');
  const img100 = getProductImageForSize(p, '100ml') ?? '';
  const img250 = getProductImageForSize(p, '250ml') ?? '';

  return {
    id: p.id,
    nama: p.nama,
    accentHex: p.accentHex ?? ACCENT_OPTIONS[0],
    available: {
      '100ml': enabled100,
      '250ml': enabled250,
    },
    images: {
      '100ml': enabled100 ? img100 : p.images?.['100ml'] ?? '',
      '250ml': enabled250 ? img250 : p.images?.['250ml'] ?? '',
    },
    prices: {
      '100ml': {
        reguler: getProductPrice(p, '100ml', 'Reguler'),
        member: getProductPrice(p, '100ml', 'Member'),
        reseller: getProductPrice(p, '100ml', 'Reseller'),
      },
      '250ml': {
        reguler: getProductPrice(p, '250ml', 'Reguler'),
        member: getProductPrice(p, '250ml', 'Member'),
        reseller: getProductPrice(p, '250ml', 'Reseller'),
      },
    },
  };
}

function ProductThumb({
  imageUrl,
  nama,
  accentHex,
  sizeClass = 'h-12 w-12 rounded-xl',
}: {
  imageUrl?: string;
  nama: string;
  accentHex?: string;
  sizeClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  return (
    <div className={`${sizeClass} shrink-0 overflow-hidden border border-white/90 bg-white/75 shadow-2xs`}>
      {imageUrl && !failed ? (
        <img
          src={imageUrl}
          alt={nama || 'Foto menu'}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <div
          className="flex h-full w-full items-center justify-center font-display text-xs font-bold text-white"
          style={{ backgroundColor: accentHex ?? '#10B981' }}
        >
          {(nama.replace('Jus ', '').slice(0, 2) || 'JK').toUpperCase()}
        </div>
      )}
    </div>
  );
}

export function PosMenuManagerModal({
  open,
  products,
  initialSizeTab = '250ml',
  onClose,
  onSaveProducts,
  onNotify,
}: PosMenuManagerModalProps) {
  const [listFilter, setListFilter] = useState<ListFilter>(initialSizeTab);
  const [draft, setDraft] = useState<DraftProduct | null>(null);
  const [editorSize, setEditorSize] = useState<BottleSize>(initialSizeTab);
  const [uploading, setUploading] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [error, setError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setListFilter(initialSizeTab);
      setEditorSize(initialSizeTab);
      setDraft(null);
      setConfirmDeleteId(null);
      setError('');
    }
  }, [open, initialSizeTab]);

  const counts = useMemo(
    () => ({
      semua: products.length,
      '100ml': products.filter((p) => isProductSizeEnabled(p, '100ml')).length,
      '250ml': products.filter((p) => isProductSizeEnabled(p, '250ml')).length,
    }),
    [products]
  );

  const filteredProducts = useMemo(() => {
    if (listFilter === 'semua') return products;
    return products.filter((p) => isProductSizeEnabled(p, listFilter));
  }, [products, listFilter]);

  if (!open) return null;

  const otherSize: BottleSize = editorSize === '100ml' ? '250ml' : '100ml';

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !draft) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Pilih file gambar PNG, JPG, atau WebP.');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, 720);
      setDraft((prev) =>
        prev ? { ...prev, images: { ...prev.images, [editorSize]: dataUrl } } : prev
      );
      onNotify('success', `Foto ${editorSize} siap disimpan.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memproses foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleToggleSizeAvailable = (sz: BottleSize) => {
    setDraft((prev) => {
      if (!prev) return prev;
      const nextOn = !prev.available[sz];
      const nextPrices = { ...prev.prices };
      if (nextOn && nextPrices[sz].reguler <= 0) {
        nextPrices[sz] = { ...DEFAULT_TIER_BY_SIZE[sz] };
      }
      return {
        ...prev,
        available: { ...prev.available, [sz]: nextOn },
        prices: nextPrices,
      };
    });
    setError('');
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const cleanName = draft.nama.trim();
    if (!cleanName) {
      setError('Isi nama menu terlebih dahulu.');
      return;
    }

    const active100 = draft.available['100ml'] && draft.prices['100ml'].reguler > 0;
    const active250 = draft.available['250ml'] && draft.prices['250ml'].reguler > 0;

    if (!active100 && !active250) {
      setError('Aktifkan minimal satu ukuran (100ml atau 250ml) dengan harga Reguler lebih dari Rp 0.');
      return;
    }

    setError('');

    const img100 = active100 ? draft.images['100ml'].trim() : '';
    const img250 = active250 ? draft.images['250ml'].trim() : '';
    const fallbackImg = img250 || img100 || undefined;

    const p100 = active100
      ? { ...draft.prices['100ml'] }
      : { reguler: 0, member: 0, reseller: 0 };
    const p250 = active250
      ? { ...draft.prices['250ml'] }
      : { reguler: 0, member: 0, reseller: 0 };

    const item: ProductRef = {
      id: draft.id ?? `prd-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      nama: cleanName,
      imageUrl: fallbackImg,
      images: {
        '100ml': img100 || undefined,
        '250ml': img250 || undefined,
      },
      availableSizes: {
        '100ml': active100,
        '250ml': active250,
      },
      accentHex: draft.accentHex,
      prices: {
        '100ml': p100,
        '250ml': p250,
      },
      hargaReguler: active250 ? p250.reguler : p100.reguler,
      hargaMember: active250 ? p250.member : p100.member,
      hargaReseller: active250 ? p250.reseller : p100.reseller,
    };

    const nextList = draft.id
      ? products.map((p) => (p.id === draft.id ? item : p))
      : [...products, item];

    onSaveProducts(nextList);
    onNotify(
      'success',
      draft.id ? `Menu "${cleanName}" diperbarui.` : `Menu "${cleanName}" ditambahkan.`
    );
    setDraft(null);
  };

  const handleDelete = (id: string) => {
    const target = products.find((p) => p.id === id);
    if (!target) return;
    if (products.length <= 1) {
      onNotify('warning', 'Minimal harus ada 1 menu di POS.');
      setConfirmDeleteId(null);
      return;
    }
    onSaveProducts(products.filter((p) => p.id !== id));
    setConfirmDeleteId(null);
    onNotify('info', `Menu "${target.nama}" dihapus.`);
  };

  const updatePrice = (
    size: BottleSize,
    tier: 'reguler' | 'member' | 'reseller',
    val: string
  ) => {
    const num = parsePositiveInt(val, 0);
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            prices: {
              ...prev.prices,
              [size]: {
                ...prev.prices[size],
                [tier]: num,
              },
            },
          }
        : prev
    );
    setError('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="pos-menu-manager-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#141824]/38 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="glass-panel-strong flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-[28px] sm:rounded-[28px]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/65 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#6E60FF] to-[#4F46E5] text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2
                id="pos-menu-manager-title"
                className="font-display text-base font-bold text-[#141824]"
              >
                {draft
                  ? draft.id
                    ? 'Edit Menu & Foto'
                    : 'Tambah Menu Baru'
                  : 'Kelola Menu & Foto'}
              </h2>
              <p className="text-[11px] text-[#545D78]">
                {draft
                  ? 'Atur foto & harga terpisah untuk ukuran 100ml dan 250ml.'
                  : `${counts['100ml']} menu 100ml · ${counts['250ml']} menu 250ml`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              if (draft) {
                setDraft(null);
                setError('');
              } else {
                onClose();
              }
            }}
            aria-label={draft ? 'Kembali ke daftar menu' : 'Tutup'}
            className="soft-tap flex h-9 w-9 items-center justify-center rounded-full border border-white/85 bg-white/60 text-[#424B65] hover:bg-white/90 hover:text-[#141824]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {draft ? (
            <form onSubmit={handleSaveDraft} className="space-y-4">
              {/* Name & Fallback Color */}
              <div className="flex flex-col gap-3 rounded-2xl border border-white/80 bg-white/48 p-3.5 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label
                    htmlFor="menu-draft-nama"
                    className="mb-1 block text-xs font-semibold text-[#363E57]"
                  >
                    Nama Menu
                  </label>
                  <input
                    id="menu-draft-nama"
                    type="text"
                    placeholder="Contoh: Jus Sirsak"
                    value={draft.nama}
                    onChange={(e) =>
                      setDraft((prev) => (prev ? { ...prev, nama: e.target.value } : prev))
                    }
                    className="glass-input h-10 w-full rounded-xl px-3.5 text-sm font-medium text-[#141824]"
                  />
                </div>
                <div className="shrink-0">
                  <span className="mb-1.5 block text-[11px] font-medium text-[#545D78]">
                    Warna cadangan
                  </span>
                  <div className="flex items-center gap-1.5">
                    {ACCENT_OPTIONS.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        aria-label={`Pilih warna ${hex}`}
                        onClick={() =>
                          setDraft((prev) => (prev ? { ...prev, accentHex: hex } : prev))
                        }
                        className={`soft-tap h-6 w-6 rounded-full border-2 border-white shadow-xs ${
                          draft.accentHex === hex ? 'scale-110 ring-2 ring-[#5B50F6]' : ''
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {/* Size Selector Tabs: 100ml vs 250ml */}
              <div>
                <div className="grid grid-cols-2 gap-1.5 rounded-full border border-white/85 bg-white/50 p-1">
                  {BOTTLE_SIZES.map((sz) => {
                    const active = editorSize === sz;
                    const enabled = draft.available[sz] && draft.prices[sz].reguler > 0;
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setEditorSize(sz)}
                        className={`soft-tap flex min-h-[40px] items-center justify-center gap-2 rounded-full px-3 text-xs font-bold whitespace-nowrap ${
                          active
                            ? 'glass-pill-active'
                            : 'text-[#424B65] hover:bg-white/60 hover:text-[#141824]'
                        }`}
                      >
                        <span>Ukuran {sz}</span>
                        <span
                          className={`h-2 w-2 rounded-full ${
                            enabled
                              ? active
                                ? 'bg-[#A7F3D0]'
                                : 'bg-[#10B981]'
                              : active
                              ? 'bg-white/40'
                              : 'bg-[#CBD5E1]'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Active Size Card */}
              <div className="space-y-4 rounded-2xl border border-white/85 bg-white/55 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-display text-sm font-bold text-[#141824]">
                      Pengaturan {editorSize}
                    </p>
                    <p className="text-[11px] text-[#545D78]">
                      {draft.available[editorSize]
                        ? `Aktif di POS tab ${editorSize} jika harga Reguler > Rp 0.`
                        : `Tidak dijual di ukuran ${editorSize} (otomatis disembunyikan di POS).`}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={draft.available[editorSize]}
                    onClick={() => handleToggleSizeAvailable(editorSize)}
                    className={`soft-tap inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3 text-xs font-semibold whitespace-nowrap ${
                      draft.available[editorSize]
                        ? 'border-[#10B981]/50 bg-[#ECFDF5] text-[#047857]'
                        : 'border-[#CBD5E1] bg-white/80 text-[#64748B]'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        draft.available[editorSize] ? 'bg-[#10B981]' : 'bg-[#94A3B8]'
                      }`}
                    />
                    {draft.available[editorSize] ? 'Dijual' : 'Tidak Dijual'}
                  </button>
                </div>

                {draft.available[editorSize] ? (
                  <>
                    {/* Photo Editor specifically for this size */}
                    <div className="flex flex-col gap-3.5 rounded-xl border border-white/85 bg-white/60 p-3 sm:flex-row sm:items-center">
                      <ProductThumb
                        imageUrl={draft.images[editorSize] || undefined}
                        nama={draft.nama}
                        accentHex={draft.accentHex}
                        sizeClass="mx-auto h-20 w-20 rounded-2xl sm:mx-0"
                      />

                      <div className="flex-1 space-y-2">
                        <p className="text-xs font-semibold text-[#363E57]">
                          Foto Menu ({editorSize})
                        </p>
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/png,image/jpeg,image/webp"
                          onChange={handleUploadPhoto}
                          className="hidden"
                        />
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={uploading}
                            onClick={() => fileInputRef.current?.click()}
                            className="soft-tap inline-flex h-9 items-center gap-1.5 rounded-full border border-white/90 bg-white/90 px-3.5 text-xs font-semibold text-[#141824] shadow-2xs hover:bg-white disabled:opacity-60"
                          >
                            <Upload className="h-3.5 w-3.5 text-[#5B50F6]" />
                            <span>{uploading ? 'Memproses...' : 'Upload Foto'}</span>
                          </button>

                          {draft.images[otherSize] && draft.images[otherSize] !== draft.images[editorSize] && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        images: {
                                          ...prev.images,
                                          [editorSize]: prev.images[otherSize],
                                        },
                                      }
                                    : prev
                                )
                              }
                              className="soft-tap inline-flex h-9 items-center gap-1.5 rounded-full border border-white/85 bg-white/65 px-3 text-xs font-medium text-[#424B65] hover:bg-white"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              <span>Samakan {otherSize}</span>
                            </button>
                          )}

                          {draft.images[editorSize] && (
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) =>
                                  prev
                                    ? { ...prev, images: { ...prev.images, [editorSize]: '' } }
                                    : prev
                                )
                              }
                              className="soft-tap inline-flex h-9 items-center gap-1.5 rounded-full border border-white/85 bg-white/60 px-3 text-xs font-medium text-[#545D78] hover:text-[#DC2626]"
                            >
                              <ImageOff className="h-3.5 w-3.5" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Price Tiers for this size */}
                    <div className="space-y-2.5">
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        {(['reguler', 'member', 'reseller'] as const).map((tier) => (
                          <div key={tier}>
                            <label className="mb-1 block text-xs font-medium capitalize text-[#424B65]">
                              Harga {tier}
                            </label>
                            <div className="relative">
                              <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[11px] text-[#6B738C]">
                                Rp
                              </span>
                              <input
                                type="number"
                                min={0}
                                step={500}
                                inputMode="numeric"
                                value={draft.prices[editorSize][tier]}
                                onChange={(e) => updatePrice(editorSize, tier, e.target.value)}
                                className="glass-input h-10 w-full rounded-xl pl-8 pr-3 text-right text-xs font-bold text-[#141824] tabular-nums"
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                      {draft.prices[editorSize].reguler <= 0 && (
                        <p className="flex items-center gap-1.5 text-[11px] font-medium text-[#B45309]">
                          <EyeOff className="h-3.5 w-3.5 shrink-0" />
                          Harga Reguler Rp 0 akan menyembunyikan menu ini dari POS {editorSize}.
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-white/40 px-4 py-7 text-center">
                    <EyeOff className="mb-2 h-5 w-5 text-[#94A3B8]" />
                    <p className="text-xs font-semibold text-[#475569]">
                      Menu ini tidak muncul di tab POS {editorSize}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#64748B]">
                      Klik tombol &ldquo;Tidak Dijual&rdquo; di kanan atas jika ingin mengaktifkannya.
                    </p>
                  </div>
                )}
              </div>

              {error && <p className="text-xs font-medium text-[#DC2626]">{error}</p>}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setDraft(null);
                    setError('');
                  }}
                  className="glass-input soft-tap h-10 rounded-full px-4 text-xs font-semibold text-[#424B65]"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="glass-pill-active soft-tap inline-flex h-10 items-center gap-1.5 rounded-full px-5 text-xs font-semibold"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Simpan Menu</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="space-y-3.5">
              {/* Filter Tabs + Add Button */}
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="inline-grid grid-cols-3 gap-1 rounded-full border border-white/85 bg-white/50 p-1">
                  {([
                    { id: 'semua', label: `Semua (${counts.semua})` },
                    { id: '100ml', label: `100ml (${counts['100ml']})` },
                    { id: '250ml', label: `250ml (${counts['250ml']})` },
                  ] as const).map((tab) => {
                    const active = listFilter === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setListFilter(tab.id)}
                        className={`soft-tap min-h-[34px] rounded-full px-3 text-xs font-semibold whitespace-nowrap ${
                          active
                            ? 'glass-pill-active'
                            : 'text-[#424B65] hover:text-[#141824]'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const targetSize: BottleSize = listFilter === 'semua' ? initialSizeTab : listFilter;
                    setEditorSize(targetSize);
                    setDraft(emptyDraft(listFilter));
                    setConfirmDeleteId(null);
                    setError('');
                  }}
                  className="glass-pill-active soft-tap inline-flex h-10 items-center justify-center gap-1.5 rounded-full px-4 text-xs font-semibold whitespace-nowrap"
                >
                  <Plus className="h-4 w-4" />
                  <span>
                    Tambah Menu{listFilter !== 'semua' ? ` ${listFilter}` : ''}
                  </span>
                </button>
              </div>

              {/* Menu List */}
              {filteredProducts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#CBD5E1] bg-white/40 px-4 py-10 text-center">
                  <p className="text-sm font-semibold text-[#141824]">
                    Belum ada menu untuk ukuran {listFilter}.
                  </p>
                  <p className="mt-1 text-xs text-[#545D78]">
                    Klik &ldquo;Tambah Menu&rdquo; untuk membuat menu baru atau edit menu dari tab Semua.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-white/55 rounded-2xl border border-white/80 bg-white/42">
                  {filteredProducts.map((p) => {
                    const isDeleting = confirmDeleteId === p.id;
                    const has100 = isProductSizeEnabled(p, '100ml');
                    const has250 = isProductSizeEnabled(p, '250ml');
                    const p100 = getProductPrice(p, '100ml', 'Reguler');
                    const p250 = getProductPrice(p, '250ml', 'Reguler');
                    const thumbUrl =
                      listFilter !== 'semua'
                        ? getProductImageForSize(p, listFilter)
                        : has250
                        ? getProductImageForSize(p, '250ml')
                        : getProductImageForSize(p, '100ml');

                    return (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 px-3.5 py-3 transition-colors hover:bg-white/40"
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <ProductThumb
                            imageUrl={thumbUrl}
                            nama={p.nama}
                            accentHex={p.accentHex}
                          />
                          <div className="min-w-0">
                            <p className="truncate font-display text-sm font-bold text-[#141824]">
                              {p.nama}
                            </p>
                            <p className="text-[11px] text-[#545D78] tabular-nums">
                              {listFilter === '100ml'
                                ? `100ml ${formatRupiah(p100)}`
                                : listFilter === '250ml'
                                ? `250ml ${formatRupiah(p250)}`
                                : [
                                    has100 ? `100ml ${formatRupiah(p100)}` : null,
                                    has250 ? `250ml ${formatRupiah(p250)}` : null,
                                  ]
                                    .filter(Boolean)
                                    .join(' · ') || 'Belum ada ukuran aktif'}
                            </p>
                          </div>
                        </div>

                        {isDeleting ? (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDelete(p.id)}
                              className="soft-tap h-8 rounded-full bg-[#DC2626] px-3 text-[11px] font-semibold text-white"
                            >
                              Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="glass-input soft-tap h-8 rounded-full px-2.5 text-[11px] text-[#424B65]"
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <div className="flex shrink-0 items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                const nextEditorSize: BottleSize =
                                  listFilter !== 'semua'
                                    ? listFilter
                                    : has250
                                    ? '250ml'
                                    : '100ml';
                                setEditorSize(nextEditorSize);
                                setDraft(draftFromProduct(p));
                                setConfirmDeleteId(null);
                                setError('');
                              }}
                              aria-label={`Edit ${p.nama}`}
                              className="glass-input soft-tap inline-flex h-9 items-center gap-1 rounded-full px-3 text-xs font-semibold text-[#141824] hover:bg-white/90"
                            >
                              <Pencil className="h-3.5 w-3.5 text-[#5B50F6]" />
                              <span className="hidden sm:inline">Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(p.id)}
                              aria-label={`Hapus ${p.nama}`}
                              className="soft-tap flex h-9 w-9 items-center justify-center rounded-full text-[#545D78] hover:bg-[#FEF2F2]/90 hover:text-[#DC2626]"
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
