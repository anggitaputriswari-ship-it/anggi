import type { AppSettings, AppState, CardFieldKey, CardFieldLayout, ProductRef } from '../types';
import { currentMonthIso } from '../utils/format';

export const DEFAULT_MEMBER_FIELDS: Record<CardFieldKey, CardFieldLayout> = {
  nama: { x: 8, y: 55, fontSize: 54, color: '#FFFFFF', bold: true, align: 'left', visible: true },
  nomorId: { x: 8, y: 65, fontSize: 28, color: '#BBF7D0', bold: true, align: 'left', visible: true },
  noHp: { x: 8, y: 83, fontSize: 24, color: '#ECFDF5', bold: false, align: 'left', visible: true },
  tanggalGabung: { x: 92, y: 83, fontSize: 22, color: '#DCFCE7', bold: false, align: 'right', visible: true },
};

export const DEFAULT_RESELLER_FIELDS: Record<CardFieldKey, CardFieldLayout> = {
  nama: { x: 8, y: 55, fontSize: 54, color: '#FFFFFF', bold: true, align: 'left', visible: true },
  nomorId: { x: 8, y: 65, fontSize: 28, color: '#FDE68A', bold: true, align: 'left', visible: true },
  noHp: { x: 8, y: 83, fontSize: 24, color: '#FEF3C7', bold: false, align: 'left', visible: true },
  tanggalGabung: { x: 92, y: 83, fontSize: 22, color: '#FDE68A', bold: false, align: 'right', visible: true },
};

export const DEFAULT_BUDGET_CATEGORIES = [
  'Buah',
  'Gula',
  'Susu',
  'Kemasan',
  'Es / Operasional',
];

export const INFLOW_CATEGORIES = [
  'Penjualan Jus',
  'Pelunasan Piutang',
  'Setoran Konsinyasi',
  'Modal / Kas Awal',
  'Lainnya',
];

export const EXTRA_OUTFLOW_CATEGORIES = ['Transportasi', 'Promosi', 'Lainnya'];

export const DEFAULT_PRODUCTS: ProductRef[] = [
  {
    id: 'p-mangga',
    nama: 'Jus Mangga',
    imageUrl: '/src/assets/images/jus_mangga_bottle_1797666021270.jpg',
    accentHex: '#F59E0B',
    prices: {
      '100ml': { reguler: 6000, member: 5500, reseller: 4500 },
      '250ml': { reguler: 12000, member: 11000, reseller: 9000 },
    },
    hargaReguler: 12000,
    hargaMember: 11000,
    hargaReseller: 9000,
  },
  {
    id: 'p-alpukat',
    nama: 'Jus Alpukat',
    imageUrl: '/src/assets/images/jus_alpukat_bottle_1797666020938.jpg',
    accentHex: '#10B981',
    prices: {
      '100ml': { reguler: 7500, member: 7000, reseller: 5500 },
      '250ml': { reguler: 14000, member: 13000, reseller: 10500 },
    },
    hargaReguler: 14000,
    hargaMember: 13000,
    hargaReseller: 10500,
  },
  {
    id: 'p-jambu',
    nama: 'Jus Jambu',
    imageUrl: '/src/assets/images/jus_jambu_bottle_1797666022690.jpg',
    accentHex: '#F43F5E',
    prices: {
      '100ml': { reguler: 5500, member: 5000, reseller: 4000 },
      '250ml': { reguler: 10000, member: 9500, reseller: 8000 },
    },
    hargaReguler: 10000,
    hargaMember: 9500,
    hargaReseller: 8000,
  },
  {
    id: 'p-jeruk',
    nama: 'Jus Jeruk Peras',
    imageUrl: '/src/assets/images/jus_jeruk_bottle_1797666020608.jpg',
    accentHex: '#F97316',
    prices: {
      '100ml': { reguler: 6000, member: 5500, reseller: 4500 },
      '250ml': { reguler: 11000, member: 10000, reseller: 8500 },
    },
    hargaReguler: 11000,
    hargaMember: 10000,
    hargaReseller: 8500,
  },
  {
    id: 'p-naga',
    nama: 'Jus Buah Naga',
    imageUrl: '/src/assets/images/jus_naga_bottle_1797666022033.jpg',
    accentHex: '#A855F7',
    prices: {
      '100ml': { reguler: 6500, member: 6000, reseller: 4800 },
      '250ml': { reguler: 12000, member: 11000, reseller: 9000 },
    },
    hargaReguler: 12000,
    hargaMember: 11000,
    hargaReseller: 9000,
  },
  {
    id: 'p-stroberi',
    nama: 'Jus Stroberi',
    imageUrl: '/src/assets/images/jus_stroberi_bottle_1797666022777.jpg',
    accentHex: '#E11D48',
    prices: {
      '100ml': { reguler: 7000, member: 6500, reseller: 5000 },
      '250ml': { reguler: 13000, member: 12000, reseller: 9500 },
    },
    hargaReguler: 13000,
    hargaMember: 12000,
    hargaReseller: 9500,
  },
];

export function createDefaultSettings(): AppSettings {
  return {
    apiUrl: '',
    lastSync: null,
    brandName: 'JUSKU',
    brandTagline: 'Jus Buah Segar Alami · Tanpa Pengawet',
    brandAddress: 'Jl. Melati No. 18, Sukmajaya, Depok',
    brandPhone: '0812-9045-3321',
    receiptFooter: 'Simpan di kulkas. Terima kasih sudah minum sehat bersama JUSKU!',
    posSubtitle: 'Pantau penjualan botol segar dan catat pesanan POS hari ini.',
    paymentMethods: ['Tunai', 'QRIS', 'Transfer BCA', 'Transfer Mandiri', 'E-Wallet'],
    poinPerQty: 1,
    auth: {
      enabled: true,
      ownerName: 'Anggita',
      username: 'jusku',
      pin: 'jusku123',
    },
    budgetCategories: [...DEFAULT_BUDGET_CATEGORIES],
    produkList: structuredClone(DEFAULT_PRODUCTS),
    warungList: [],
    cards: {
      member: {
        templateDataUrl: null,
        fields: structuredClone(DEFAULT_MEMBER_FIELDS),
      },
      reseller: {
        templateDataUrl: null,
        fields: structuredClone(DEFAULT_RESELLER_FIELDS),
      },
    },
  };
}

export function createSeedState(): AppState {
  const month = currentMonthIso();
  const nowIso = new Date().toISOString();

  return {
    settings: createDefaultSettings(),
    pendingSyncQueue: [],
    penjualan: [],
    konsinyasi: [],
    budgeting: [
      {
        txId: 'BG-STARTER-01',
        periode: month,
        kategori: 'Buah',
        keterangan: 'Mangga, alpukat, jambu, jeruk, naga, stroberi',
        anggaran: 1200000,
        realisasiManual: 0,
        syncStatus: 'local',
        createdAt: nowIso,
      },
      {
        txId: 'BG-STARTER-02',
        periode: month,
        kategori: 'Kemasan',
        keterangan: 'Botol 100ml & 250ml, tutup segel, stiker',
        anggaran: 450000,
        realisasiManual: 0,
        syncStatus: 'local',
        createdAt: nowIso,
      },
    ],
    tracking: [],
  };
}
