import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AppSettings,
  AppState,
  BudgetRecord,
  CardKind,
  CardTemplateSettings,
  CashflowType,
  ConsignmentRecord,
  ConsignmentStatus,
  CustomerPointSummary,
  CustomerType,
  PaymentMethod,
  PaymentStatus,
  PendingSyncItem,
  SaleItem,
  SaleRecord,
  SheetName,
  SyncStatus,
  TabId,
  ToastMessage,
  TrackingRecord,
} from './types';
import { createDefaultSettings, createSeedState, DEFAULT_PRODUCTS } from './data/seed';
import {
  generateTxId,
  normalizeCustomerKey,
  nowTimeHm,
  splitLokasiKontak,
  todayIso,
} from './utils/format';
import {
  applySheetPayloadToState,
  budgetToSheetRow,
  consignmentToSheetRow,
  fetchAllFromSheet,
  isValidApiUrl,
  postRowToSheet,
  saleToSheetRow,
  trackingToSheetRow,
} from './utils/sync';
import { exportBackupJson, exportToExcel, parseBackupJson } from './utils/export';
import { Layout } from './components/Layout';
import { LoginView } from './components/LoginView';
import { ToastStack } from './components/Toast';
import { ReceiptModal } from './components/ReceiptModal';
import { PosView } from './components/PosView';
import { KonsinyasiView } from './components/KonsinyasiView';
import { BudgetingView } from './components/BudgetingView';
import { FinanceView } from './components/FinanceView';
import { PointsAndCardView } from './components/PointsAndCardView';
import { SettingsView } from './components/SettingsView';

const STORAGE_KEY = 'jusku_finance_state_v1';
const AUTH_SESSION_KEY = 'jusku_auth_session_v1';
const CLEAN_SLATE_KEY = 'jusku_clean_slate_v2';

const DEFAULT_DEMO_WARUNG_IDS = new Set([
  'w-bu-sri',
  'w-kantin-sehat',
  'w-kopi-teras',
  'w-minimart-raka',
]);

function loadInitialState(): AppState {
  const seed = createSeedState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      localStorage.setItem(CLEAN_SLATE_KEY, '1');
      return seed;
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    const defaults = createDefaultSettings();

    // One-time clean wipe: clears POS, konsinyasi, and cashbook transactions,
    // keeps exactly 2 starter budget items, and preserves user menus/photos/settings.
    const needsCleanWipe = localStorage.getItem(CLEAN_SLATE_KEY) !== '1';
    if (needsCleanWipe) {
      localStorage.setItem(CLEAN_SLATE_KEY, '1');
    }

    // Ensure products carry 100ml/250ml pricing tiers when upgrading from v1
    // (Do not require imageUrl on index 0 so users can remove a product's photo safely.)
    const hasModernProducts =
      Array.isArray(parsed.settings?.produkList) &&
      parsed.settings!.produkList.length > 0 &&
      Boolean(parsed.settings!.produkList[0].prices);

    const rawKons =
      !needsCleanWipe && Array.isArray(parsed.konsinyasi) ? parsed.konsinyasi : [];
    const migratedKons: ConsignmentRecord[] = rawKons.map((k) => {
      const legacy = splitLokasiKontak(k.lokasiKontak || '');
      const lokasi = k.lokasi?.trim() || legacy.lokasi;
      const kontak = k.kontak?.trim() || legacy.kontak;
      return {
        ...k,
        lokasi,
        kontak,
        lokasiKontak: k.lokasiKontak || [lokasi, kontak].filter(Boolean).join(' · '),
      };
    });

    const rawWarung = Array.isArray(parsed.settings?.warungList)
      ? parsed.settings!.warungList
      : [];
    const migratedWarung = rawWarung
      .filter((w) => !(needsCleanWipe && DEFAULT_DEMO_WARUNG_IDS.has(w.id)))
      .map((w) => {
        const legacy = splitLokasiKontak(w.lokasiKontak || '');
        const lokasi = w.lokasi?.trim() || legacy.lokasi;
        const kontak = w.kontak?.trim() || legacy.kontak;
        return {
          ...w,
          lokasi,
          kontak,
          lokasiKontak: w.lokasiKontak || [lokasi, kontak].filter(Boolean).join(' · '),
        };
      });

    return {
      penjualan: !needsCleanWipe && Array.isArray(parsed.penjualan) ? parsed.penjualan : [],
      konsinyasi: migratedKons,
      budgeting: needsCleanWipe
        ? seed.budgeting
        : Array.isArray(parsed.budgeting)
        ? parsed.budgeting
        : seed.budgeting,
      tracking: !needsCleanWipe && Array.isArray(parsed.tracking) ? parsed.tracking : [],
      pendingSyncQueue:
        !needsCleanWipe && Array.isArray(parsed.pendingSyncQueue)
          ? parsed.pendingSyncQueue
          : [],
      settings: {
        ...defaults,
        ...(parsed.settings || {}),
        posSubtitle:
          typeof parsed.settings?.posSubtitle === 'string'
            ? parsed.settings.posSubtitle
            : defaults.posSubtitle,
        paymentMethods:
          Array.isArray(parsed.settings?.paymentMethods) && parsed.settings!.paymentMethods.length > 0
            ? parsed.settings!.paymentMethods
            : defaults.paymentMethods,
        auth: {
          ...defaults.auth,
          ...(parsed.settings?.auth || {}),
        },
        warungList: migratedWarung,
        produkList: hasModernProducts ? parsed.settings!.produkList : structuredClone(DEFAULT_PRODUCTS),
        budgetCategories: Array.isArray(parsed.settings?.budgetCategories)
          ? parsed.settings.budgetCategories
          : defaults.budgetCategories,
        cards: {
          member: {
            ...defaults.cards.member,
            ...(parsed.settings?.cards?.member || {}),
            fields: {
              ...defaults.cards.member.fields,
              ...(parsed.settings?.cards?.member?.fields || {}),
            },
          },
          reseller: {
            ...defaults.cards.reseller,
            ...(parsed.settings?.cards?.reseller || {}),
            fields: {
              ...defaults.cards.reseller.fields,
              ...(parsed.settings?.cards?.reseller?.fields || {}),
            },
          },
        },
      },
    };
  } catch {
    return seed;
  }
}

function loadInitialUnlocked(authEnabled: boolean): boolean {
  if (!authEnabled) return true;
  try {
    return (
      localStorage.getItem(AUTH_SESSION_KEY) === '1' ||
      sessionStorage.getItem(AUTH_SESSION_KEY) === '1'
    );
  } catch {
    return false;
  }
}

export default function App() {
  const [state, setState] = useState<AppState>(loadInitialState);
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() =>
    loadInitialUnlocked(loadInitialState().settings.auth.enabled)
  );
  const [activeTab, setActiveTab] = useState<TabId>('pos');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [isSyncing, setIsSyncing] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [activeReceiptId, setActiveReceiptId] = useState<string | null>(null);

  const stateRef = useRef(state);
  stateRef.current = state;
  const syncingRef = useRef(false);

  const notify = useCallback((tone: ToastMessage['tone'], text: string) => {
    const id = `t-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    setToasts((prev) => [...prev.slice(-2), { id, tone, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      notify(
        'warning',
        'Penyimpanan browser hampir penuh. Gunakan gambar template kartu berukuran lebih kecil.'
      );
    }
  }, [state, notify]);

  const handleUnlock = (remember: boolean) => {
    try {
      if (remember) {
        localStorage.setItem(AUTH_SESSION_KEY, '1');
      } else {
        sessionStorage.setItem(AUTH_SESSION_KEY, '1');
      }
    } catch {
      // ignore storage errors
    }
    setIsUnlocked(true);
    setActiveTab('pos');
  };

  const handleLock = () => {
    try {
      localStorage.removeItem(AUTH_SESSION_KEY);
      sessionStorage.removeItem(AUTH_SESSION_KEY);
    } catch {
      // ignore
    }
    setIsUnlocked(false);
  };

  const markRecordSyncStatus = useCallback(
    (sheet: SheetName, txId: string, status: SyncStatus) => {
      setState((prev) => {
        if (sheet === 'Penjualan') {
          return {
            ...prev,
            penjualan: prev.penjualan.map((r) => (r.txId === txId ? { ...r, syncStatus: status } : r)),
          };
        }
        if (sheet === 'Konsinyasi') {
          return {
            ...prev,
            konsinyasi: prev.konsinyasi.map((r) =>
              r.txId === txId ? { ...r, syncStatus: status } : r
            ),
          };
        }
        if (sheet === 'Budgeting') {
          return {
            ...prev,
            budgeting: prev.budgeting.map((r) => (r.txId === txId ? { ...r, syncStatus: status } : r)),
          };
        }
        if (sheet === 'Tracking') {
          return {
            ...prev,
            tracking: prev.tracking.map((r) => (r.txId === txId ? { ...r, syncStatus: status } : r)),
          };
        }
        return prev;
      });
    },
    []
  );

  const enqueueSyncItem = useCallback(
    (
      sheet: SheetName,
      txId: string,
      row: Record<string, string | number | boolean>,
      action: 'append' | 'upsert' = 'upsert',
      lastError?: string
    ) => {
      setState((prev) => {
        const key = `${sheet}::${txId}`;
        const existing = prev.pendingSyncQueue.find((q) => `${q.sheet}::${q.txId}` === key);
        const entry: PendingSyncItem = {
          id: existing?.id ?? `q-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          txId,
          sheet,
          action,
          row,
          createdAt: existing?.createdAt ?? new Date().toISOString(),
          attempts: (existing?.attempts ?? 0) + (lastError ? 1 : 0),
          lastError,
        };
        const rest = prev.pendingSyncQueue.filter((q) => `${q.sheet}::${q.txId}` !== key);
        return { ...prev, pendingSyncQueue: [...rest, entry] };
      });
      markRecordSyncStatus(sheet, txId, 'pending');
    },
    [markRecordSyncStatus]
  );

  const dispatchRowToSheet = useCallback(
    async (
      sheet: SheetName,
      txId: string,
      row: Record<string, string | number | boolean>,
      action: 'append' | 'upsert' = 'upsert',
      silent = false
    ) => {
      const apiUrl = stateRef.current.settings.apiUrl.trim();
      if (!isValidApiUrl(apiUrl)) {
        markRecordSyncStatus(sheet, txId, 'local');
        return;
      }

      try {
        await postRowToSheet(apiUrl, { sheet, action, row });
        markRecordSyncStatus(sheet, txId, 'synced');
        setState((prev) => ({
          ...prev,
          pendingSyncQueue: prev.pendingSyncQueue.filter(
            (q) => !(q.sheet === sheet && q.txId === txId)
          ),
          settings: { ...prev.settings, lastSync: new Date().toISOString() },
        }));
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Gagal mengirim ke Google Sheet.';
        enqueueSyncItem(sheet, txId, row, action, msg);
        if (!silent) {
          notify('warning', `Data disimpan lokal & masuk antrean sync (${msg}).`);
        }
      }
    },
    [enqueueSyncItem, markRecordSyncStatus, notify]
  );

  const flushPendingQueue = useCallback(
    async (silent = false): Promise<{ sent: number; failed: number }> => {
      const apiUrl = stateRef.current.settings.apiUrl.trim();
      const queue = [...stateRef.current.pendingSyncQueue];
      if (!isValidApiUrl(apiUrl) || queue.length === 0) {
        return { sent: 0, failed: 0 };
      }
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        if (!silent) notify('warning', 'Perangkat masih offline. Antrean akan dikirim saat online.');
        return { sent: 0, failed: queue.length };
      }

      let sent = 0;
      let failed = 0;
      const remaining: PendingSyncItem[] = [];
      const syncedKeys = new Set<string>();

      for (const item of queue) {
        try {
          await postRowToSheet(apiUrl, {
            sheet: item.sheet,
            action: item.action,
            row: item.row,
          });
          sent += 1;
          syncedKeys.add(`${item.sheet}::${item.txId}`);
        } catch (err) {
          failed += 1;
          remaining.push({
            ...item,
            attempts: item.attempts + 1,
            lastError: err instanceof Error ? err.message : 'Gagal kirim',
          });
        }
      }

      setState((prev) => ({
        ...prev,
        pendingSyncQueue: remaining,
        penjualan: prev.penjualan.map((r) =>
          syncedKeys.has(`Penjualan::${r.txId}`) ? { ...r, syncStatus: 'synced' } : r
        ),
        konsinyasi: prev.konsinyasi.map((r) =>
          syncedKeys.has(`Konsinyasi::${r.txId}`) ? { ...r, syncStatus: 'synced' } : r
        ),
        budgeting: prev.budgeting.map((r) =>
          syncedKeys.has(`Budgeting::${r.txId}`) ? { ...r, syncStatus: 'synced' } : r
        ),
        tracking: prev.tracking.map((r) =>
          syncedKeys.has(`Tracking::${r.txId}`) ? { ...r, syncStatus: 'synced' } : r
        ),
        settings:
          sent > 0
            ? { ...prev.settings, lastSync: new Date().toISOString() }
            : prev.settings,
      }));

      if (!silent) {
        if (sent > 0 && failed === 0) {
          notify('success', `${sent} transaksi tertunda berhasil disinkronkan ke Sheet.`);
        } else if (sent > 0 && failed > 0) {
          notify('warning', `${sent} terkirim, ${failed} masih menunggu sync.`);
        } else if (failed > 0) {
          notify('error', `Gagal mengirim ${failed} transaksi. Cek koneksi atau URL Apps Script.`);
        }
      }
      return { sent, failed };
    },
    [notify]
  );

  const pullFromSheet = useCallback(
    async (urlOverride?: string, silent = false) => {
      const targetUrl = (urlOverride ?? stateRef.current.settings.apiUrl).trim();
      if (!isValidApiUrl(targetUrl)) {
        if (!silent) {
          notify('info', 'Masukkan API_URL Google Apps Script di menu Pengaturan terlebih dahulu.');
          setActiveTab('pengaturan');
        }
        return;
      }
      if (syncingRef.current) return;
      syncingRef.current = true;
      setIsSyncing(true);

      try {
        if (stateRef.current.pendingSyncQueue.length > 0 && !urlOverride) {
          await flushPendingQueue(true);
        }
        const raw = await fetchAllFromSheet(targetUrl);
        let summaryText = 'Sinkronisasi berhasil.';
        setState((prev) => {
          const { next, counts } = applySheetPayloadToState(raw, {
            ...prev,
            settings: { ...prev.settings, apiUrl: targetUrl },
          });
          summaryText = `Sync selesai: ${counts.penjualan} penjualan, ${counts.konsinyasi} konsinyasi, ${counts.budgeting} budget, ${counts.tracking} arus kas.`;
          return next;
        });
        if (!silent) notify('success', summaryText);
      } catch (err) {
        if (!silent) {
          notify('error', err instanceof Error ? err.message : 'Gagal terhubung ke Google Sheet.');
        }
      } finally {
        syncingRef.current = false;
        setIsSyncing(false);
      }
    },
    [flushPendingQueue, notify]
  );

  const handleSyncButton = useCallback(async () => {
    const apiUrl = stateRef.current.settings.apiUrl.trim();
    if (!isValidApiUrl(apiUrl)) {
      setActiveTab('pengaturan');
      notify('info', 'Atur API_URL Google Apps Script untuk mengaktifkan sinkronisasi.');
      return;
    }
    if (stateRef.current.pendingSyncQueue.length > 0) {
      setIsSyncing(true);
      await flushPendingQueue(false);
      setIsSyncing(false);
    }
    await pullFromSheet(undefined, false);
  }, [flushPendingQueue, notify, pullFromSheet]);

  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      if (stateRef.current.pendingSyncQueue.length > 0 && isValidApiUrl(stateRef.current.settings.apiUrl)) {
        notify('info', 'Kembali online. Mengirim ulang antrean sync...');
        setIsSyncing(true);
        flushPendingQueue(false).finally(() => setIsSyncing(false));
      }
    };
    const handleOffline = () => {
      setIsOnline(false);
      notify('warning', 'Koneksi terputus. Transaksi baru akan disimpan di antrean offline.');
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [flushPendingQueue, notify]);

  useEffect(() => {
    if (isValidApiUrl(stateRef.current.settings.apiUrl) && navigator.onLine) {
      pullFromSheet(undefined, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const customerPoints = useMemo<CustomerPointSummary[]>(() => {
    const map = new Map<string, CustomerPointSummary>();
    for (const s of state.penjualan) {
      if (s.tipePelanggan === 'Reguler') continue;
      const key = normalizeCustomerKey(s.namaPelanggan);
      if (!key) continue;
      const prev = map.get(key);
      if (!prev) {
        map.set(key, {
          key,
          nama: s.namaPelanggan.trim(),
          tipe: s.tipePelanggan,
          totalTransaksi: 1,
          totalBotol: s.totalQty,
          totalBelanja: s.totalHarga,
          totalPoin: s.poin,
          terakhirBelanja: s.tanggal,
        });
      } else {
        prev.totalTransaksi += 1;
        prev.totalBotol += s.totalQty;
        prev.totalBelanja += s.totalHarga;
        prev.totalPoin += s.poin;
        if (s.tanggal > prev.terakhirBelanja) {
          prev.terakhirBelanja = s.tanggal;
          prev.tipe = s.tipePelanggan;
        }
      }
    }
    return Array.from(map.values()).sort((a, b) => b.totalPoin - a.totalPoin);
  }, [state.penjualan]);

  const activeReceipt = useMemo(
    () => state.penjualan.find((s) => s.txId === activeReceiptId) ?? null,
    [state.penjualan, activeReceiptId]
  );

  const activeReceiptTotalPoints = useMemo(() => {
    if (!activeReceipt || activeReceipt.tipePelanggan === 'Reguler') return 0;
    const key = normalizeCustomerKey(activeReceipt.namaPelanggan);
    return customerPoints.find((c) => c.key === key)?.totalPoin ?? activeReceipt.poin;
  }, [activeReceipt, customerPoints]);

  const localUnsyncedCount = useMemo(() => {
    return (
      state.penjualan.filter((r) => r.syncStatus === 'local').length +
      state.konsinyasi.filter((r) => r.syncStatus === 'local').length +
      state.budgeting.filter((r) => r.syncStatus === 'local').length +
      state.tracking.filter((r) => r.syncStatus === 'local').length
    );
  }, [state]);

  // --- CRUD Handlers ---
  const handleCreateSale = (payload: {
    tanggal: string;
    namaPelanggan: string;
    tipePelanggan: CustomerType;
    items: SaleItem[];
    statusBayar: PaymentStatus;
    metodeBayar: PaymentMethod;
    catatan: string;
  }) => {
    const txId = generateTxId('JK');
    const totalQty = payload.items.reduce((s, i) => s + i.qty, 0);
    const totalHarga = payload.items.reduce((s, i) => s + i.qty * i.hargaSatuan, 0);
    const kasMasuk = payload.statusBayar === 'Lunas' ? totalHarga : 0;
    const piutang = payload.statusBayar === 'Piutang' ? totalHarga : 0;
    const poin =
      payload.tipePelanggan === 'Reguler' ? 0 : totalQty * state.settings.poinPerQty;
    const nowIso = new Date().toISOString();

    const record: SaleRecord = {
      txId,
      tanggal: payload.tanggal,
      jam: nowTimeHm(),
      namaPelanggan: payload.namaPelanggan,
      tipePelanggan: payload.tipePelanggan,
      items: payload.items,
      totalQty,
      totalHarga,
      statusBayar: payload.statusBayar,
      metodeBayar: payload.metodeBayar,
      kasMasuk,
      piutang,
      poin,
      catatan: payload.catatan,
      syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
      createdAt: nowIso,
    };

    let linkedTracking: TrackingRecord | null = null;
    if (payload.statusBayar === 'Lunas' && totalHarga > 0) {
      linkedTracking = {
        txId: generateTxId('TR'),
        tanggal: payload.tanggal,
        tipe: 'Inflow',
        kategori: 'Penjualan Jus',
        nominal: totalHarga,
        metodeBayar: payload.metodeBayar,
        keterangan: `Penjualan ${payload.namaPelanggan} (${totalQty} btl)`,
        refTxId: txId,
        syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
        createdAt: nowIso,
      };
    }

    setState((prev) => ({
      ...prev,
      penjualan: [record, ...prev.penjualan],
      tracking: linkedTracking ? [linkedTracking, ...prev.tracking] : prev.tracking,
    }));

    setActiveReceiptId(txId);
    notify('success', `Pesanan ${txId} tersimpan.`);

    void dispatchRowToSheet('Penjualan', txId, saleToSheetRow(record), 'upsert', false);
    if (linkedTracking) {
      void dispatchRowToSheet(
        'Tracking',
        linkedTracking.txId,
        trackingToSheetRow(linkedTracking),
        'upsert',
        true
      );
    }
  };

  const handleSettleSale = (txId: string, metode: PaymentMethod) => {
    const target = state.penjualan.find((s) => s.txId === txId);
    if (!target || target.statusBayar === 'Lunas') return;

    const updated: SaleRecord = {
      ...target,
      statusBayar: 'Lunas',
      metodeBayar: metode,
      kasMasuk: target.totalHarga,
      piutang: 0,
      syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
    };

    const inflow: TrackingRecord = {
      txId: generateTxId('TR'),
      tanggal: todayIso(),
      tipe: 'Inflow',
      kategori: 'Pelunasan Piutang',
      nominal: target.totalHarga,
      metodeBayar: metode,
      keterangan: `Pelunasan ${target.namaPelanggan} (${target.txId})`,
      refTxId: target.txId,
      syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
      createdAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      penjualan: prev.penjualan.map((s) => (s.txId === txId ? updated : s)),
      tracking: [inflow, ...prev.tracking],
    }));

    notify('success', `Piutang ${target.namaPelanggan} ditandai Lunas.`);
    void dispatchRowToSheet('Penjualan', updated.txId, saleToSheetRow(updated), 'upsert', false);
    void dispatchRowToSheet('Tracking', inflow.txId, trackingToSheetRow(inflow), 'upsert', true);
  };

  const handleUpdateSale = (
    txId: string,
    patch: {
      statusBayar: PaymentStatus;
      metodeBayar: PaymentMethod;
      catatan: string;
    }
  ) => {
    const target = state.penjualan.find((s) => s.txId === txId);
    if (!target) return;

    const updated: SaleRecord = {
      ...target,
      statusBayar: patch.statusBayar,
      metodeBayar: patch.statusBayar === 'Piutang' ? 'Tempo' : patch.metodeBayar,
      catatan: patch.catatan,
      kasMasuk: patch.statusBayar === 'Lunas' ? target.totalHarga : 0,
      piutang: patch.statusBayar === 'Piutang' ? target.totalHarga : 0,
      syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
    };

    const existingTracking = state.tracking.find((t) => t.refTxId === txId);
    let newTrackingToSync: TrackingRecord | null = null;
    if (patch.statusBayar === 'Lunas' && updated.totalHarga > 0) {
      if (existingTracking) {
        newTrackingToSync = {
          ...existingTracking,
          metodeBayar: updated.metodeBayar,
          nominal: updated.totalHarga,
          syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
        };
      } else {
        newTrackingToSync = {
          txId: generateTxId('TR'),
          tanggal: updated.tanggal,
          tipe: 'Inflow',
          kategori: 'Penjualan Jus',
          nominal: updated.totalHarga,
          metodeBayar: updated.metodeBayar,
          keterangan: `Penjualan ${updated.namaPelanggan} (${updated.totalQty} btl)`,
          refTxId: txId,
          syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
          createdAt: new Date().toISOString(),
        };
      }
    }

    setState((prev) => {
      let nextTracking = prev.tracking;
      if (patch.statusBayar === 'Lunas' && newTrackingToSync) {
        const hasExisting = prev.tracking.some((t) => t.refTxId === txId);
        nextTracking = hasExisting
          ? prev.tracking.map((t) => (t.refTxId === txId ? newTrackingToSync! : t))
          : [newTrackingToSync, ...prev.tracking];
      } else if (patch.statusBayar === 'Piutang') {
        nextTracking = prev.tracking.filter((t) => t.refTxId !== txId);
      }

      return {
        ...prev,
        penjualan: prev.penjualan.map((s) => (s.txId === txId ? updated : s)),
        tracking: nextTracking,
      };
    });

    notify('success', `Pembayaran & catatan ${updated.namaPelanggan} diperbarui.`);
    void dispatchRowToSheet('Penjualan', updated.txId, saleToSheetRow(updated), 'upsert', false);
    if (newTrackingToSync) {
      void dispatchRowToSheet(
        'Tracking',
        newTrackingToSync.txId,
        trackingToSheetRow(newTrackingToSync),
        'upsert',
        true
      );
    }
  };

  const handleDeleteSale = (txId: string) => {
    setState((prev) => ({
      ...prev,
      penjualan: prev.penjualan.filter((s) => s.txId !== txId),
      tracking: prev.tracking.filter((t) => t.refTxId !== txId),
      pendingSyncQueue: prev.pendingSyncQueue.filter((q) => q.txId !== txId),
    }));
    notify('info', `Transaksi ${txId} dihapus dari perangkat.`);
  };

  const handleCreateConsignment = (payload: {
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
  }) => {
    const txId = generateTxId('KS');
    const totalTagihan = payload.jumlahTerjual * payload.hargaSetoran;
    const belumDisetor = payload.statusSetoran === 'Lunas Setor' ? 0 : totalTagihan;
    const nowIso = new Date().toISOString();
    const lokasiKontak = [payload.lokasi, payload.kontak].filter(Boolean).join(' · ');

    const record: ConsignmentRecord = {
      txId,
      ...payload,
      lokasiKontak,
      totalTagihan,
      belumDisetor,
      syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
      createdAt: nowIso,
    };

    let inflow: TrackingRecord | null = null;
    if (payload.statusSetoran === 'Lunas Setor' && totalTagihan > 0) {
      inflow = {
        txId: generateTxId('TR'),
        tanggal: payload.tanggalTitip,
        tipe: 'Inflow',
        kategori: 'Setoran Konsinyasi',
        nominal: totalTagihan,
        metodeBayar: state.settings.paymentMethods[0] ?? 'Tunai',
        keterangan: `Setoran ${payload.namaWarung} (${payload.jumlahTerjual} btl)`,
        refTxId: txId,
        syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
        createdAt: nowIso,
      };
    }

    setState((prev) => ({
      ...prev,
      konsinyasi: [record, ...prev.konsinyasi],
      tracking: inflow ? [inflow, ...prev.tracking] : prev.tracking,
    }));

    notify('success', `Titipan ${payload.namaWarung} tersimpan.`);
    void dispatchRowToSheet('Konsinyasi', txId, consignmentToSheetRow(record), 'upsert', false);
    if (inflow) {
      void dispatchRowToSheet('Tracking', inflow.txId, trackingToSheetRow(inflow), 'upsert', true);
    }
  };

  const handleUpdateConsignment = (
    txId: string,
    patch: {
      lokasi: string;
      kontak: string;
      jumlahTerjual: number;
      jumlahRetur: number;
      statusSetoran: ConsignmentStatus;
      catatan: string;
    },
    metodeSetor: PaymentMethod = state.settings.paymentMethods[0] ?? 'Tunai'
  ) => {
    const target = state.konsinyasi.find((c) => c.txId === txId);
    if (!target) return;

    const totalTagihan = patch.jumlahTerjual * target.hargaSetoran;
    const belumDisetor = patch.statusSetoran === 'Lunas Setor' ? 0 : totalTagihan;
    const lokasiKontak = [patch.lokasi, patch.kontak].filter(Boolean).join(' · ');
    const updated: ConsignmentRecord = {
      ...target,
      ...patch,
      lokasiKontak,
      totalTagihan,
      belumDisetor,
      syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
    };

    const newlySettled =
      target.statusSetoran !== 'Lunas Setor' &&
      patch.statusSetoran === 'Lunas Setor' &&
      totalTagihan > 0;

    let inflow: TrackingRecord | null = null;
    if (newlySettled) {
      inflow = {
        txId: generateTxId('TR'),
        tanggal: todayIso(),
        tipe: 'Inflow',
        kategori: 'Setoran Konsinyasi',
        nominal: totalTagihan,
        metodeBayar: metodeSetor,
        keterangan: `Setoran ${target.namaWarung} (${patch.jumlahTerjual} btl)`,
        refTxId: txId,
        syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
        createdAt: new Date().toISOString(),
      };
    }

    setState((prev) => ({
      ...prev,
      konsinyasi: prev.konsinyasi.map((c) => (c.txId === txId ? updated : c)),
      tracking: inflow ? [inflow, ...prev.tracking] : prev.tracking,
    }));

    notify(
      'success',
      newlySettled
        ? `Setoran ${target.namaWarung} Lunas & dicatat ke Inflow.`
        : `Data ${target.namaWarung} diperbarui.`
    );
    void dispatchRowToSheet('Konsinyasi', txId, consignmentToSheetRow(updated), 'upsert', false);
    if (inflow) {
      void dispatchRowToSheet('Tracking', inflow.txId, trackingToSheetRow(inflow), 'upsert', true);
    }
  };

  const handleDeleteConsignment = (txId: string) => {
    setState((prev) => ({
      ...prev,
      konsinyasi: prev.konsinyasi.filter((c) => c.txId !== txId),
      pendingSyncQueue: prev.pendingSyncQueue.filter((q) => q.txId !== txId),
    }));
    notify('info', 'Catatan konsinyasi dihapus.');
  };

  const handleCreateBudget = (payload: {
    periode: string;
    kategori: string;
    keterangan: string;
    anggaran: number;
  }) => {
    const txId = generateTxId('BG');
    const record: BudgetRecord = {
      txId,
      periode: payload.periode,
      kategori: payload.kategori,
      keterangan: payload.keterangan,
      anggaran: payload.anggaran,
      realisasiManual: 0,
      syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
      createdAt: new Date().toISOString(),
    };

    setState((prev) => {
      const cats = prev.settings.budgetCategories.includes(payload.kategori)
        ? prev.settings.budgetCategories
        : [...prev.settings.budgetCategories, payload.kategori];
      return {
        ...prev,
        budgeting: [record, ...prev.budgeting],
        settings: { ...prev.settings, budgetCategories: cats },
      };
    });

    notify('success', `Pos budget ${payload.kategori} tersimpan.`);
    void dispatchRowToSheet('Budgeting', txId, budgetToSheetRow(record), 'upsert', false);
  };

  const handleUpdateBudget = (txId: string, patch: { anggaran: number; keterangan: string }) => {
    const target = state.budgeting.find((b) => b.txId === txId);
    if (!target) return;
    const updated: BudgetRecord = {
      ...target,
      ...patch,
      syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
    };
    setState((prev) => ({
      ...prev,
      budgeting: prev.budgeting.map((b) => (b.txId === txId ? updated : b)),
    }));
    notify('success', `Budget ${target.kategori} diperbarui.`);
    void dispatchRowToSheet('Budgeting', txId, budgetToSheetRow(updated), 'upsert', false);
  };

  const handleDeleteBudget = (txId: string) => {
    setState((prev) => ({
      ...prev,
      budgeting: prev.budgeting.filter((b) => b.txId !== txId),
      pendingSyncQueue: prev.pendingSyncQueue.filter((q) => q.txId !== txId),
    }));
    notify('info', 'Pos budget dihapus.');
  };

  const handleCreateTracking = (payload: {
    tanggal: string;
    tipe: CashflowType;
    kategori: string;
    nominal: number;
    metodeBayar: PaymentMethod;
    keterangan: string;
    budgetTxId?: string;
  }) => {
    const txId = generateTxId('TR');
    const record: TrackingRecord = {
      txId,
      tanggal: payload.tanggal,
      tipe: payload.tipe,
      kategori: payload.kategori,
      nominal: payload.nominal,
      metodeBayar: payload.metodeBayar,
      keterangan: payload.keterangan,
      budgetTxId: payload.budgetTxId,
      syncStatus: isValidApiUrl(state.settings.apiUrl) ? 'pending' : 'local',
      createdAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      tracking: [record, ...prev.tracking],
    }));
    notify('success', `${payload.tipe} (${payload.kategori}) tersimpan.`);
    void dispatchRowToSheet('Tracking', txId, trackingToSheetRow(record), 'upsert', false);
  };

  const handleDeleteTracking = (txId: string) => {
    setState((prev) => ({
      ...prev,
      tracking: prev.tracking.filter((t) => t.txId !== txId),
      pendingSyncQueue: prev.pendingSyncQueue.filter((q) => q.txId !== txId),
    }));
    notify('info', 'Mutasi kas dihapus.');
  };

  const handleSaveSettings = (patch: Partial<AppSettings>) => {
    setState((prev) => ({
      ...prev,
      settings: { ...prev.settings, ...patch },
    }));
  };

  const handleUpdateCardSettings = (kind: CardKind, next: CardTemplateSettings) => {
    setState((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        cards: { ...prev.settings.cards, [kind]: next },
      },
    }));
  };

  const handleQueueAllLocal = async () => {
    const items: PendingSyncItem[] = [];
    const now = new Date().toISOString();
    const push = (sheet: SheetName, txId: string, row: Record<string, string | number>) => {
      items.push({
        id: `q-${sheet}-${txId}`,
        txId,
        sheet,
        action: 'upsert',
        row,
        createdAt: now,
        attempts: 0,
      });
    };

    state.penjualan
      .filter((r) => r.syncStatus === 'local')
      .forEach((r) => push('Penjualan', r.txId, saleToSheetRow(r)));
    state.konsinyasi
      .filter((r) => r.syncStatus === 'local')
      .forEach((r) => push('Konsinyasi', r.txId, consignmentToSheetRow(r)));
    state.budgeting
      .filter((r) => r.syncStatus === 'local')
      .forEach((r) => push('Budgeting', r.txId, budgetToSheetRow(r)));
    state.tracking
      .filter((r) => r.syncStatus === 'local')
      .forEach((r) => push('Tracking', r.txId, trackingToSheetRow(r)));

    if (items.length === 0) return;

    const map = new Map<string, PendingSyncItem>();
    stateRef.current.pendingSyncQueue.forEach((q) => map.set(`${q.sheet}::${q.txId}`, q));
    items.forEach((q) => map.set(`${q.sheet}::${q.txId}`, q));
    const mergedQueue = Array.from(map.values());
    stateRef.current = { ...stateRef.current, pendingSyncQueue: mergedQueue };
    setState((prev) => ({ ...prev, pendingSyncQueue: mergedQueue }));

    notify('info', `Mengirim ${items.length} data lokal ke Google Sheet...`);
    setIsSyncing(true);
    await flushPendingQueue(false);
    setIsSyncing(false);
  };

  const handleExportExcel = () => {
    try {
      const filename = exportToExcel(state);
      notify('success', `File Excel ${filename} berhasil diunduh.`);
    } catch {
      notify('error', 'Gagal membuat file Excel.');
    }
  };

  const handleExportJson = () => {
    try {
      const filename = exportBackupJson(state);
      notify('success', `Backup ${filename} berhasil diunduh.`);
    } catch {
      notify('error', 'Gagal membuat file backup JSON.');
    }
  };

  const handleRestoreJson = (rawText: string) => {
    try {
      const restored = parseBackupJson(rawText, createSeedState());
      setState(restored);
      notify('success', 'Data backup berhasil dipulihkan.');
    } catch (err) {
      notify('error', err instanceof Error ? err.message : 'File backup JSON tidak valid.');
    }
  };

  const handleResetSeed = () => {
    setState((prev) => ({
      ...prev,
      penjualan: [],
      konsinyasi: [],
      budgeting: [],
      tracking: [],
      pendingSyncQueue: [],
      settings: {
        ...prev.settings,
        warungList: [],
      },
    }));
    notify('info', 'Semua transaksi berhasil dikosongkan. Menu & pengaturan tetap aman.');
  };

  if (state.settings.auth.enabled && !isUnlocked) {
    return (
      <>
        <LoginView
          brandName={state.settings.brandName}
          auth={state.settings.auth}
          onUnlock={handleUnlock}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <>
      <Layout
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        brandName={state.settings.brandName}
        pendingCount={state.pendingSyncQueue.length}
        isOnline={isOnline}
        isSyncing={isSyncing}
        hasApiUrl={isValidApiUrl(state.settings.apiUrl)}
        authEnabled={state.settings.auth.enabled}
        onSyncNow={handleSyncButton}
        onLock={handleLock}
      >
        {activeTab === 'pos' && (
          <PosView
            sales={state.penjualan}
            settings={state.settings}
            customerPoints={customerPoints}
            onCreateSale={handleCreateSale}
            onUpdateSale={handleUpdateSale}
            onSettleSale={handleSettleSale}
            onDeleteSale={handleDeleteSale}
            onOpenReceipt={(sale) => setActiveReceiptId(sale.txId)}
            onUpdateProducts={(next) => handleSaveSettings({ produkList: next })}
            onNotify={notify}
          />
        )}

        {activeTab === 'konsinyasi' && (
          <KonsinyasiView
            records={state.konsinyasi}
            warungList={state.settings.warungList}
            paymentMethods={state.settings.paymentMethods}
            onCreate={handleCreateConsignment}
            onUpdate={handleUpdateConsignment}
            onDelete={handleDeleteConsignment}
          />
        )}

        {activeTab === 'budgeting' && (
          <BudgetingView
            budgets={state.budgeting}
            tracking={state.tracking}
            categories={state.settings.budgetCategories}
            paymentMethods={state.settings.paymentMethods}
            onCreateBudget={handleCreateBudget}
            onUpdateBudget={handleUpdateBudget}
            onDeleteBudget={handleDeleteBudget}
            onLogExpense={(p) =>
              handleCreateTracking({
                tanggal: p.tanggal,
                tipe: 'Outflow',
                kategori: p.kategori,
                nominal: p.nominal,
                metodeBayar: p.metodeBayar,
                keterangan: p.keterangan,
                budgetTxId: p.budgetTxId,
              })
            }
          />
        )}

        {activeTab === 'finance' && (
          <FinanceView
            tracking={state.tracking}
            sales={state.penjualan}
            konsinyasi={state.konsinyasi}
            budgetCategories={state.settings.budgetCategories}
            paymentMethods={state.settings.paymentMethods}
            onCreateTracking={handleCreateTracking}
            onDeleteTracking={handleDeleteTracking}
          />
        )}

        {activeTab === 'kartu' && (
          <PointsAndCardView
            brandName={state.settings.brandName}
            cards={state.settings.cards}
            customerPoints={customerPoints}
            onUpdateCardSettings={handleUpdateCardSettings}
            onNotify={notify}
          />
        )}

        {activeTab === 'pengaturan' && (
          <SettingsView
            settings={state.settings}
            pendingQueue={state.pendingSyncQueue}
            localUnsyncedCount={localUnsyncedCount}
            isOnline={isOnline}
            isSyncing={isSyncing}
            onSaveSettings={handleSaveSettings}
            onTestAndPull={(url) => void pullFromSheet(url, false)}
            onRetryQueue={async () => {
              setIsSyncing(true);
              await flushPendingQueue(false);
              setIsSyncing(false);
            }}
            onClearQueue={() => {
              setState((prev) => ({
                ...prev,
                pendingSyncQueue: [],
                penjualan: prev.penjualan.map((r) =>
                  r.syncStatus === 'pending' ? { ...r, syncStatus: 'local' } : r
                ),
                konsinyasi: prev.konsinyasi.map((r) =>
                  r.syncStatus === 'pending' ? { ...r, syncStatus: 'local' } : r
                ),
                budgeting: prev.budgeting.map((r) =>
                  r.syncStatus === 'pending' ? { ...r, syncStatus: 'local' } : r
                ),
                tracking: prev.tracking.map((r) =>
                  r.syncStatus === 'pending' ? { ...r, syncStatus: 'local' } : r
                ),
              }));
              notify('info', 'Antrean offline dikosongkan.');
            }}
            onQueueAllLocal={handleQueueAllLocal}
            onExportExcel={handleExportExcel}
            onExportJson={handleExportJson}
            onRestoreJson={handleRestoreJson}
            onResetSeed={handleResetSeed}
            onLock={handleLock}
            onNotify={notify}
          />
        )}
      </Layout>

      <ReceiptModal
        sale={activeReceipt}
        settings={state.settings}
        totalCustomerPoints={activeReceiptTotalPoints}
        onClose={() => setActiveReceiptId(null)}
        onNotify={notify}
      />

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}
