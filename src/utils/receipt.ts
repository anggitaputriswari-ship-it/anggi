import html2canvas from 'html2canvas-pro';
import type { AppSettings, SaleRecord } from '../types';
import { formatDateId, formatRupiah, triggerDownload } from './format';

export function formatReceiptWhatsApp(
  sale: SaleRecord,
  settings: AppSettings,
  totalCustomerPoints: number
): string {
  const lines: string[] = [
    `*${settings.brandName || 'JUSKU'}*`,
    settings.brandTagline ? settings.brandTagline : '',
    settings.brandPhone ? `WA: ${settings.brandPhone}` : '',
    '--------------------------------',
    `No. Nota : ${sale.txId}`,
    `Tanggal  : ${formatDateId(sale.tanggal)} ${sale.jam}`,
    `Pelanggan: ${sale.namaPelanggan} (${sale.tipePelanggan})`,
    '--------------------------------',
  ].filter(Boolean);

  for (const item of sale.items) {
    lines.push(`${item.varian}`);
    lines.push(
      `  ${item.qty} x ${formatRupiah(item.hargaSatuan)} = ${formatRupiah(
        item.qty * item.hargaSatuan
      )}`
    );
  }

  lines.push('--------------------------------');
  lines.push(`*TOTAL (${sale.totalQty} btl): ${formatRupiah(sale.totalHarga)}*`);
  lines.push(`Metode : ${sale.metodeBayar}`);
  lines.push(`Status : *${sale.statusBayar.toUpperCase()}*`);

  if (sale.tipePelanggan !== 'Reguler') {
    lines.push('--------------------------------');
    lines.push(`Poin Transaksi : +${sale.poin} poin`);
    lines.push(`Total Poin     : ${totalCustomerPoints} poin`);
  }

  if (sale.catatan) {
    lines.push(`Catatan: ${sale.catatan}`);
  }

  if (settings.receiptFooter) {
    lines.push('');
    lines.push(settings.receiptFooter);
  }

  return lines.join('\n');
}

function drawFallbackReceiptCanvas(
  sale: SaleRecord,
  settings: AppSettings,
  totalCustomerPoints: number
): string {
  const width = 640;
  const pad = 42;
  const lineH = 30;
  const extraLines = 18 + sale.items.length * 2 + (sale.tipePelanggan !== 'Reguler' ? 3 : 0) + (sale.catatan ? 2 : 0);
  const height = Math.max(580, pad * 2 + extraLines * lineH);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas tidak tersedia.');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = '#111111';

  let y = pad + 26;
  const drawCenter = (text: string, font: string, gap = lineH) => {
    ctx.font = font;
    ctx.textAlign = 'center';
    ctx.fillText(text, width / 2, y);
    y += gap;
  };
  const drawRow = (left: string, right: string, font: string, gap = lineH) => {
    ctx.font = font;
    ctx.textAlign = 'left';
    ctx.fillText(left, pad, y);
    ctx.textAlign = 'right';
    ctx.fillText(right, width - pad, y);
    y += gap;
  };
  const drawDash = () => {
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = '#333333';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(pad, y - 10);
    ctx.lineTo(width - pad, y - 10);
    ctx.stroke();
    ctx.restore();
    y += 16;
  };

  drawCenter((settings.brandName || 'JUSKU').toUpperCase(), '700 36px "JetBrains Mono", monospace', 36);
  if (settings.brandTagline) drawCenter(settings.brandTagline, '400 18px "JetBrains Mono", monospace', 26);
  if (settings.brandAddress) drawCenter(settings.brandAddress, '400 16px "JetBrains Mono", monospace', 24);
  if (settings.brandPhone) drawCenter(`WA ${settings.brandPhone}`, '400 16px "JetBrains Mono", monospace', 28);

  drawDash();
  drawRow('No. Nota', sale.txId, '400 19px "JetBrains Mono", monospace');
  drawRow('Tanggal', `${formatDateId(sale.tanggal)} ${sale.jam}`, '400 19px "JetBrains Mono", monospace');
  drawRow('Pelanggan', sale.namaPelanggan, '600 19px "JetBrains Mono", monospace');
  drawRow('Tipe', sale.tipePelanggan, '400 19px "JetBrains Mono", monospace');
  drawDash();

  for (const item of sale.items) {
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(item.varian, pad, y);
    y += 26;
    drawRow(
      `${item.qty} x ${formatRupiah(item.hargaSatuan)}`,
      formatRupiah(item.qty * item.hargaSatuan),
      '400 19px "JetBrains Mono", monospace',
      32
    );
  }

  drawDash();
  drawRow(`TOTAL (${sale.totalQty} btl)`, formatRupiah(sale.totalHarga), '700 26px "JetBrains Mono", monospace', 36);
  drawRow('Metode Bayar', sale.metodeBayar, '400 19px "JetBrains Mono", monospace');
  drawRow('Status Bayar', sale.statusBayar.toUpperCase(), '700 20px "JetBrains Mono", monospace');

  if (sale.tipePelanggan !== 'Reguler') {
    drawDash();
    drawRow('Poin Transaksi', `+${sale.poin} poin`, '600 19px "JetBrains Mono", monospace');
    drawRow('Total Poin', `${totalCustomerPoints} poin`, '700 19px "JetBrains Mono", monospace');
  }

  if (sale.catatan) {
    drawDash();
    ctx.font = '400 17px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`Catatan: ${sale.catatan}`, pad, y);
    y += 30;
  }

  drawDash();
  if (settings.receiptFooter) {
    drawCenter(settings.receiptFooter.slice(0, 48), '400 16px "JetBrains Mono", monospace', 24);
  }

  return canvas.toDataURL('image/png');
}

export async function downloadReceiptPng(
  element: HTMLElement | null,
  sale: SaleRecord,
  settings: AppSettings,
  totalCustomerPoints: number
): Promise<void> {
  const filename = `Nota_${sale.txId}.png`;
  try {
    if (element) {
      const canvas = await html2canvas(element, {
        scale: 3,
        backgroundColor: '#FFFFFF',
        useCORS: true,
        logging: false,
      });
      triggerDownload(canvas.toDataURL('image/png'), filename);
      return;
    }
  } catch {
    // Fallback to direct crisp Canvas 2D renderer
  }
  const dataUrl = drawFallbackReceiptCanvas(sale, settings, totalCustomerPoints);
  triggerDownload(dataUrl, filename);
}
