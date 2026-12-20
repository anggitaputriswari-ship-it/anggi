import type { ReactNode } from 'react';
import {
  ShoppingBag,
  Store,
  PieChart,
  Wallet,
  CreditCard,
  Settings,
  RefreshCw,
  WifiOff,
  LogOut,
} from 'lucide-react';
import type { TabId } from '../types';

export const JUSKU_LOGO_URL = '/assets/aistudio/logo_bundar_jusku_83f78dfa.png';

interface NavItem {
  id: TabId;
  label: string;
  shortLabel: string;
  icon: typeof ShoppingBag;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'pos', label: 'Point of Sale', shortLabel: 'POS', icon: ShoppingBag },
  { id: 'konsinyasi', label: 'Titip / Konsinyasi', shortLabel: 'Titip', icon: Store },
  { id: 'budgeting', label: 'Budgeting', shortLabel: 'Budget', icon: PieChart },
  { id: 'finance', label: 'Finance', shortLabel: 'Finance', icon: Wallet },
  { id: 'kartu', label: 'Poin & Kartu', shortLabel: 'Poin', icon: CreditCard },
  { id: 'pengaturan', label: 'Pengaturan', shortLabel: 'Atur', icon: Settings },
];

export function BrandMark({ size = 34 }: { size?: number }) {
  return (
    <img
      src={JUSKU_LOGO_URL}
      alt="Logo JUSKU"
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      style={{ width: size, height: size }}
      className="shrink-0 rounded-full bg-white/95 object-contain p-0.5 shadow-sm ring-2 ring-white/90"
    />
  );
}

interface LayoutProps {
  activeTab: TabId;
  onSelectTab: (tab: TabId) => void;
  brandName: string;
  pendingCount: number;
  isOnline: boolean;
  isSyncing: boolean;
  hasApiUrl: boolean;
  authEnabled: boolean;
  onSyncNow: () => void;
  onLock: () => void;
  children: ReactNode;
}

export function Layout({
  activeTab,
  onSelectTab,
  brandName,
  pendingCount,
  isOnline,
  isSyncing,
  hasApiUrl,
  authEnabled,
  onSyncNow,
  onLock,
  children,
}: LayoutProps) {
  const currentNav = NAV_ITEMS.find((n) => n.id === activeTab) ?? NAV_ITEMS[0];
  const displayBrand = (brandName || 'JUSKU').trim();

  const syncAriaLabel =
    pendingCount > 0
      ? `Sync ulang ${pendingCount} transaksi tertunda`
      : hasApiUrl
      ? 'Sinkronkan data dengan Google Sheet'
      : 'Atur sinkronisasi Google Sheet';

  return (
    <div className="min-h-screen text-[#141824] lg:p-5">
      {/* Unified Pearlescent Glass Shell on Desktop */}
      <div className="mx-auto min-h-screen w-full max-w-[1440px] lg:flex lg:min-h-[calc(100vh-2.5rem)] lg:overflow-hidden lg:rounded-[30px] lg:glass-shell">
        {/* Desktop Frosted Acrylic Sidebar Rail */}
        <aside className="hidden lg:flex lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-white/65 lg:bg-white/24 lg:backdrop-blur-2xl">
          <div className="flex h-[78px] items-center gap-3 px-6">
            <BrandMark size={38} />
            <div className="min-w-0">
              <span className="block font-display text-lg font-bold tracking-tight text-[#141824] whitespace-nowrap truncate">
                {displayBrand}
              </span>
              <span className="block text-[11px] font-medium text-[#606985]">
                POS &amp; Keuangan
              </span>
            </div>
          </div>

          <nav aria-label="Menu utama" className="flex-1 space-y-1.5 px-3.5 py-2">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = item.id === activeTab;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`soft-tap flex w-full min-h-[44px] items-center gap-3 rounded-full px-4 py-2.5 text-left text-sm font-semibold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B50F6] ${
                    active
                      ? 'glass-pill-active'
                      : 'text-[#424B65] hover:bg-white/55 hover:text-[#141824]'
                  }`}
                >
                  <Icon
                    key={active ? `${item.id}-active` : item.id}
                    className={`h-[18px] w-[18px] shrink-0 ${active ? 'soft-icon-pop' : ''}`}
                    strokeWidth={active ? 2.2 : 1.85}
                  />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="space-y-2 border-t border-white/55 p-4">
            {!isOnline && (
              <p className="flex items-center gap-1.5 px-2 text-xs font-semibold text-[#B45309]">
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
                Sedang offline
              </p>
            )}
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncing}
              aria-label={syncAriaLabel}
              className={`soft-tap flex w-full min-h-[42px] items-center justify-between gap-2 rounded-full border px-4 py-2 text-xs font-semibold whitespace-nowrap disabled:opacity-60 ${
                pendingCount > 0
                  ? 'border-[#F59E0B]/70 bg-[#FEF3C7]/85 text-[#92400E] shadow-xs'
                  : 'border-white/90 bg-white/60 text-[#141824] shadow-[0_6px_18px_-10px_rgba(36,44,82,0.22)] hover:bg-white/85'
              }`}
            >
              <span className="flex items-center gap-2 truncate">
                <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
                <span>
                  {isSyncing
                    ? 'Menyinkronkan...'
                    : pendingCount > 0
                    ? 'Sync Ulang'
                    : 'Sync Sheet'}
                </span>
              </span>
              {pendingCount > 0 && (
                <span className="inline-flex min-w-[22px] items-center justify-center rounded-full bg-[#F59E0B] px-1.5 py-0.5 text-[11px] font-bold text-white tabular-nums">
                  {pendingCount}
                </span>
              )}
            </button>

            {authEnabled && (
              <button
                type="button"
                onClick={onLock}
                className="soft-tap flex w-full min-h-[38px] items-center gap-2 rounded-full px-4 py-2 text-xs font-medium text-[#525B76] hover:bg-white/55 hover:text-[#141824] whitespace-nowrap"
              >
                <LogOut className="h-3.5 w-3.5 shrink-0" />
                <span>Kunci / Keluar</span>
              </button>
            )}
          </div>
        </aside>

        {/* Mobile Frosted Floating Top Bar */}
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-2.5 border-b border-white/75 bg-white/55 px-4 backdrop-blur-2xl shadow-[0_6px_24px_-16px_rgba(36,44,82,0.22)] lg:hidden">
          <button
            type="button"
            onClick={() => onSelectTab('pos')}
            className="soft-tap flex min-h-[44px] items-center gap-2 whitespace-nowrap shrink-0 focus-visible:outline-none"
          >
            <BrandMark size={30} />
            <span className="font-display text-base font-bold tracking-tight text-[#141824]">
              {displayBrand}
            </span>
          </button>

          <span className="truncate text-xs font-semibold text-[#4B5570]">
            {currentNav.label}
          </span>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onSyncNow}
              disabled={isSyncing}
              aria-label={syncAriaLabel}
              className={`soft-tap flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold whitespace-nowrap backdrop-blur-md disabled:opacity-60 ${
                pendingCount > 0
                  ? 'border-[#F59E0B] bg-[#FFFBEB]/90 text-[#92400E]'
                  : !isOnline
                  ? 'border-[#FDE68A] bg-white/80 text-[#B45309]'
                  : 'border-white/95 bg-white/68 text-[#141824]'
              }`}
            >
              {!isOnline && pendingCount === 0 ? (
                <WifiOff className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
              )}
              <span>{pendingCount > 0 ? pendingCount : isOnline ? 'Sync' : 'Offline'}</span>
            </button>
            {authEnabled && (
              <button
                type="button"
                onClick={onLock}
                aria-label="Kunci aplikasi"
                className="soft-tap flex h-[34px] w-[34px] items-center justify-center rounded-full border border-white/95 bg-white/68 text-[#424B65]"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </header>

        {/* Main Content Canvas inside Glass Shell */}
        <div className="min-w-0 flex-1">
          <main className="mx-auto w-full max-w-[1220px] px-4 pt-4 pb-24 lg:px-7 lg:py-6">
            {activeTab !== 'pos' && (
              <div className="mb-5 hidden lg:flex lg:items-center lg:justify-between lg:gap-4">
                <h1 className="font-display text-2xl font-bold tracking-tight text-[#141824]">
                  {currentNav.label}
                </h1>
                {pendingCount > 0 && (
                  <button
                    type="button"
                    onClick={onSyncNow}
                    disabled={isSyncing}
                    className="soft-tap inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#F59E0B] bg-[#FFFBEB]/85 px-4 text-xs font-semibold text-[#92400E] backdrop-blur-md hover:bg-[#FEF3C7] whitespace-nowrap disabled:opacity-60"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    Sync Ulang ({pendingCount} menunggu)
                  </button>
                )}
              </div>
            )}
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Floating Frosted Acrylic Bottom Navigation */}
      <nav
        aria-label="Navigasi bawah"
        className="fixed bottom-2.5 left-3 right-3 z-40 rounded-3xl border border-white/85 bg-white/62 shadow-[0_14px_34px_-12px_rgba(32,40,78,0.28),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-2xl pb-safe lg:hidden"
      >
        <div className="grid h-[60px] grid-cols-6 items-center px-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = item.id === activeTab;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`soft-tap flex h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl px-1 focus-visible:outline-none ${
                  active ? 'glass-pill-active' : 'text-[#545D78]'
                }`}
              >
                <Icon
                  key={active ? `${item.id}-m-active` : item.id}
                  className={`h-[18px] w-[18px] shrink-0 ${active ? 'soft-icon-pop' : ''}`}
                  strokeWidth={active ? 2.3 : 1.85}
                />
                <span className="text-[10px] font-semibold leading-none whitespace-nowrap">
                  {item.shortLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
