import type {
  AppSettings,
  AppState,
  BudgetRecord,
  ConsignmentRecord,
  CustomerType,
  PaymentMethod,
  PaymentStatus,
  SaleItem,
  SaleRecord,
  SheetName,
  TrackingRecord,
} from '../types';
import { currentMonthIso, generateTxId, splitLokasiKontak, todayIso } from './format';

export function isValidApiUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    return (
      parsed.protocol === 'https:' ||
      (parsed.protocol === 'http:' &&
        (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
    );
  } catch {
    return false;
  }
}

export function looksLikeAppsScriptExec(url: string): boolean {
  return url.trim().endsWith('/exec');
}

export function saleToSheetRow(sale: SaleRecord): Record<string, string | number> {
  return {
    txId: sale.txId,
    tanggal: sale.tanggal,
    jam: sale.jam,
    namaPelanggan: sale.namaPelanggan,
    tipePelanggan: sale.tipePelanggan,
    rincianItem: sale.items.map((i) => `${i.varian} (${i.qty}x${i.hargaSatuan})`).join('; '),
    itemsJson: JSON.stringify(sale.items),
    totalQty: sale.totalQty,
    totalHarga: sale.totalHarga,
    statusBayar: sale.statusBayar,
    metodeBayar: sale.metodeBayar,
    kasMasuk: sale.kasMasuk,
    piutang: sale.piutang,
    poin: sale.poin,
    catatan: sale.catatan ?? '',
    createdAt: sale.createdAt,
  };
}

export function consignmentToSheetRow(c: ConsignmentRecord): Record<string, string | number> {
  return {
    txId: c.txId,
    namaWarung: c.namaWarung,
    lokasi: c.lokasi,
    kontak: c.kontak,
    lokasiKontak: [c.lokasi, c.kontak].filter(Boolean).join(' · ') || c.lokasiKontak,
    tanggalTitip: c.tanggalTitip,
    jumlahDititip: c.jumlahDititip,
    jumlahTerjual: c.jumlahTerjual,
    jumlahRetur: c.jumlahRetur,
    hargaSetoran: c.hargaSetoran,
    totalTagihan: c.totalTagihan,
    belumDisetor: c.belumDisetor,
    statusSetoran: c.statusSetoran,
    catatan: c.catatan ?? '',
    createdAt: c.createdAt,
  };
}

export function budgetToSheetRow(b: BudgetRecord): Record<string, string | number> {
  return {
    txId: b.txId,
    periode: b.periode,
    kategori: b.kategori,
    keterangan: b.keterangan,
    anggaran: b.anggaran,
    realisasiManual: b.realisasiManual,
    createdAt: b.createdAt,
  };
}

export function trackingToSheetRow(t: TrackingRecord): Record<string, string | number> {
  return {
    txId: t.txId,
    tanggal: t.tanggal,
    tipe: t.tipe,
    kategori: t.kategori,
    nominal: t.nominal,
    metodeBayar: t.metodeBayar,
    keterangan: t.keterangan,
    refTxId: t.refTxId ?? '',
    budgetTxId: t.budgetTxId ?? '',
    createdAt: t.createdAt,
  };
}

export interface PostPayload {
  sheet: SheetName;
  action?: 'append' | 'upsert';
  row: Record<string, string | number | boolean>;
}

/**
 * Send JSON payload to Google Apps Script Web App.
 * Tries standard application/json first; falls back to text/plain on CORS/preflight failure.
 */
export async function postRowToSheet(
  apiUrl: string,
  payload: PostPayload
): Promise<{ ok: boolean; duplicate?: boolean; message?: string }> {
  if (!isValidApiUrl(apiUrl)) {
    throw new Error('URL Apps Script tidak valid.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Perangkat sedang offline.');
  }

  const body = JSON.stringify(payload);
  let response: Response;

  try {
    response = await fetch(apiUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      redirect: 'follow',
    });
  } catch {
    // Google Apps Script often blocks OPTIONS preflight for application/json.
    // text/plain avoids preflight while still delivering raw JSON in e.postData.contents.
    response = await fetch(apiUrl.trim(), {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body,
      redirect: 'follow',
    });
  }

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: gagal mengirim data ke Sheet.`);
  }

  const rawText = await response.text();
  try {
    const parsed = JSON.parse(rawText) as {
      ok?: boolean;
      status?: string;
      duplicate?: boolean;
      message?: string;
      error?: string;
    };
    if (parsed.ok === false || parsed.status === 'error') {
      throw new Error(parsed.error || parsed.message || 'Server Apps Script menolak data.');
    }
    return { ok: true, duplicate: Boolean(parsed.duplicate), message: parsed.message };
  } catch (err) {
    if (err instanceof Error && err.message.includes('Apps Script')) {
      throw err;
    }
    // If Apps Script returns plain HTML login screen, surface a clear error
    if (rawText.trim().startsWith('<!DOCTYPE') || rawText.includes('accounts.google.com')) {
      throw new Error('Web App belum diakses publik (atur "Who has access: Anyone").');
    }
    return { ok: true };
  }
}

export async function fetchAllFromSheet(apiUrl: string): Promise<Record<string, unknown>> {
  if (!isValidApiUrl(apiUrl)) {
    throw new Error('URL Apps Script tidak valid.');
  }
  if (typeof navigator !== 'undefined' && !navigator.onLine) {
    throw new Error('Perangkat sedang offline.');
  }

  const sep = apiUrl.includes('?') ? '&' : '?';
  const target = `${apiUrl.trim()}${sep}action=getAll`;
  const response = await fetch(target, { method: 'GET', redirect: 'follow' });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status}: gagal membaca data Sheet.`);
  }

  const text = await response.text();
  if (text.trim().startsWith('<!DOCTYPE') || text.includes('accounts.google.com')) {
    throw new Error('Web App memerlukan login. Atur akses deploy menjadi "Anyone".');
  }

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error('Respons dari Apps Script bukan JSON yang valid.');
  }

  if (parsed.status === 'error' || parsed.ok === false) {
    throw new Error(String(parsed.error || parsed.message || 'Gagal memuat data Sheet.'));
  }

  if (parsed.data && typeof parsed.data === 'object') {
    return parsed.data as Record<string, unknown>;
  }
  return parsed;
}

function getArray(obj: Record<string, unknown>, ...keys: string[]): Record<string, unknown>[] {
  for (const k of keys) {
    const val = obj[k];
    if (Array.isArray(val)) return val as Record<string, unknown>[];
  }
  return [];
}

function str(val: unknown, fallback = ''): string {
  if (val === null || val === undefined) return fallback;
  return String(val).trim();
}

function num(val: unknown, fallback = 0): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  const cleaned = String(val ?? '').replace(/[^\d.-]/g, '');
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function normalizeDate(val: unknown, fallback = todayIso()): string {
  const s = str(val);
  if (!s) return fallback;
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  const d = new Date(s);
  if (!Number.isNaN(d.getTime())) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
  }
  return fallback;
}

function mergeByTxId<T extends { txId: string; syncStatus: string }>(
  remote: T[],
  local: T[]
): T[] {
  const map = new Map<string, T>();
  for (const r of remote) {
    map.set(r.txId, r);
  }
  // Keep unsynced local/pending records that aren't in remote yet
  for (const l of local) {
    if (!map.has(l.txId) && l.syncStatus === 'pending') {
      map.set(l.txId, l);
    }
  }
  return Array.from(map.values());
}

export function applySheetPayloadToState(
  raw: Record<string, unknown>,
  prev: AppState
): { next: AppState; counts: { penjualan: number; konsinyasi: number; budgeting: number; tracking: number } } {
  const rawSales = getArray(raw, 'Penjualan', 'penjualan');
  const rawKons = getArray(raw, 'Konsinyasi', 'konsinyasi');
  const rawBud = getArray(raw, 'Budgeting', 'budgeting');
  const rawTrk = getArray(raw, 'Tracking', 'tracking');
  const rawRef = getArray(raw, 'Referensi', 'referensi');

  const remoteSales: SaleRecord[] = rawSales
    .map((r) => {
      const txId = str(r.txId || r['No. Transaksi'] || r.id) || generateTxId('JK');
      let items: SaleItem[] = [];
      if (str(r.itemsJson)) {
        try {
          const parsed = JSON.parse(str(r.itemsJson));
          if (Array.isArray(parsed)) items = parsed as SaleItem[];
        } catch {
          items = [];
        }
      }
      const qtyFallback = num(r.totalQty || r.qty || r.Qty, 1);
      const totalFallback = num(r.totalHarga || r.total || r['Total Harga'], 0);
      if (items.length === 0) {
        const varian = str(r.rincianItem || r.varian || r.Item, 'Jus Botol');
        const unit = num(
          r.hargaSatuan || r['Harga Satuan'],
          qtyFallback > 0 ? Math.round(totalFallback / qtyFallback) : 0
        );
        items = [{ id: `${txId}-1`, varian, qty: qtyFallback, hargaSatuan: unit }];
      }
      const totalQty = num(r.totalQty, items.reduce((a, b) => a + b.qty, 0));
      const totalHarga = num(
        r.totalHarga,
        items.reduce((a, b) => a + b.qty * b.hargaSatuan, 0)
      );
      const statusRaw = str(r.statusBayar || r['Status Bayar'], 'Lunas');
      const statusBayar: PaymentStatus = statusRaw.toLowerCase().includes('piutang')
        ? 'Piutang'
        : 'Lunas';
      const tipeRaw = str(r.tipePelanggan || r['Tipe Pelanggan'], 'Reguler');
      const tipePelanggan: CustomerType = tipeRaw.toLowerCase().includes('reseller')
        ? 'Reseller'
        : tipeRaw.toLowerCase().includes('member')
        ? 'Member'
        : 'Reguler';

      return {
        txId,
        tanggal: normalizeDate(r.tanggal || r.Tanggal),
        jam: str(r.jam || r.Jam, '09:00'),
        namaPelanggan: str(r.namaPelanggan || r['Nama Pelanggan'], 'Pelanggan'),
        tipePelanggan,
        items,
        totalQty,
        totalHarga,
        statusBayar,
        metodeBayar: (str(r.metodeBayar || r['Metode Bayar'], 'Tunai') as PaymentMethod) || 'Tunai',
        kasMasuk: num(r.kasMasuk || r['Kas Masuk'], statusBayar === 'Lunas' ? totalHarga : 0),
        piutang: num(r.piutang || r.Piutang, statusBayar === 'Piutang' ? totalHarga : 0),
        poin: num(r.poin || r.Poin, tipePelanggan === 'Reguler' ? 0 : totalQty * prev.settings.poinPerQty),
        catatan: str(r.catatan || r.Catatan),
        syncStatus: 'synced' as const,
        createdAt: str(r.createdAt) || `${normalizeDate(r.tanggal || r.Tanggal)}T09:00:00`,
      };
    })
    .filter((s) => s.namaPelanggan);

  const remoteKons: ConsignmentRecord[] = rawKons.map((r) => {
    const dititip = num(r.jumlahDititip || r['Jumlah Dititip'], 0);
    const terjual = num(r.jumlahTerjual || r['Jumlah Terjual'], 0);
    const retur = num(r.jumlahRetur || r['Jumlah Retur'], 0);
    const harga = num(r.hargaSetoran || r['Harga Setoran'], 0);
    const tagihan = num(r.totalTagihan || r['Total Tagihan'], terjual * harga);
    const statusRaw = str(r.statusSetoran || r['Status Setoran'], 'Belum Setor');
    const statusSetoran = statusRaw.toLowerCase().includes('lunas') ? 'Lunas Setor' : 'Belum Setor';
    const rawCombined = str(r.lokasiKontak || r['Lokasi/Kontak']);
    const split = splitLokasiKontak(rawCombined);
    const lokasi = str(r.lokasi || r.Lokasi, split.lokasi);
    const kontak = str(r.kontak || r.Kontak, split.kontak);
    return {
      txId: str(r.txId || r.id) || generateTxId('KS'),
      namaWarung: str(r.namaWarung || r['Nama Warung'], 'Warung'),
      lokasi,
      kontak,
      lokasiKontak: rawCombined || [lokasi, kontak].filter(Boolean).join(' · '),
      tanggalTitip: normalizeDate(r.tanggalTitip || r['Tanggal Titip']),
      jumlahDititip: dititip,
      jumlahTerjual: terjual,
      jumlahRetur: retur,
      hargaSetoran: harga,
      totalTagihan: tagihan,
      belumDisetor: num(r.belumDisetor || r['Belum Disetor'], statusSetoran === 'Lunas Setor' ? 0 : tagihan),
      statusSetoran,
      catatan: str(r.catatan || r.Catatan),
      syncStatus: 'synced' as const,
      createdAt: str(r.createdAt) || new Date().toISOString(),
    };
  });

  const remoteBud: BudgetRecord[] = rawBud.map((r) => ({
    txId: str(r.txId || r.id) || generateTxId('BG'),
    periode: str(r.periode || r.Periode, currentMonthIso()).slice(0, 7),
    kategori: str(r.kategori || r.Kategori, 'Lainnya'),
    keterangan: str(r.keterangan || r.Keterangan),
    anggaran: num(r.anggaran || r.Anggaran || r.Budget, 0),
    realisasiManual: num(r.realisasiManual || r.realisasi || r.Realisasi, 0),
    syncStatus: 'synced' as const,
    createdAt: str(r.createdAt) || new Date().toISOString(),
  }));

  const remoteTrk: TrackingRecord[] = rawTrk.map((r) => {
    const tipeRaw = str(r.tipe || r.Tipe, 'Inflow');
    return {
      txId: str(r.txId || r.id) || generateTxId('TR'),
      tanggal: normalizeDate(r.tanggal || r.Tanggal),
      tipe: tipeRaw.toLowerCase().includes('out') || tipeRaw.toLowerCase().includes('keluar')
        ? 'Outflow'
        : 'Inflow',
      kategori: str(r.kategori || r.Kategori, 'Lainnya'),
      nominal: num(r.nominal || r.Nominal || r.Jumlah, 0),
      metodeBayar: (str(r.metodeBayar || r['Metode Bayar'], 'Tunai') as PaymentMethod) || 'Tunai',
      keterangan: str(r.keterangan || r.Keterangan),
      refTxId: str(r.refTxId),
      budgetTxId: str(r.budgetTxId),
      syncStatus: 'synced' as const,
      createdAt: str(r.createdAt) || new Date().toISOString(),
    };
  });

  const nextSettings: AppSettings = { ...prev.settings };
  if (rawRef.length > 0) {
    const warungs = [...prev.settings.warungList];
    for (const r of rawRef) {
      const tipe = str(r.tipe || r.Tipe || r.key).toLowerCase();
      if (tipe === 'poinperqty' && num(r.nilai || r.value) > 0) {
        nextSettings.poinPerQty = num(r.nilai || r.value);
      } else if (tipe === 'warung' && str(r.nama || r.nilai)) {
        const nama = str(r.nama || r.nilai);
        if (!warungs.some((w) => w.nama.toLowerCase() === nama.toLowerCase())) {
          const rawCombined = str(r.lokasiKontak || r.keterangan);
          const split = splitLokasiKontak(rawCombined);
          warungs.push({
            id: `w-sheet-${warungs.length + 1}`,
            nama,
            lokasi: str(r.lokasi || r.Lokasi, split.lokasi),
            kontak: str(r.kontak || r.Kontak, split.kontak),
            lokasiKontak: rawCombined,
            hargaSetoranDefault: num(r.hargaSetoran || r.harga, 8500),
          });
        }
      }
    }
    nextSettings.warungList = warungs;
  }

  nextSettings.lastSync = new Date().toISOString();

  const penjualan =
    remoteSales.length > 0
      ? mergeByTxId(remoteSales, prev.penjualan).sort((a, b) =>
          `${b.tanggal} ${b.jam}`.localeCompare(`${a.tanggal} ${a.jam}`)
        )
      : prev.penjualan;

  const konsinyasi =
    remoteKons.length > 0
      ? mergeByTxId(remoteKons, prev.konsinyasi).sort((a, b) =>
          b.tanggalTitip.localeCompare(a.tanggalTitip)
        )
      : prev.konsinyasi;

  const budgeting = remoteBud.length > 0 ? mergeByTxId(remoteBud, prev.budgeting) : prev.budgeting;

  const tracking =
    remoteTrk.length > 0
      ? mergeByTxId(remoteTrk, prev.tracking).sort((a, b) => b.tanggal.localeCompare(a.tanggal))
      : prev.tracking;

  return {
    next: {
      ...prev,
      penjualan,
      konsinyasi,
      budgeting,
      tracking,
      settings: nextSettings,
    },
    counts: {
      penjualan: remoteSales.length,
      konsinyasi: remoteKons.length,
      budgeting: remoteBud.length,
      tracking: remoteTrk.length,
    },
  };
}

export const APPS_SCRIPT_TEMPLATE = `// Tempel ke Extensions > Apps Script pada Google Sheet "FINANCE JUSKU FIX BANGET"
// Deploy sebagai Web App: Execute as "Me", Who has access "Anyone"

const ALLOWED_SHEETS = ['Penjualan', 'Konsinyasi', 'Budgeting', 'Tracking', 'Referensi'];

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'getAll';
  if (action !== 'getAll') {
    return jsonOut({ ok: false, error: 'Action tidak dikenali' });
  }
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const data = {};
  ALLOWED_SHEETS.forEach((name) => {
    const sh = ss.getSheetByName(name);
    data[name] = sh ? sheetToObjects(sh) : [];
  });
  return jsonOut({ ok: true, data });
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) || '{}';
    const payload = JSON.parse(raw);
    const sheetName = payload.sheet;
    const row = payload.row || {};
    const action = payload.action || 'upsert';

    if (!ALLOWED_SHEETS.includes(sheetName)) {
      return jsonOut({ ok: false, error: 'Nama sheet tidak valid: ' + sheetName });
    }

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    let sh = ss.getSheetByName(sheetName);
    if (!sh) sh = ss.insertSheet(sheetName);

    const keys = Object.keys(row);
    if (sh.getLastRow() === 0) {
      sh.appendRow(keys);
    }

    const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0];
    const txIdIdx = headers.indexOf('txId');
    const values = headers.map((h) => (row[h] !== undefined ? row[h] : ''));

    // Anti-duplikasi berdasarkan txId
    if (txIdIdx !== -1 && row.txId && sh.getLastRow() > 1) {
      const ids = sh.getRange(2, txIdIdx + 1, sh.getLastRow() - 1, 1).getValues();
      for (let i = 0; i < ids.length; i++) {
        if (String(ids[i][0]) === String(row.txId)) {
          if (action === 'upsert') {
            sh.getRange(i + 2, 1, 1, headers.length).setValues([values]);
            return jsonOut({ ok: true, updated: true, txId: row.txId });
          }
          return jsonOut({ ok: true, duplicate: true, txId: row.txId });
        }
      }
    }

    sh.appendRow(values);
    return jsonOut({ ok: true, inserted: true, txId: row.txId || '' });
  } catch (err) {
    return jsonOut({ ok: false, error: String(err) });
  }
}

function sheetToObjects(sh) {
  const rows = sh.getDataRange().getValues();
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => String(h).trim());
  return rows.slice(1).filter((r) => r.some((c) => c !== '')).map((r) => {
    const obj = {};
    headers.forEach((h, i) => (obj[h] = r[i]));
    return obj;
  });
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}`;
