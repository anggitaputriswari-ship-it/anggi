import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Upload,
  Download,
  RotateCcw,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Bold,
  Eye,
  EyeOff,
  Wand2,
  ImageOff,
} from 'lucide-react';
import type {
  CardFieldKey,
  CardFieldLayout,
  CardKind,
  CardTemplateSettings,
  CustomerPointSummary,
} from '../types';
import { DEFAULT_MEMBER_FIELDS, DEFAULT_RESELLER_FIELDS } from '../data/seed';
import {
  CARD_FIELD_LABELS,
  CARD_HEIGHT,
  CARD_WIDTH,
  drawCardToCanvas,
  hitTestCardField,
  type FieldBounds,
} from '../utils/cardCanvas';
import { compressImageFile, todayIso, triggerDownload } from '../utils/format';
import { JUSKU_LOGO_URL } from './Layout';

interface CardGeneratorViewProps {
  brandName: string;
  cards: Record<CardKind, CardTemplateSettings>;
  customerPoints: CustomerPointSummary[];
  prefill: { kind: CardKind; nama: string } | null;
  onClearPrefill: () => void;
  onUpdateCardSettings: (kind: CardKind, next: CardTemplateSettings) => void;
  onNotify: (tone: 'success' | 'info' | 'warning' | 'error', text: string) => void;
}

const FIELD_KEYS: CardFieldKey[] = ['nama', 'nomorId', 'noHp', 'tanggalGabung'];

const COLOR_SWATCHES = [
  { hex: '#FFFFFF', label: 'Putih', cls: 'bg-[#FFFFFF] border-[#CBD5CB]' },
  { hex: '#132019', label: 'Gelap', cls: 'bg-[#132019] border-[#132019]' },
  { hex: '#BBF7D0', label: 'Hijau Muda', cls: 'bg-[#BBF7D0] border-[#86EFAC]' },
  { hex: '#FDE68A', label: 'Kuning Mangga', cls: 'bg-[#FDE68A] border-[#FCD34D]' },
  { hex: '#15803D', label: 'Hijau JUSKU', cls: 'bg-[#15803D] border-[#15803D]' },
  { hex: '#B45309', label: 'Amber', cls: 'bg-[#B45309] border-[#B45309]' },
];

export function CardGeneratorView({
  brandName,
  cards,
  customerPoints,
  prefill,
  onClearPrefill,
  onUpdateCardSettings,
  onNotify,
}: CardGeneratorViewProps) {
  const [kind, setKind] = useState<CardKind>('member');
  const [nama, setNama] = useState('Rina Kusuma');
  const [nomorId, setNomorId] = useState('JSK-M-001');
  const [noHp, setNoHp] = useState('0812-3456-7890');
  const [tanggalGabung, setTanggalGabung] = useState(todayIso());
  const [activeField, setActiveField] = useState<CardFieldKey>('nama');
  const [templateImg, setTemplateImg] = useState<HTMLImageElement | null>(null);
  const [logoImg, setLogoImg] = useState<HTMLImageElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const boundsRef = useRef<FieldBounds[]>([]);
  const dragRef = useRef<{
    key: CardFieldKey;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const currentConfig = cards[kind];
  const currentFieldCfg = currentConfig.fields[activeField];

  // Apply prefill when jumped from Finance -> Rekap Poin
  useEffect(() => {
    if (!prefill) return;
    setKind(prefill.kind);
    setNama(prefill.nama);
    const prefix = prefill.kind === 'reseller' ? 'JSK-R' : 'JSK-M';
    const seq = String(Math.floor(100 + Math.random() * 900));
    setNomorId(`${prefix}-${seq}`);
    onClearPrefill();
  }, [prefill, onClearPrefill]);

  // Preload official JUSKU logo for default card artwork
  useEffect(() => {
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setLogoImg(img);
    };
    img.src = JUSKU_LOGO_URL;
    return () => {
      cancelled = true;
    };
  }, []);

  // Load template image whenever templateDataUrl changes
  useEffect(() => {
    const src = currentConfig.templateDataUrl;
    if (!src) {
      setTemplateImg(null);
      return;
    }
    let cancelled = false;
    const img = new Image();
    img.onload = () => {
      if (!cancelled) setTemplateImg(img);
    };
    img.onerror = () => {
      if (!cancelled) {
        setTemplateImg(null);
        onNotify('error', 'Template kartu gagal dimuat. Menampilkan desain bawaan.');
      }
    };
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [currentConfig.templateDataUrl, onNotify]);

  const cardValues = useMemo(
    () => ({ nama, nomorId, noHp, tanggalGabung }),
    [nama, nomorId, noHp, tanggalGabung]
  );

  // Redraw preview canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let alive = true;
    const render = () => {
      if (!alive) return;
      boundsRef.current = drawCardToCanvas(canvas, {
        kind,
        brandName,
        templateImage: templateImg,
        logoImage: logoImg,
        values: cardValues,
        fields: currentConfig.fields,
        activeField,
        showGuides: true,
      });
    };
    render();
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(render).catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [kind, brandName, templateImg, logoImg, cardValues, currentConfig.fields, activeField]);

  const updateField = (key: CardFieldKey, patch: Partial<CardFieldLayout>) => {
    onUpdateCardSettings(kind, {
      ...currentConfig,
      fields: {
        ...currentConfig.fields,
        [key]: { ...currentConfig.fields[key], ...patch },
      },
    });
  };

  const handleKindSwitch = (next: CardKind) => {
    setKind(next);
    if (next === 'reseller' && nomorId.startsWith('JSK-M-')) {
      setNomorId(nomorId.replace('JSK-M-', 'JSK-R-'));
    } else if (next === 'member' && nomorId.startsWith('JSK-R-')) {
      setNomorId(nomorId.replace('JSK-R-', 'JSK-M-'));
    }
  };

  const handleSelectCustomer = (key: string) => {
    const found = customerPoints.find((c) => c.key === key);
    if (!found) return;
    setNama(found.nama);
    const nextKind: CardKind = found.tipe === 'Reseller' ? 'reseller' : 'member';
    setKind(nextKind);
    const idx = customerPoints.indexOf(found) + 1;
    setNomorId(`${nextKind === 'reseller' ? 'JSK-R' : 'JSK-M'}-${String(idx).padStart(3, '0')}`);
  };

  const handleGenerateId = () => {
    const prefix = kind === 'reseller' ? 'JSK-R' : 'JSK-M';
    const num = String(Math.floor(100 + Math.random() * 900));
    setNomorId(`${prefix}-${num}`);
  };

  const handleUploadTemplate = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Pilih file gambar PNG atau JPG.');
      return;
    }
    setUploading(true);
    try {
      const dataUrl = await compressImageFile(file, 1400);
      onUpdateCardSettings(kind, {
        ...currentConfig,
        templateDataUrl: dataUrl,
      });
      onNotify(
        'success',
        `Template ${kind === 'member' ? 'Kartu Member' : 'Kartu Reseller'} tersimpan.`
      );
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat template.');
    } finally {
      setUploading(false);
    }
  };

  const handleResetTemplate = () => {
    onUpdateCardSettings(kind, { ...currentConfig, templateDataUrl: null });
    onNotify('info', 'Kembali ke desain kartu bawaan JUSKU.');
  };

  const handleResetPositions = () => {
    onUpdateCardSettings(kind, {
      ...currentConfig,
      fields: structuredClone(kind === 'member' ? DEFAULT_MEMBER_FIELDS : DEFAULT_RESELLER_FIELDS),
    });
    onNotify('info', 'Posisi dan gaya teks dikembalikan ke standar.');
  };

  const getCanvasCoords = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * CARD_WIDTH,
      y: ((e.clientY - rect.top) / rect.height) * CARD_HEIGHT,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const pt = getCanvasCoords(e);
    const hit = hitTestCardField(boundsRef.current, pt.x, pt.y);
    if (!hit) return;
    setActiveField(hit);
    const cfg = currentConfig.fields[hit];
    const anchorX = (cfg.x / 100) * CARD_WIDTH;
    const anchorY = (cfg.y / 100) * CARD_HEIGHT;
    dragRef.current = { key: hit, offsetX: pt.x - anchorX, offsetY: pt.y - anchorY };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!dragRef.current) return;
    const pt = getCanvasCoords(e);
    const nextX = Math.max(2, Math.min(98, Math.round(((pt.x - dragRef.current.offsetX) / CARD_WIDTH) * 100)));
    const nextY = Math.max(4, Math.min(96, Math.round(((pt.y - dragRef.current.offsetY) / CARD_HEIGHT) * 100)));
    updateField(dragRef.current.key, { x: nextX, y: nextY });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleDownloadPng = async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready.catch(() => undefined);
    }
    const offscreen = document.createElement('canvas');
    drawCardToCanvas(offscreen, {
      kind,
      brandName,
      templateImage: templateImg,
      logoImage: logoImg,
      values: cardValues,
      fields: currentConfig.fields,
      activeField: null,
      showGuides: false,
    });
    const safeName = (nama.trim() || 'pelanggan').toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const filename = `Kartu_${kind === 'member' ? 'Member' : 'Reseller'}_${safeName}.png`;
    triggerDownload(offscreen.toDataURL('image/png'), filename);
    onNotify('success', `Kartu PNG resolusi tinggi (${CARD_WIDTH}×${CARD_HEIGHT}px) berhasil diunduh.`);
  };

  return (
    <div className="space-y-5">
      {/* Top Mode Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-grid grid-cols-2 gap-1 rounded-xl border border-white/80 bg-white/55 p-1 backdrop-blur-md">
          <button
            type="button"
            onClick={() => handleKindSwitch('member')}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
              kind === 'member' ? 'bg-white text-[#15803D] shadow-xs' : 'text-[#3B5245]'
            }`}
          >
            Kartu Member
          </button>
          <button
            type="button"
            onClick={() => handleKindSwitch('reseller')}
            className={`min-h-[40px] rounded-lg px-4 text-sm font-semibold transition-colors whitespace-nowrap ${
              kind === 'reseller' ? 'bg-white text-[#B45309] shadow-xs' : 'text-[#3B5245]'
            }`}
          >
            Kartu Reseller
          </button>
        </div>

        <p className="text-xs text-[#4B6356]">
          Geser teks langsung di atas kartu atau atur lewat slider X / Y.
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
        {/* Live Preview Canvas + Template Upload */}
        <section className="glass-panel space-y-4 rounded-2xl p-4 sm:p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-semibold text-[#132019]">
              Live Preview ({CARD_WIDTH}×{CARD_HEIGHT} px)
            </h2>
            <span className="text-xs text-[#687B70]">
              {currentConfig.templateDataUrl ? 'Template custom aktif' : 'Desain bawaan JUSKU'}
            </span>
          </div>

          <div className="overflow-hidden rounded-2xl bg-[#EEF2EE]">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              aria-label="Preview kartu yang dapat digeser teksnya"
              className="block h-auto w-full touch-none cursor-grab active:cursor-grabbing"
            />
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleUploadTemplate}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="glass-input flex h-11 flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium text-[#132019] hover:bg-white/90 whitespace-nowrap disabled:opacity-60"
            >
              <Upload className="h-4 w-4" />
              <span>
                {uploading
                  ? 'Memproses gambar...'
                  : `Upload Template ${kind === 'member' ? 'Member' : 'Reseller'} (PNG/JPG)`}
              </span>
            </button>
            {currentConfig.templateDataUrl && (
              <button
                type="button"
                onClick={handleResetTemplate}
                className="glass-input flex h-11 items-center justify-center gap-1.5 rounded-xl px-3.5 text-sm font-medium text-[#3B5245] hover:bg-white/90 whitespace-nowrap"
              >
                <ImageOff className="h-4 w-4" />
                <span>Desain Bawaan</span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handleDownloadPng}
            className="glass-pill-active flex h-12 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Download Kartu (PNG Resolusi Tinggi)</span>
          </button>
        </section>

        {/* Data & Layout Controls */}
        <section className="glass-panel space-y-5 rounded-2xl p-4 sm:p-5 lg:col-span-5">
          {/* Customer data */}
          <div className="space-y-3">
            <h2 className="font-display text-base font-semibold text-[#132019]">Data Kartu</h2>

            {customerPoints.length > 0 && (
              <div>
                <label htmlFor="card-pick" className="mb-1 block text-xs font-medium text-[#4B5E53]">
                  Ambil dari Member / Reseller terdaftar
                </label>
                <select
                  id="card-pick"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) handleSelectCustomer(e.target.value);
                  }}
                  className="h-10 w-full rounded-xl border border-[#DCE4DC] bg-[#F8FAF8] px-3 text-sm"
                >
                  <option value="">-- Pilih pelanggan --</option>
                  {customerPoints.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.nama} ({c.tipe} · {c.totalPoin} poin)
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label htmlFor="card-nama" className="mb-1 block text-xs font-medium text-[#4B5E53]">
                Nama Lengkap
              </label>
              <input
                id="card-nama"
                type="text"
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#DCE4DC] px-3 text-sm focus:border-[#15803D] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="card-id" className="mb-1 block text-xs font-medium text-[#4B5E53]">
                  ID / Nomor Kartu
                </label>
                <div className="flex gap-1.5">
                  <input
                    id="card-id"
                    type="text"
                    value={nomorId}
                    onChange={(e) => setNomorId(e.target.value)}
                    className="h-10 min-w-0 flex-1 rounded-xl border border-[#DCE4DC] px-3 font-mono text-xs focus:border-[#15803D] focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateId}
                    aria-label="Buat nomor ID otomatis"
                    title="Buat ID acak"
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#DCE4DC] text-[#4B5E53] hover:bg-[#F3F6F3]"
                  >
                    <Wand2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
              <div>
                <label htmlFor="card-hp" className="mb-1 block text-xs font-medium text-[#4B5E53]">
                  No. HP
                </label>
                <input
                  id="card-hp"
                  type="tel"
                  value={noHp}
                  onChange={(e) => setNoHp(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DCE4DC] px-3 text-sm focus:border-[#15803D] focus:outline-none tabular-nums"
                />
              </div>
            </div>

            <div>
              <label htmlFor="card-tgl" className="mb-1 block text-xs font-medium text-[#4B5E53]">
                Tanggal Bergabung
              </label>
              <input
                id="card-tgl"
                type="date"
                value={tanggalGabung}
                onChange={(e) => setTanggalGabung(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#DCE4DC] px-3 text-sm focus:border-[#15803D] focus:outline-none tabular-nums"
              />
            </div>
          </div>

          {/* Text layout editor */}
          <div className="space-y-3 border-t border-[#EEF2EE] pt-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-[#132019]">
                Posisi &amp; Gaya Teks
              </h3>
              <button
                type="button"
                onClick={handleResetPositions}
                className="inline-flex h-8 items-center gap-1 text-xs font-medium text-[#4B5E53] hover:text-[#132019] whitespace-nowrap"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset Posisi
              </button>
            </div>

            <div className="grid grid-cols-4 gap-1 rounded-xl border border-white/70 bg-white/50 p-1">
              {FIELD_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setActiveField(k)}
                  className={`min-h-[36px] rounded-lg px-1.5 text-[11px] font-semibold whitespace-nowrap truncate ${
                    activeField === k ? 'bg-white text-[#15803D] shadow-xs' : 'text-[#3B5245]'
                  }`}
                >
                  {CARD_FIELD_LABELS[k]}
                </button>
              ))}
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <div className="mb-1 flex justify-between text-[#4B5E53] tabular-nums">
                  <span>Posisi Horizontal (X)</span>
                  <span className="font-semibold text-[#132019]">{currentFieldCfg.x}%</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={98}
                  value={currentFieldCfg.x}
                  onChange={(e) => updateField(activeField, { x: Number(e.target.value) })}
                  className="w-full accent-[#15803D]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[#4B5E53] tabular-nums">
                  <span>Posisi Vertikal (Y)</span>
                  <span className="font-semibold text-[#132019]">{currentFieldCfg.y}%</span>
                </div>
                <input
                  type="range"
                  min={4}
                  max={96}
                  value={currentFieldCfg.y}
                  onChange={(e) => updateField(activeField, { y: Number(e.target.value) })}
                  className="w-full accent-[#15803D]"
                />
              </div>

              <div>
                <div className="mb-1 flex justify-between text-[#4B5E53] tabular-nums">
                  <span>Ukuran Font</span>
                  <span className="font-semibold text-[#132019]">{currentFieldCfg.fontSize} px</span>
                </div>
                <input
                  type="range"
                  min={16}
                  max={92}
                  value={currentFieldCfg.fontSize}
                  onChange={(e) => updateField(activeField, { fontSize: Number(e.target.value) })}
                  className="w-full accent-[#15803D]"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-1.5">
                  <label htmlFor="card-color" className="sr-only">
                    Pilih warna teks
                  </label>
                  <input
                    id="card-color"
                    type="color"
                    value={currentFieldCfg.color}
                    onChange={(e) => updateField(activeField, { color: e.target.value })}
                    className="h-9 w-9 cursor-pointer rounded-lg border border-[#DCE4DC] bg-transparent p-0.5"
                  />
                  {COLOR_SWATCHES.map((sw) => (
                    <button
                      key={sw.hex}
                      type="button"
                      title={sw.label}
                      aria-label={`Warna ${sw.label}`}
                      onClick={() => updateField(activeField, { color: sw.hex })}
                      className={`h-7 w-7 rounded-md border ${sw.cls} ${
                        currentFieldCfg.color.toLowerCase() === sw.hex.toLowerCase()
                          ? 'ring-2 ring-[#15803D] ring-offset-1'
                          : ''
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <div className="inline-flex rounded-lg border border-[#DCE4DC] p-0.5">
                  {(['left', 'center', 'right'] as const).map((al) => {
                    const Icon = al === 'left' ? AlignLeft : al === 'center' ? AlignCenter : AlignRight;
                    return (
                      <button
                        key={al}
                        type="button"
                        aria-label={`Rata ${al}`}
                        onClick={() => updateField(activeField, { align: al })}
                        className={`flex h-8 w-9 items-center justify-center rounded-md ${
                          currentFieldCfg.align === al
                            ? 'bg-[#ECFDF3] text-[#15803D]'
                            : 'text-[#4B5E53]'
                        }`}
                      >
                        <Icon className="h-4 w-4" />
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => updateField(activeField, { bold: !currentFieldCfg.bold })}
                  className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-medium ${
                    currentFieldCfg.bold
                      ? 'border-[#15803D] bg-[#ECFDF3] text-[#15803D]'
                      : 'border-[#DCE4DC] text-[#4B5E53]'
                  }`}
                >
                  <Bold className="h-3.5 w-3.5" />
                  Tebal
                </button>
                <button
                  type="button"
                  onClick={() => updateField(activeField, { visible: !currentFieldCfg.visible })}
                  className={`inline-flex h-9 items-center gap-1 rounded-lg border px-3 text-xs font-medium ${
                    !currentFieldCfg.visible
                      ? 'border-[#FDE68A] bg-[#FFFBEB] text-[#92400E]'
                      : 'border-[#DCE4DC] text-[#4B5E53]'
                  }`}
                >
                  {currentFieldCfg.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  {currentFieldCfg.visible ? 'Tampil' : 'Sembunyi'}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
