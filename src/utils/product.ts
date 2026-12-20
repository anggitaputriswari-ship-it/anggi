import type { BottleSize, CustomerType, ProductRef } from '../types';

export function getProductPrice(
  product: ProductRef,
  size: BottleSize,
  tipe: CustomerType
): number {
  const tier = product.prices?.[size];
  if (tier) {
    if (tipe === 'Reseller') return Math.max(0, Number(tier.reseller) || 0);
    if (tipe === 'Member') return Math.max(0, Number(tier.member) || 0);
    return Math.max(0, Number(tier.reguler) || 0);
  }
  const base =
    tipe === 'Reseller'
      ? product.hargaReseller
      : tipe === 'Member'
      ? product.hargaMember
      : product.hargaReguler;
  return size === '100ml' ? Math.round((base * 0.55) / 500) * 500 : base;
}

export function getProductImageForSize(
  product: ProductRef,
  size: BottleSize
): string | undefined {
  const perSize = product.images?.[size]?.trim();
  if (perSize) return perSize;
  const fallback = product.imageUrl?.trim();
  return fallback || undefined;
}

/**
 * Returns true if the product is enabled for the given size AND has price > 0.
 * If reguler price is 0 (or selected customer tier price is 0), it is hidden from POS.
 */
export function isProductAvailableForSize(
  product: ProductRef,
  size: BottleSize,
  tipe: CustomerType = 'Reguler'
): boolean {
  if (product.availableSizes?.[size] === false) return false;
  const regulerPrice = getProductPrice(product, size, 'Reguler');
  if (regulerPrice <= 0) return false;
  const tierPrice = getProductPrice(product, size, tipe);
  return tierPrice > 0;
}

export function isProductSizeEnabled(product: ProductRef, size: BottleSize): boolean {
  if (product.availableSizes?.[size] === false) return false;
  return getProductPrice(product, size, 'Reguler') > 0;
}
