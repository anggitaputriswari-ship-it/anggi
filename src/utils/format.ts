export function formatRupiah(value: number): string {
  const num = Number.isFinite(value) ? Math.round(value) : 0;
  const sign = num < 0 ? '-' : '';
  const formatted = Math.abs(num).toLocaleString('id-ID');
  return `${sign}Rp ${formatted}`;
}

export function formatNumber(value: number): string {
  const num = Number.isFinite(value) ? value : 0;
  return num.toLocaleString('id-ID');
}

export function todayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function currentMonthIso(): string {
  return todayIso().slice(0, 7);
}

export function shiftDaysIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function nowTimeHm(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

const BULAN_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const BULAN_LONG = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const HARI_LONG = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function formatDateId(iso: string): string {
  if (!iso || iso.length < 10) return iso || '-';
  const [y, m, d] = iso.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return iso;
  return `${String(d).padStart(2, '0')} ${BULAN_SHORT[m - 1] ?? m} ${y}`;
}

export function formatFullDateId(date = new Date()): string {
  const dayName = HARI_LONG[date.getDay()] ?? '';
  const d = String(date.getDate()).padStart(2, '0');
  const m = BULAN_LONG[date.getMonth()] ?? '';
  const y = date.getFullYear();
  return `${dayName}, ${d} ${m} ${y}`;
}

export function getGreetingId(date = new Date()): string {
  const h = date.getHours();
  if (h >= 4 && h < 11) return 'Selamat Pagi';
  if (h >= 11 && h < 15) return 'Selamat Siang';
  if (h >= 15 && h < 19) return 'Selamat Sore';
  return 'Selamat Malam';
}

export function formatMonthId(ym: string): string {
  if (!ym || ym.length < 7) return ym || '-';
  const [y, m] = ym.slice(0, 7).split('-').map(Number);
  if (!y || !m) return ym;
  return `${BULAN_LONG[m - 1] ?? m} ${y}`;
}

export function formatDateTimeId(isoDateTime: string | null): string {
  if (!isoDateTime) return 'Belum pernah';
  const parsed = new Date(isoDateTime);
  if (Number.isNaN(parsed.getTime())) return isoDateTime;
  const d = String(parsed.getDate()).padStart(2, '0');
  const m = BULAN_SHORT[parsed.getMonth()] ?? '';
  const y = parsed.getFullYear();
  const hh = String(parsed.getHours()).padStart(2, '0');
  const mm = String(parsed.getMinutes()).padStart(2, '0');
  return `${d} ${m} ${y}, ${hh}:${mm}`;
}

export function generateTxId(prefix: 'JK' | 'KS' | 'BG' | 'TR' | 'ID'): string {
  const now = new Date();
  const stamp = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0'),
    String(now.getHours()).padStart(2, '0'),
    String(now.getMinutes()).padStart(2, '0'),
  ].join('');
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${prefix}-${stamp}-${rand}`;
}

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.className = 'fixed -left-[9999px] top-0 opacity-0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function triggerDownload(url: string, filename: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Resize and compress an uploaded card template image so it safely fits in localStorage
 * while staying sharp for PNG card downloads.
 */
export function compressImageFile(file: File, maxWidth = 1400): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const src = String(reader.result || '');
      const img = new Image();
      img.onerror = () => reject(new Error('File bukan gambar PNG/JPG yang valid.'));
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const width = Math.round(img.width * scale);
        const height = Math.round(img.height * scale);
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        const isPng = file.type === 'image/png';
        // Use JPEG for large photos to save localStorage space; preserve PNG for smaller graphics
        let output = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.9);
        if (output.length > 1_400_000) {
          output = canvas.toDataURL('image/jpeg', 0.82);
        }
        resolve(output);
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export function normalizeCustomerKey(name: string): string {
  return name.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function parsePositiveInt(raw: string | number, fallback = 0): number {
  const n = typeof raw === 'number' ? raw : Number(String(raw).replace(/[^\d]/g, ''));
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.floor(n);
}

export function addDaysToIso(iso: string, delta: number): string {
  const parts = iso.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return todayIso();
  const d = new Date(parts[0], parts[1] - 1, parts[2]);
  d.setDate(d.getDate() + delta);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

export function buildGoogleMapsUrl(location: string): string {
  const trimmed = location.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(trimmed)}`;
}

export function buildWhatsAppUrl(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  const normalized = digits.startsWith('0')
    ? `62${digits.slice(1)}`
    : digits.startsWith('62')
    ? digits
    : `62${digits}`;
  return `https://wa.me/${normalized}`;
}

export function splitLokasiKontak(combined: string): { lokasi: string; kontak: string } {
  if (!combined) return { lokasi: '', kontak: '' };
  if (combined.includes('·')) {
    const [a, ...rest] = combined.split('·');
    return { lokasi: a.trim(), kontak: rest.join('·').trim() };
  }
  return { lokasi: combined.trim(), kontak: '' };
}

