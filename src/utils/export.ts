import * as XLSX from 'xlsx';
import type { AppState } from '../types';
import { todayIso, triggerDownload } from './format';

function autoFitColumns(rows: Record<string, string | number>[]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    let maxLen = key.length;
    for (const row of rows) {
      const len = String(row[key] ?? '').length;
      if (len > maxLen) maxLen = len;
    }
    return { wch: Math.min(Math.max(maxLen + 2, 12), 42) };
  });
}

export function exportToExcel(state: AppState): string {
  const wb = XLSX.utils.book_new();

  const penjualanRows = state.penjualan.map((s) => ({
    'No. Transaksi (txId)': s.txId,
    Tanggal: s.tanggal,
    Jam: s.jam,
    'Nama Pelanggan': s.namaPelanggan,
    'Tipe Pelanggan': s.tipePelanggan,
    'Rincian Item': s.items.map((i) => `${i.varian} (${i.qty}x${i.hargaSatuan})`).join('; '),
    'Total Qty': s.totalQty,
    'Total Harga': s.totalHarga,
    'Status Bayar': s.statusBayar,
    'Metode Bayar': s.metodeBayar,
    'Kas Masuk': s.kasMasuk,
    Piutang: s.piutang,
    Poin: s.poin,
    Catatan: s.catatan ?? '',
    'Status Sync': s.syncStatus,
  }));

  const konsinyasiRows = state.konsinyasi.map((c) => ({
    'ID (txId)': c.txId,
    'Tanggal Titip': c.tanggalTitip,
    'Nama Warung': c.namaWarung,
    Lokasi: c.lokasi || c.lokasiKontak,
    Kontak: c.kontak || '',
    'Botol Dititip': c.jumlahDititip,
    Terjual: c.jumlahTerjual,
    'Retur / Rusak': c.jumlahRetur,
    'Sisa di Warung': Math.max(0, c.jumlahDititip - c.jumlahTerjual - c.jumlahRetur),
    'Harga Setoran': c.hargaSetoran,
    'Total Tagihan': c.totalTagihan,
    'Belum Disetor': c.belumDisetor,
    'Status Setoran': c.statusSetoran,
    Catatan: c.catatan ?? '',
  }));

  const claimedCategoryPeriod = new Set<string>();
  const budgetingRows = state.budgeting.map((b) => {
    const catKey = `${b.periode}::${b.kategori.toLowerCase()}`;
    const isFirstForCategory = !claimedCategoryPeriod.has(catKey);
    claimedCategoryPeriod.add(catKey);
    const realizedOutflow = state.tracking
      .filter((t) => {
        if (t.tipe !== 'Outflow') return false;
        if (t.budgetTxId) return t.budgetTxId === b.txId;
        if (!isFirstForCategory) return false;
        return (
          t.kategori.toLowerCase() === b.kategori.toLowerCase() &&
          t.tanggal.startsWith(b.periode)
        );
      })
      .reduce((sum, t) => sum + t.nominal, 0);
    const totalRealisasi = b.realisasiManual + realizedOutflow;
    const sisa = b.anggaran - totalRealisasi;
    const persen = b.anggaran > 0 ? Math.round((totalRealisasi / b.anggaran) * 100) : 0;
    return {
      'ID (txId)': b.txId,
      Periode: b.periode,
      Kategori: b.kategori,
      Keterangan: b.keterangan,
      'Anggaran (Budget)': b.anggaran,
      'Realisasi Terpakai': totalRealisasi,
      'Sisa Budget': sisa,
      'Serapan (%)': persen,
    };
  });

  const trackingRows = state.tracking.map((t) => ({
    'ID (txId)': t.txId,
    Tanggal: t.tanggal,
    Tipe: t.tipe,
    Kategori: t.kategori,
    Nominal: t.nominal,
    'Metode Bayar': t.metodeBayar,
    Keterangan: t.keterangan,
    'Ref Transaksi': t.refTxId ?? '',
  }));

  const referensiRows: Record<string, string | number>[] = [
    { Tipe: 'Pengaturan', Nama: 'Brand', Nilai: state.settings.brandName, Keterangan: state.settings.brandTagline },
    { Tipe: 'Pengaturan', Nama: 'Poin per 1 Qty', Nilai: state.settings.poinPerQty, Keterangan: 'Berlaku untuk Member & Reseller' },
    { Tipe: 'Pengaturan', Nama: 'WhatsApp', Nilai: state.settings.brandPhone, Keterangan: state.settings.brandAddress },
    ...state.settings.produkList.map((p) => ({
      Tipe: 'Produk',
      Nama: p.nama,
      Nilai: p.hargaReguler,
      Keterangan: `Member: ${p.hargaMember} | Reseller: ${p.hargaReseller}`,
    })),
    ...state.settings.warungList.map((w) => ({
      Tipe: 'Warung',
      Nama: w.nama,
      Nilai: w.hargaSetoranDefault,
      Keterangan: w.lokasiKontak,
    })),
  ];

  const appendSheet = (name: string, rows: Record<string, string | number>[], emptyHeaders: string[]) => {
    const ws =
      rows.length > 0
        ? XLSX.utils.json_to_sheet(rows)
        : XLSX.utils.aoa_to_sheet([emptyHeaders]);
    ws['!cols'] = autoFitColumns(rows);
    XLSX.utils.book_append_sheet(wb, ws, name);
  };

  appendSheet('Penjualan', penjualanRows, ['No. Transaksi (txId)', 'Tanggal', 'Nama Pelanggan', 'Total Harga']);
  appendSheet('Konsinyasi', konsinyasiRows, ['ID (txId)', 'Tanggal Titip', 'Nama Warung', 'Total Tagihan']);
  appendSheet('Budgeting', budgetingRows, ['ID (txId)', 'Periode', 'Kategori', 'Anggaran (Budget)']);
  appendSheet('Tracking', trackingRows, ['ID (txId)', 'Tanggal', 'Tipe', 'Kategori', 'Nominal']);
  appendSheet('Referensi', referensiRows, ['Tipe', 'Nama', 'Nilai', 'Keterangan']);

  const filename = `JUSKU_Finance_${todayIso()}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

export function exportBackupJson(state: AppState): string {
  const payload = {
    app: 'JUSKU_FINANCE',
    exportedAt: new Date().toISOString(),
    data: state,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const filename = `JUSKU_Backup_${todayIso()}.json`;
  triggerDownload(url, filename);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export function parseBackupJson(rawText: string, fallback: AppState): AppState {
  const parsed = JSON.parse(rawText) as { app?: string; data?: Partial<AppState> } & Partial<AppState>;
  const src = parsed.data && typeof parsed.data === 'object' ? parsed.data : parsed;
  if (!Array.isArray(src.penjualan) && !Array.isArray(src.tracking) && !Array.isArray(src.konsinyasi)) {
    throw new Error('Format file backup JUSKU tidak valid.');
  }
  return {
    penjualan: Array.isArray(src.penjualan) ? src.penjualan : fallback.penjualan,
    konsinyasi: Array.isArray(src.konsinyasi) ? src.konsinyasi : fallback.konsinyasi,
    budgeting: Array.isArray(src.budgeting) ? src.budgeting : fallback.budgeting,
    tracking: Array.isArray(src.tracking) ? src.tracking : fallback.tracking,
    pendingSyncQueue: Array.isArray(src.pendingSyncQueue) ? src.pendingSyncQueue : [],
    settings: {
      ...fallback.settings,
      ...(src.settings || {}),
      cards: {
        member: {
          ...fallback.settings.cards.member,
          ...(src.settings?.cards?.member || {}),
        },
        reseller: {
          ...fallback.settings.cards.reseller,
          ...(src.settings?.cards?.reseller || {}),
        },
      },
    },
  };
}
