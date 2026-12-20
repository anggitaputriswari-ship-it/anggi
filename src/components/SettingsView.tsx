import { useEffect, useRef, useState } from 'react';
import {
  RefreshCw,
  Check,
  Copy,
  Download,
  Upload,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  RotateCcw,
  Lock,
  Plus,
  X,
} from 'lucide-react';
import type { AppSettings, PendingSyncItem } from '../types';
import {
  copyToClipboard,
  formatDateTimeId,
  parsePositiveInt,
} from '../utils/format';
import {
  APPS_SCRIPT_TEMPLATE,
  isValidApiUrl,
  looksLikeAppsScriptExec,
} from '../utils/sync';

interface SettingsViewProps {
  settings: AppSettings;
  pendingQueue: PendingSyncItem[];
  localUnsyncedCount: number;
  isOnline: boolean;
  isSyncing: boolean;
  onSaveSettings: (patch: Partial<AppSettings>) => void;
  onTestAndPull: (urlOverride?: string) => void;
  onRetryQueue: () => void;
  onClearQueue: () => void;
  onQueueAllLocal: () => void;
  onExportExcel: () => void;
  onExportJson: () => void;
  onRestoreJson: (rawText: string) => void;
  onResetSeed: () => void;
  onLock: () => void;
  onNotify: (tone: 'success' | 'info' | 'warning' | 'error', text: string) => void;
}

export function SettingsView({
  settings,
  pendingQueue,
  localUnsyncedCount,
  isOnline,
  isSyncing,
  onSaveSettings,
  onTestAndPull,
  onRetryQueue,
  onClearQueue,
  onQueueAllLocal,
  onExportExcel,
  onExportJson,
  onRestoreJson,
  onResetSeed,
  onLock,
  onNotify,
}: SettingsViewProps) {
  const [apiUrl, setApiUrl] = useState(settings.apiUrl);
  const [brandName, setBrandName] = useState(settings.brandName);
  const [brandTagline, setBrandTagline] = useState(settings.brandTagline);
  const [brandAddress, setBrandAddress] = useState(settings.brandAddress);
  const [brandPhone, setBrandPhone] = useState(settings.brandPhone);
  const [receiptFooter, setReceiptFooter] = useState(settings.receiptFooter);
  const [posSubtitle, setPosSubtitle] = useState(settings.posSubtitle);
  const [paymentMethods, setPaymentMethods] = useState<string[]>(settings.paymentMethods);
  const [newMethod, setNewMethod] = useState('');
  const [poinPerQty, setPoinPerQty] = useState(settings.poinPerQty);

  // Security / Account
  const [authEnabled, setAuthEnabled] = useState(settings.auth.enabled);
  const [ownerName, setOwnerName] = useState(settings.auth.ownerName);
  const [username, setUsername] = useState(settings.auth.username);
  const [pin, setPin] = useState(settings.auth.pin);

  const [showScript, setShowScript] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);
  const [confirmClearQueue, setConfirmClearQueue] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setApiUrl(settings.apiUrl);
    setBrandName(settings.brandName);
    setBrandTagline(settings.brandTagline);
    setBrandAddress(settings.brandAddress);
    setBrandPhone(settings.brandPhone);
    setReceiptFooter(settings.receiptFooter);
    setPosSubtitle(settings.posSubtitle);
    setPaymentMethods(settings.paymentMethods);
    setPoinPerQty(settings.poinPerQty);
    setAuthEnabled(settings.auth.enabled);
    setOwnerName(settings.auth.ownerName);
    setUsername(settings.auth.username);
    setPin(settings.auth.pin);
  }, [settings]);

  const handleSaveApiUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = apiUrl.trim();
    if (trimmed && !isValidApiUrl(trimmed)) {
      onNotify('error', 'URL harus diawali https:// (contoh: https://script.google.com/macros/s/.../exec).');
      return;
    }
    onSaveSettings({ apiUrl: trimmed });
    if (trimmed && !looksLikeAppsScriptExec(trimmed)) {
      onNotify('warning', 'URL tersimpan, namun URL Web App Apps Script umumnya berakhiran /exec.');
    } else {
      onNotify('success', trimmed ? 'API_URL berhasil disimpan.' : 'API_URL dikosongkan (mode lokal).');
    }
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanMethods = paymentMethods.map((m) => m.trim()).filter(Boolean);
    onSaveSettings({
      brandName: brandName.trim() || 'JUSKU',
      brandTagline: brandTagline.trim(),
      brandAddress: brandAddress.trim(),
      brandPhone: brandPhone.trim(),
      receiptFooter: receiptFooter.trim(),
      posSubtitle: posSubtitle.trim(),
      paymentMethods: cleanMethods.length > 0 ? cleanMethods : ['Tunai'],
      poinPerQty: Math.max(0, poinPerQty),
    });
    onNotify('success', 'Pengaturan tampilan, metode bayar & kop nota tersimpan.');
  };

  const handleAddPaymentMethod = () => {
    const val = newMethod.trim();
    if (!val) return;
    if (paymentMethods.some((m) => m.toLowerCase() === val.toLowerCase())) {
      onNotify('warning', `Metode "${val}" sudah ada.`);
      return;
    }
    setPaymentMethods((prev) => [...prev, val]);
    setNewMethod('');
  };

  const handleRemovePaymentMethod = (target: string) => {
    if (paymentMethods.length <= 1) {
      onNotify('warning', 'Minimal harus ada 1 metode pembayaran aktif.');
      return;
    }
    setPaymentMethods((prev) => prev.filter((m) => m !== target));
  };

  const handleSaveAuth = (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !pin.trim()) {
      onNotify('error', 'Username dan kata sandi tidak boleh kosong.');
      return;
    }
    onSaveSettings({
      auth: {
        enabled: authEnabled,
        ownerName: ownerName.trim() || 'Owner',
        username: username.trim(),
        pin: pin.trim(),
      },
    });
    onNotify('success', 'Pengaturan akun & sapaan berhasil disimpan.');
  };

  const handleRestoreFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      onRestoreJson(String(reader.result || ''));
    };
    reader.onerror = () => onNotify('error', 'Gagal membaca file backup JSON.');
    reader.readAsText(file);
  };

  const handleCopyScript = async () => {
    const ok = await copyToClipboard(APPS_SCRIPT_TEMPLATE);
    if (ok) {
      setCopiedScript(true);
      onNotify('success', 'Kode Google Apps Script disalin ke clipboard.');
      setTimeout(() => setCopiedScript(false), 2000);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      {/* 1. Akun & Keamanan Login */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-[#132019]">
              Akun &amp; Layar Login Privat
            </h2>
            <p className="mt-0.5 text-xs text-[#4B6356]">
              Atur nama sapaan di halaman POS dan kata sandi masuk aplikasi.
            </p>
          </div>
          {settings.auth.enabled && (
            <button
              type="button"
              onClick={onLock}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCE4EC] px-3 text-xs font-semibold text-[#334155] hover:bg-[#F1F5F9]"
            >
              <Lock className="h-3.5 w-3.5" />
              Kunci Sekarang
            </button>
          )}
        </div>

        <form onSubmit={handleSaveAuth} className="mt-4 space-y-3.5">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-white/75 bg-white/50 px-3.5 py-3 text-xs font-medium text-[#132019]">
            <span>Aktifkan halaman login saat aplikasi dibuka</span>
            <input
              type="checkbox"
              checked={authEnabled}
              onChange={(e) => setAuthEnabled(e.target.checked)}
              className="h-4 w-4 rounded accent-[#10B981]"
            />
          </label>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label htmlFor="auth-owner" className="mb-1 block text-xs font-medium text-[#475569]">
                Nama Sapaan (POS)
              </label>
              <input
                id="auth-owner"
                type="text"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#DCE4EC] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="auth-user" className="mb-1 block text-xs font-medium text-[#475569]">
                Username Login
              </label>
              <input
                id="auth-user"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#DCE4EC] px-3 text-sm"
              />
            </div>
            <div>
              <label htmlFor="auth-pin" className="mb-1 block text-xs font-medium text-[#475569]">
                Kata Sandi / PIN
              </label>
              <input
                id="auth-pin"
                type="text"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#DCE4EC] px-3 font-mono text-sm"
              />
            </div>
          </div>

          <button
            type="submit"
            className="glass-pill-active h-10 rounded-full px-5 text-xs font-semibold"
          >
            Simpan Akun &amp; Sandi
          </button>
        </form>
      </section>

      {/* 2. Google Apps Script Sync */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6">
        <h2 className="font-display text-base font-bold text-[#132019]">
          Sinkronisasi Google Apps Script
        </h2>
        <p className="mt-1 text-xs text-[#4B6356]">
          Hubungkan dengan spreadsheet &ldquo;FINANCE JUSKU FIX BANGET&rdquo; menggunakan URL Web App
          berakhiran <span className="font-mono">/exec</span>.
        </p>

        <form onSubmit={handleSaveApiUrl} className="mt-4 space-y-3">
          <div>
            <label htmlFor="set-api-url" className="mb-1 block text-xs font-medium text-[#475569]">
              API_URL Web App
            </label>
            <input
              id="set-api-url"
              type="url"
              placeholder="https://script.google.com/macros/s/AKfycb.../exec"
              value={apiUrl}
              onChange={(e) => setApiUrl(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#DCE4EC] px-3 font-mono text-xs text-[#132019] focus:border-[#10B981] focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="submit"
              className="glass-pill-active h-10 rounded-full px-5 text-xs font-semibold whitespace-nowrap"
            >
              Simpan URL
            </button>
            <button
              type="button"
              disabled={isSyncing || !isValidApiUrl(apiUrl)}
              onClick={() => onTestAndPull(apiUrl.trim())}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DCE4EC] bg-[#FFFFFF] px-4 text-xs font-medium text-[#132019] hover:bg-[#F1F5F9] whitespace-nowrap disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              Tes Koneksi &amp; Tarik Data (GET)
            </button>
            {localUnsyncedCount > 0 && isValidApiUrl(settings.apiUrl) && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={onQueueAllLocal}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#A7F3D0] bg-[#ECFDF5] px-4 text-xs font-semibold text-[#059669] hover:bg-[#D1FAE5] whitespace-nowrap disabled:opacity-50"
              >
                Kirim {localUnsyncedCount} Data Lokal ke Sheet
              </button>
            )}
          </div>
        </form>

        <div className="mt-5 grid grid-cols-1 gap-3 border-t border-[#EEF2F6] pt-4 text-xs sm:grid-cols-3">
          <div>
            <p className="text-[#64748B]">Last Sync</p>
            <p className="mt-0.5 font-semibold text-[#132019] tabular-nums">
              {formatDateTimeId(settings.lastSync)}
            </p>
          </div>
          <div>
            <p className="text-[#64748B]">Koneksi Perangkat</p>
            <p className={`mt-0.5 font-semibold ${isOnline ? 'text-[#059669]' : 'text-[#D97706]'}`}>
              {isOnline ? 'Online' : 'Offline (simpan ke antrean)'}
            </p>
          </div>
          <div>
            <p className="text-[#64748B]">Antrean Menunggu Sync</p>
            <p
              className={`mt-0.5 font-semibold tabular-nums ${
                pendingQueue.length > 0 ? 'text-[#D97706]' : 'text-[#132019]'
              }`}
            >
              {pendingQueue.length} item
            </p>
          </div>
        </div>

        {pendingQueue.length > 0 && (
          <div className="mt-4 space-y-2.5 border-t border-[#EEF2F6] pt-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-[#92400E]">
                Daftar Antrean Offline ({pendingQueue.length})
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={isSyncing}
                  onClick={onRetryQueue}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#D97706] px-3 text-xs font-semibold text-white hover:bg-[#B45309] disabled:opacity-50 whitespace-nowrap"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                  Sync Ulang Sekarang
                </button>
                {confirmClearQueue ? (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onClearQueue();
                        setConfirmClearQueue(false);
                      }}
                      className="h-9 rounded-lg bg-[#DC2626] px-3 text-xs font-semibold text-white"
                    >
                      Ya, Kosongkan
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearQueue(false)}
                      className="h-9 rounded-lg border border-[#DCE4EC] px-2.5 text-xs text-[#475569]"
                    >
                      Batal
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearQueue(true)}
                    className="h-9 rounded-lg border border-[#DCE4EC] px-3 text-xs font-medium text-[#475569] hover:text-[#DC2626]"
                  >
                    Hapus Antrean
                  </button>
                )}
              </div>
            </div>
            <div className="max-h-44 divide-y divide-[#EEF2F6] overflow-y-auto text-xs">
              {pendingQueue.map((item) => (
                <div key={item.id} className="flex items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="font-mono font-medium text-[#132019] truncate">
                      {item.sheet} · {item.txId}
                    </p>
                    {item.lastError && (
                      <p className="text-[11px] text-[#DC2626] truncate">{item.lastError}</p>
                    )}
                  </div>
                  <span className="shrink-0 text-[11px] text-[#64748B] tabular-nums">
                    Coba {item.attempts}×
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-4 border-t border-[#EEF2F6] pt-3">
          <button
            type="button"
            onClick={() => setShowScript((v) => !v)}
            className="flex min-h-[38px] w-full items-center justify-between text-left text-xs font-semibold text-[#132019] hover:text-[#059669]"
          >
            <span>Lihat contoh kode Google Apps Script (Code.gs)</span>
            {showScript ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
          {showScript && (
            <div className="mt-2 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] text-[#64748B]">
                  Mendukung <span className="font-mono">?action=getAll</span>,{' '}
                  <span className="font-mono">POST &#123; sheet, row &#125;</span>, dan anti-duplikasi{' '}
                  <span className="font-mono">txId</span>.
                </p>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#DCE4EC] px-2.5 text-xs font-medium text-[#132019] hover:bg-[#F1F5F9]"
                >
                  {copiedScript ? <Check className="h-3.5 w-3.5 text-[#059669]" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedScript ? 'Tersalin' : 'Salin Kode'}
                </button>
              </div>
              <pre className="max-h-64 overflow-auto rounded-xl bg-[#101B16] p-3.5 font-mono text-[11px] leading-relaxed text-[#E2ECE5]">
                {APPS_SCRIPT_TEMPLATE}
              </pre>
            </div>
          )}
        </div>
      </section>

      {/* 3. Export & Backup */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6">
        <h2 className="font-display text-base font-bold text-[#132019]">
          Export Laporan &amp; Backup Data
        </h2>
        <p className="mt-1 text-xs text-[#4B6356]">
          Export Excel menghasilkan 1 file multi-sheet (Penjualan, Konsinyasi, Budgeting, Tracking,
          Referensi).
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={onExportExcel}
            className="glass-pill-active inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-semibold whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4" />
            Export Excel (.xlsx)
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#DCE4EC] bg-[#FFFFFF] px-4 text-sm font-medium text-[#132019] hover:bg-[#F1F5F9] whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            Backup JSON
          </button>
          <input
            ref={restoreInputRef}
            type="file"
            accept="application/json"
            onChange={handleRestoreFile}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => restoreInputRef.current?.click()}
            className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#DCE4EC] bg-[#FFFFFF] px-4 text-sm font-medium text-[#132019] hover:bg-[#F1F5F9] whitespace-nowrap"
          >
            <Upload className="h-4 w-4" />
            Restore JSON
          </button>
        </div>

        <div className="mt-4 border-t border-[#EEF2F6] pt-3">
          {confirmReset ? (
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-medium text-[#DC2626]">
                Semua transaksi POS, titip/konsinyasi, budgeting, dan kas lokal akan dikosongkan. Menu &amp; pengaturan tetap aman. Lanjutkan?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetSeed();
                  setConfirmReset(false);
                }}
                className="soft-tap h-9 rounded-lg bg-[#DC2626] px-3 font-semibold text-white"
              >
                Ya, Kosongkan
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="soft-tap h-9 rounded-lg border border-[#DCE4EC] px-3 font-medium text-[#475569]"
              >
                Batal
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="soft-tap inline-flex h-9 items-center gap-1.5 text-xs font-medium text-[#64748B] hover:text-[#DC2626]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Kosongkan semua transaksi lokal
            </button>
          )}
        </div>
      </section>

      {/* 4. Tampilan Web, Metode Bayar, Kop Nota & Poin */}
      <section className="glass-panel rounded-2xl p-4 sm:p-6">
        <h2 className="font-display text-base font-bold text-[#132019]">
          Teks Web, Metode Bayar &amp; Kop Nota
        </h2>
        <p className="mt-0.5 text-xs text-[#4B6356]">
          Sesuaikan deskripsi sapaan POS, pilihan metode pembayaran, aturan poin, dan teks nota.
        </p>

        <form onSubmit={handleSaveProfile} className="mt-4 space-y-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="set-brand" className="mb-1 block text-xs font-medium text-[#3B5245]">
                Nama Brand / Toko
              </label>
              <input
                id="set-brand"
                type="text"
                value={brandName}
                onChange={(e) => setBrandName(e.target.value)}
                className="glass-input h-10 w-full rounded-xl px-3 text-sm text-[#132019]"
              />
            </div>
            <div>
              <label htmlFor="set-poin" className="mb-1 block text-xs font-medium text-[#3B5245]">
                Nilai Poin per 1 Qty (Member &amp; Reseller)
              </label>
              <input
                id="set-poin"
                type="number"
                min={0}
                value={poinPerQty}
                onChange={(e) => setPoinPerQty(parsePositiveInt(e.target.value, 0))}
                className="glass-input h-10 w-full rounded-xl px-3 text-sm font-semibold text-[#132019] tabular-nums"
              />
            </div>
          </div>

          <div>
            <label htmlFor="set-pos-subtitle" className="mb-1 block text-xs font-medium text-[#3B5245]">
              Deskripsi Sapaan Halaman POS
            </label>
            <input
              id="set-pos-subtitle"
              type="text"
              placeholder="Contoh: Catat pesanan cepat & pantau penjualan harian."
              value={posSubtitle}
              onChange={(e) => setPosSubtitle(e.target.value)}
              className="glass-input h-10 w-full rounded-xl px-3 text-sm text-[#132019]"
            />
          </div>

          {/* Customizable Payment Methods */}
          <div className="space-y-2 rounded-xl border border-white/80 bg-white/50 p-3">
            <label htmlFor="set-new-method" className="block text-xs font-medium text-[#3B5245]">
              Daftar Metode Pembayaran Aktif
            </label>
            <div className="flex flex-wrap gap-1.5">
              {paymentMethods.map((m) => (
                <span
                  key={m}
                  className="inline-flex items-center gap-1 rounded-lg border border-white/90 bg-white/85 px-2.5 py-1 text-xs font-medium text-[#132019] shadow-2xs"
                >
                  <span>{m}</span>
                  <button
                    type="button"
                    aria-label={`Hapus metode ${m}`}
                    onClick={() => handleRemovePaymentMethod(m)}
                    className="rounded p-0.5 text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                id="set-new-method"
                type="text"
                placeholder="Tambah metode baru (mis. ShopeePay, Cashless)"
                value={newMethod}
                onChange={(e) => setNewMethod(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPaymentMethod();
                  }
                }}
                className="glass-input h-9 flex-1 rounded-lg px-3 text-xs text-[#132019]"
              />
              <button
                type="button"
                onClick={handleAddPaymentMethod}
                className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-[#A7F3D0] bg-[#ECFDF5]/90 px-3 text-xs font-semibold text-[#059669] hover:bg-[#D1FAE5]"
              >
                <Plus className="h-3.5 w-3.5" />
                Tambah
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="set-tag" className="mb-1 block text-xs font-medium text-[#3B5245]">
                Subjudul / Tagline Nota
              </label>
              <input
                id="set-tag"
                type="text"
                value={brandTagline}
                onChange={(e) => setBrandTagline(e.target.value)}
                className="glass-input h-10 w-full rounded-xl px-3 text-sm text-[#132019]"
              />
            </div>
            <div>
              <label htmlFor="set-phone" className="mb-1 block text-xs font-medium text-[#3B5245]">
                No. WhatsApp
              </label>
              <input
                id="set-phone"
                type="text"
                value={brandPhone}
                onChange={(e) => setBrandPhone(e.target.value)}
                className="glass-input h-10 w-full rounded-xl px-3 text-sm text-[#132019]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="set-addr" className="mb-1 block text-xs font-medium text-[#3B5245]">
              Alamat Singkat
            </label>
            <input
              id="set-addr"
              type="text"
              value={brandAddress}
              onChange={(e) => setBrandAddress(e.target.value)}
              className="glass-input h-10 w-full rounded-xl px-3 text-sm text-[#132019]"
            />
          </div>

          <div>
            <label htmlFor="set-footer" className="mb-1 block text-xs font-medium text-[#3B5245]">
              Catatan Kaki Nota
            </label>
            <input
              id="set-footer"
              type="text"
              value={receiptFooter}
              onChange={(e) => setReceiptFooter(e.target.value)}
              className="glass-input h-10 w-full rounded-xl px-3 text-sm text-[#132019]"
            />
          </div>

          <button
            type="submit"
            className="glass-pill-active h-10 rounded-full px-5 text-xs font-semibold"
          >
            Simpan Pengaturan Tampilan &amp; Nota
          </button>
        </form>
      </section>
    </div>
  );
}
