import type { CardFieldKey, CardFieldLayout, CardKind } from '../types';
import { formatDateId } from './format';

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 756;

export interface CardValues {
  nama: string;
  nomorId: string;
  noHp: string;
  tanggalGabung: string;
}

export interface FieldBounds {
  key: CardFieldKey;
  x: number;
  y: number;
  w: number;
  h: number;
}

export const CARD_FIELD_LABELS: Record<CardFieldKey, string> = {
  nama: 'Nama',
  nomorId: 'ID Kartu',
  noHp: 'No. HP',
  tanggalGabung: 'Tgl Gabung',
};

function drawDefaultArtwork(
  ctx: CanvasRenderingContext2D,
  kind: CardKind,
  brandName: string,
  logoImage?: HTMLImageElement | null
) {
  const w = CARD_WIDTH;
  const h = CARD_HEIGHT;

  if (kind === 'member') {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#0F3D24');
    grad.addColorStop(0.55, '#156A36');
    grad.addColorStop(1, '#1E8744');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle botanical layered arcs on the right side
    ctx.save();
    ctx.fillStyle = 'rgba(134, 239, 172, 0.14)';
    ctx.beginPath();
    ctx.arc(w * 0.92, h * 0.18, 390, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(220, 252, 231, 0.1)';
    ctx.beginPath();
    ctx.arc(w * 0.78, h * 0.02, 250, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(187, 247, 208, 0.22)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.9, h * 0.22, 460, 0, Math.PI * 2);
    ctx.stroke();

    // Minimalist fresh citrus slice accent
    ctx.save();
    ctx.translate(w - 170, 170);
    ctx.strokeStyle = 'rgba(220, 252, 231, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 0, 58, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 10, Math.sin(a) * 10);
      ctx.lineTo(Math.cos(a) * 58, Math.sin(a) * 58);
      ctx.stroke();
    }
    ctx.restore();

    // Bottom subtle strip
    ctx.fillStyle = 'rgba(7, 30, 17, 0.28)';
    ctx.fillRect(0, h - 190, w, 190);
    ctx.strokeStyle = 'rgba(187, 247, 208, 0.2)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, h - 190);
    ctx.lineTo(w - 96, h - 190);
    ctx.stroke();
    ctx.restore();

    // Brand mark & card heading
    drawLogoEmblem(ctx, 96, 86, '#4ADE80', '#FFFFFF', logoImage);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 48px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText((brandName || 'JUSKU').toUpperCase(), 178, 134);

    ctx.fillStyle = '#BBF7D0';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('MEMBER CARD', 96, 202);

    ctx.fillStyle = 'rgba(220, 252, 231, 0.72)';
    ctx.font = '500 18px "DM Sans", sans-serif';
    ctx.fillText('Kumpulkan poin di setiap pembelian botol segar', 96, 236);
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, '#14201A');
    grad.addColorStop(0.6, '#1E3127');
    grad.addColorStop(1, '#2D3A22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.beginPath();
    ctx.arc(w * 0.9, h * 0.18, 380, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(253, 230, 138, 0.25)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w * 0.9, h * 0.18, 450, 0, Math.PI * 2);
    ctx.stroke();

    // Subtle geometric mango/citrus emblem
    ctx.save();
    ctx.translate(w - 170, 170);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 74, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-40, 22);
    ctx.quadraticCurveTo(0, -56, 40, 22);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = 'rgba(10, 16, 12, 0.36)';
    ctx.fillRect(0, h - 190, w, 190);
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(96, h - 190);
    ctx.lineTo(w - 96, h - 190);
    ctx.stroke();
    ctx.restore();

    drawLogoEmblem(ctx, 96, 86, '#F59E0B', '#FEF3C7', logoImage);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '700 48px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText((brandName || 'JUSKU').toUpperCase(), 178, 134);

    ctx.fillStyle = '#FCD34D';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('OFFICIAL RESELLER', 96, 202);

    ctx.fillStyle = 'rgba(254, 243, 199, 0.72)';
    ctx.font = '500 18px "DM Sans", sans-serif';
    ctx.fillText('Mitra resmi distribusi minuman segar', 96, 236);
  }
}

function drawLogoEmblem(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  fill: string,
  accent: string,
  logoImage?: HTMLImageElement | null
) {
  if (logoImage && logoImage.complete && logoImage.naturalWidth > 0) {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(x + 34, y + 34, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.clip();
    const scale = Math.min(64 / logoImage.naturalWidth, 64 / logoImage.naturalHeight);
    const dw = logoImage.naturalWidth * scale;
    const dh = logoImage.naturalHeight * scale;
    ctx.drawImage(logoImage, x + 34 - dw / 2, y + 34 - dh / 2, dw, dh);
    ctx.restore();
    return;
  }

  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(x, y, 64, 64, 16);
  ctx.fill();

  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(x + 32, y + 14);
  ctx.bezierCurveTo(x + 48, y + 32, x + 48, y + 50, x + 32, y + 50);
  ctx.bezierCurveTo(x + 16, y + 50, x + 16, y + 32, x + 32, y + 14);
  ctx.fill();
  ctx.restore();
}

export function getDisplayFieldText(key: CardFieldKey, values: CardValues): string {
  switch (key) {
    case 'nama':
      return values.nama.trim() || 'Nama Pelanggan';
    case 'nomorId':
      return values.nomorId.trim() || 'JSK-M-001';
    case 'noHp':
      return values.noHp.trim() ? `HP: ${values.noHp.trim()}` : 'HP: 0812-0000-0000';
    case 'tanggalGabung':
      return values.tanggalGabung ? `Sejak ${formatDateId(values.tanggalGabung)}` : 'Sejak Hari Ini';
  }
}

export function drawCardToCanvas(
  canvas: HTMLCanvasElement,
  options: {
    kind: CardKind;
    brandName: string;
    templateImage: HTMLImageElement | null;
    logoImage?: HTMLImageElement | null;
    values: CardValues;
    fields: Record<CardFieldKey, CardFieldLayout>;
    activeField: CardFieldKey | null;
    showGuides: boolean;
  }
): FieldBounds[] {
  const { kind, brandName, templateImage, logoImage, values, fields, activeField, showGuides } =
    options;
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return [];

  ctx.clearRect(0, 0, CARD_WIDTH, CARD_HEIGHT);

  // Rounded clip on preview only; exported card keeps crisp slight corner rounding or full bleed
  ctx.save();
  if (showGuides) {
    ctx.beginPath();
    ctx.roundRect(0, 0, CARD_WIDTH, CARD_HEIGHT, 32);
    ctx.clip();
  }

  if (templateImage && templateImage.complete && templateImage.naturalWidth > 0) {
    // Cover fit uploaded template
    const imgRatio = templateImage.naturalWidth / templateImage.naturalHeight;
    const targetRatio = CARD_WIDTH / CARD_HEIGHT;
    let drawW = CARD_WIDTH;
    let drawH = CARD_HEIGHT;
    let offsetX = 0;
    let offsetY = 0;
    if (imgRatio > targetRatio) {
      drawW = CARD_HEIGHT * imgRatio;
      offsetX = (CARD_WIDTH - drawW) / 2;
    } else {
      drawH = CARD_WIDTH / imgRatio;
      offsetY = (CARD_HEIGHT - drawH) / 2;
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
    ctx.drawImage(templateImage, offsetX, offsetY, drawW, drawH);
  } else {
    drawDefaultArtwork(ctx, kind, brandName, logoImage);
  }

  const bounds: FieldBounds[] = [];
  const keys: CardFieldKey[] = ['nama', 'nomorId', 'noHp', 'tanggalGabung'];

  for (const key of keys) {
    const cfg = fields[key];
    if (!cfg || !cfg.visible) continue;
    const text = getDisplayFieldText(key, values);
    const px = (cfg.x / 100) * CARD_WIDTH;
    const py = (cfg.y / 100) * CARD_HEIGHT;
    const family =
      key === 'nomorId'
        ? '"JetBrains Mono", monospace'
        : key === 'nama'
        ? '"Plus Jakarta Sans", sans-serif'
        : '"DM Sans", sans-serif';

    ctx.font = `${cfg.bold ? '700' : '500'} ${cfg.fontSize}px ${family}`;
    ctx.textAlign = cfg.align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = cfg.color;

    // Subtle readability drop shadow on uploaded photos
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
    ctx.shadowBlur = templateImage ? 8 : 3;
    ctx.shadowOffsetY = 2;
    ctx.fillText(text, px, py);
    ctx.restore();

    const metrics = ctx.measureText(text);
    const padX = 16;
    const padY = 12;
    const textW = Math.max(metrics.width, 60);
    const textH = cfg.fontSize * 1.25;
    let boxX = px - padX;
    if (cfg.align === 'center') boxX = px - textW / 2 - padX;
    if (cfg.align === 'right') boxX = px - textW - padX;
    const boxY = py - textH / 2 - padY / 2;
    const boxW = textW + padX * 2;
    const boxH = textH + padY;

    bounds.push({ key, x: boxX, y: boxY, w: boxW, h: boxH });

    if (showGuides && activeField === key) {
      ctx.save();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 6]);
      ctx.strokeRect(boxX, boxY, boxW, boxH);
      ctx.strokeStyle = 'rgba(21, 128, 61, 0.9)';
      ctx.lineDashOffset = 8;
      ctx.strokeRect(boxX, boxY, boxW, boxH);
      ctx.restore();
    }
  }

  ctx.restore();
  return bounds;
}

export function hitTestCardField(
  bounds: FieldBounds[],
  canvasX: number,
  canvasY: number
): CardFieldKey | null {
  for (let i = bounds.length - 1; i >= 0; i--) {
    const b = bounds[i];
    if (canvasX >= b.x && canvasX <= b.x + b.w && canvasY >= b.y && canvasY <= b.y + b.h) {
      return b.key;
    }
  }
  return null;
}
