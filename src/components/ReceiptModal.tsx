import { useRef, useState } from 'react';
import { Download, Printer, Copy, Check, X } from 'lucide-react';
import type { AppSettings, SaleRecord } from '../types';
import { copyToClipboard, formatDateId, formatRupiah } from '../utils/format';
import { downloadReceiptPng, formatReceiptWhatsApp } from '../utils/receipt';
import { JUSKU_LOGO_URL } from './Layout';

interface ReceiptModalProps {
  sale: SaleRecord | null;
  settings: AppSettings;
  totalCustomerPoints: number;
  onClose: () => void;
  onNotify: (tone: 'success' | 'error' | 'info', text: string) => void;
}

export function ReceiptModal({
  sale,
  settings,
  totalCustomerPoints,
  onClose,
  onNotify,
}: ReceiptModalProps) {
  const receiptRef = useRef<HTMLDivElement | null>(null);
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!sale) return null;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await downloadReceiptPng(receiptRef.current, sale, settings, totalCustomerPoints);
      onNotify('success', `Nota ${sale.txId} berhasil diunduh sebagai PNG.`);
    } catch {
      onNotify('error', 'Gagal membuat gambar nota.');
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const handleCopyWhatsApp = async () => {
    const text = formatReceiptWhatsApp(sale, settings, totalCustomerPoints);
    const ok = await copyToClipboard(text);
    if (ok) {
      setCopied(true);
      onNotify('success', 'Teks nota disalin. Siap ditempel ke WhatsApp.');
      setTimeout(() => setCopied(false), 2000);
    } else {
      onNotify('error', 'Gagal menyalin teks nota.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="receipt-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="glass-panel-strong flex max-h-[92vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#132019]/10 px-4 py-3">
          <h2 id="receipt-modal-title" className="font-display text-base font-semibold text-[#132019]">
            Nota Transaksi
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup nota"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#4B5E53] hover:bg-white/60 hover:text-[#132019]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Thermal Paper Preview */}
        <div className="flex-1 overflow-y-auto px-4 py-5">
          <div
            ref={receiptRef}
            id="thermal-receipt-print-area"
            className="mx-auto w-full max-w-[330px] border border-[#D4DBD4] bg-[#FFFFFF] px-5 py-6 font-mono text-[12px] leading-relaxed text-[#0B0F0C]"
          >
            <div className="text-center">
              <img
                src={JUSKU_LOGO_URL}
                alt="Logo JUSKU"
                referrerPolicy="no-referrer"
                className="mx-auto mb-2 h-16 w-16 object-contain"
              />
              <p className="text-xl font-semibold tracking-wider text-[#000000]">
                {(settings.brandName || 'JUSKU').toUpperCase()}
              </p>
              {settings.brandTagline && (
                <p className="mt-0.5 text-[11px] text-[#222222]">{settings.brandTagline}</p>
              )}
              {settings.brandAddress && (
                <p className="mt-0.5 text-[10px] text-[#333333]">{settings.brandAddress}</p>
              )}
              {settings.brandPhone && (
                <p className="text-[10px] text-[#333333]">WA {settings.brandPhone}</p>
              )}
            </div>

            <div className="my-3 border-t border-dashed border-[#444444]" />

            <div className="space-y-1 text-[11px]">
              <div className="flex justify-between gap-2">
                <span className="text-[#444444]">No. Nota</span>
                <span className="font-semibold text-right tabular-nums">{sale.txId}</span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#444444]">Tanggal</span>
                <span className="text-right tabular-nums">
                  {formatDateId(sale.tanggal)} {sale.jam}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#444444]">Pelanggan</span>
                <span className="font-semibold text-right truncate max-w-[180px]">
                  {sale.namaPelanggan}
                </span>
              </div>
              <div className="flex justify-between gap-2">
                <span className="text-[#444444]">Tipe</span>
                <span className="text-right">{sale.tipePelanggan}</span>
              </div>
            </div>

            <div className="my-3 border-t border-dashed border-[#444444]" />

            <div className="space-y-2 text-[11px]">
              {sale.items.map((item) => (
                <div key={item.id}>
                  <p className="font-semibold text-[#000000]">{item.varian}</p>
                  <div className="flex justify-between gap-2 tabular-nums">
                    <span className="text-[#333333]">
                      {item.qty} x {formatRupiah(item.hargaSatuan)}
                    </span>
                    <span className="font-medium text-[#000000]">
                      {formatRupiah(item.qty * item.hargaSatuan)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="my-3 border-t border-dashed border-[#444444]" />

            <div className="space-y-1">
              <div className="flex justify-between gap-2 text-[14px] font-semibold text-[#000000] tabular-nums">
                <span>TOTAL ({sale.totalQty} btl)</span>
                <span>{formatRupiah(sale.totalHarga)}</span>
              </div>
              <div className="flex justify-between gap-2 text-[11px]">
                <span className="text-[#444444]">Metode</span>
                <span>{sale.metodeBayar}</span>
              </div>
              <div className="flex justify-between gap-2 text-[11px]">
                <span className="text-[#444444]">Status</span>
                <span className="font-semibold">{sale.statusBayar.toUpperCase()}</span>
              </div>
            </div>

            {sale.tipePelanggan !== 'Reguler' && (
              <>
                <div className="my-3 border-t border-dashed border-[#444444]" />
                <div className="space-y-1 text-[11px] tabular-nums">
                  <div className="flex justify-between gap-2">
                    <span className="text-[#444444]">Poin Transaksi</span>
                    <span className="font-semibold">+{sale.poin} poin</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[#444444]">Total Poin</span>
                    <span className="font-semibold">{totalCustomerPoints} poin</span>
                  </div>
                </div>
              </>
            )}

            {sale.catatan && (
              <>
                <div className="my-3 border-t border-dashed border-[#444444]" />
                <p className="text-[10px] text-[#333333]">Catatan: {sale.catatan}</p>
              </>
            )}

            {settings.receiptFooter && (
              <>
                <div className="my-3 border-t border-dashed border-[#444444]" />
                <p className="text-center text-[10px] text-[#222222]">{settings.receiptFooter}</p>
              </>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-2 border-t border-white/65 bg-white/45 p-4 backdrop-blur-xl pb-safe">
          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="glass-pill-active flex h-12 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-transform active:scale-[0.99] whitespace-nowrap"
          >
            {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
            <span>{copied ? 'Teks Nota Tersalin' : 'Salin Teks Nota untuk WhatsApp'}</span>
          </button>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={handleDownload}
              disabled={downloading}
              className="glass-input flex h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold text-[#141824] hover:bg-white/85 whitespace-nowrap disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              <span>{downloading ? 'Menyimpan...' : 'Download PNG'}</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="glass-input flex h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold text-[#141824] hover:bg-white/85 whitespace-nowrap"
            >
              <Printer className="h-4 w-4" />
              <span>Cetak / Print</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
