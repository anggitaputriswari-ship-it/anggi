export type TabId =
  | 'pos'
  | 'konsinyasi'
  | 'budgeting'
  | 'finance'
  | 'kartu'
  | 'pengaturan';

export type BottleSize = '100ml' | '250ml';
export type CustomerType = 'Reguler' | 'Member' | 'Reseller';
export type PaymentStatus = 'Lunas' | 'Piutang';
export type PaymentMethod =
  | 'Tunai'
  | 'QRIS'
  | 'Transfer BCA'
  | 'Transfer Mandiri'
  | 'E-Wallet'
  | 'Tempo'
  | (string & {});

export type ConsignmentStatus = 'Belum Setor' | 'Lunas Setor';
export type CashflowType = 'Inflow' | 'Outflow';
export type SyncStatus = 'synced' | 'pending' | 'local';
export type SheetName = 'Penjualan' | 'Konsinyasi' | 'Budgeting' | 'Tracking' | 'Referensi';

export interface SaleItem {
  id: string;
  varian: string;
  qty: number;
  hargaSatuan: number;
  ukuran?: BottleSize;
}

export interface SaleRecord {
  txId: string;
  tanggal: string; // YYYY-MM-DD
  jam: string; // HH:mm
  namaPelanggan: string;
  tipePelanggan: CustomerType;
  items: SaleItem[];
  totalQty: number;
  totalHarga: number;
  statusBayar: PaymentStatus;
  metodeBayar: PaymentMethod;
  kasMasuk: number;
  piutang: number;
  poin: number;
  catatan?: string;
  syncStatus: SyncStatus;
  createdAt: string;
}

export interface ConsignmentRecord {
  txId: string;
  namaWarung: string;
  lokasi: string;
  kontak: string;
  /** @deprecated kept for backward compatibility with older exports */
  lokasiKontak: string;
  tanggalTitip: string; // YYYY-MM-DD
  jumlahDititip: number;
  jumlahTerjual: number;
  jumlahRetur: number;
  hargaSetoran: number;
  totalTagihan: number;
  belumDisetor: number;
  statusSetoran: ConsignmentStatus;
  catatan?: string;
  syncStatus: SyncStatus;
  createdAt: string;
}

export interface BudgetRecord {
  txId: string;
  periode: string; // YYYY-MM
  kategori: string;
  keterangan: string;
  anggaran: number;
  realisasiManual: number;
  syncStatus: SyncStatus;
  createdAt: string;
}

export interface TrackingRecord {
  txId: string;
  tanggal: string; // YYYY-MM-DD
  tipe: CashflowType;
  kategori: string;
  nominal: number;
  metodeBayar: PaymentMethod;
  keterangan: string;
  refTxId?: string;
  budgetTxId?: string;
  syncStatus: SyncStatus;
  createdAt: string;
}

export interface WarungRef {
  id: string;
  nama: string;
  lokasi: string;
  kontak: string;
  lokasiKontak: string;
  hargaSetoranDefault: number;
}

export interface ProductPriceTier {
  reguler: number;
  member: number;
  reseller: number;
}

export interface ProductRef {
  id: string;
  nama: string;
  imageUrl?: string;
  /** Optional photo overrides per bottle size (100ml vs 250ml) */
  images?: Partial<Record<BottleSize, string>>;
  /** Optional availability per bottle size; false or price <= 0 hides from POS */
  availableSizes?: Partial<Record<BottleSize, boolean>>;
  accentHex?: string;
  prices: Record<BottleSize, ProductPriceTier>;
  // Backward-compatible legacy fields from v1
  hargaReguler: number;
  hargaMember: number;
  hargaReseller: number;
}

export type CardKind = 'member' | 'reseller';
export type CardFieldKey = 'nama' | 'nomorId' | 'noHp' | 'tanggalGabung';

export interface CardFieldLayout {
  x: number;
  y: number;
  fontSize: number;
  color: string;
  bold: boolean;
  align: 'left' | 'center' | 'right';
  visible: boolean;
}

export interface CardTemplateSettings {
  templateDataUrl: string | null;
  fields: Record<CardFieldKey, CardFieldLayout>;
}

export interface AuthConfig {
  enabled: boolean;
  ownerName: string;
  username: string;
  pin: string; // stored locally for offline static lock screen
}

export interface AppSettings {
  apiUrl: string;
  lastSync: string | null;
  brandName: string;
  brandTagline: string;
  brandAddress: string;
  brandPhone: string;
  receiptFooter: string;
  posSubtitle: string;
  paymentMethods: string[];
  poinPerQty: number;
  auth: AuthConfig;
  warungList: WarungRef[];
  produkList: ProductRef[];
  budgetCategories: string[];
  cards: Record<CardKind, CardTemplateSettings>;
}

export interface PendingSyncItem {
  id: string;
  txId: string;
  sheet: SheetName;
  action: 'append' | 'upsert';
  row: Record<string, string | number | boolean>;
  createdAt: string;
  attempts: number;
  lastError?: string;
}

export interface AppState {
  penjualan: SaleRecord[];
  konsinyasi: ConsignmentRecord[];
  budgeting: BudgetRecord[];
  tracking: TrackingRecord[];
  settings: AppSettings;
  pendingSyncQueue: PendingSyncItem[];
}

export interface CustomerPointSummary {
  key: string;
  nama: string;
  tipe: 'Member' | 'Reseller';
  totalTransaksi: number;
  totalBotol: number;
  totalBelanja: number;
  totalPoin: number;
  terakhirBelanja: string;
}

export interface ToastMessage {
  id: string;
  tone: 'success' | 'info' | 'warning' | 'error';
  text: string;
}
