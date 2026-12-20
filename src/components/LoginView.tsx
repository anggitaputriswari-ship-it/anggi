import { useState } from 'react';
import { Lock, Eye, EyeOff, ArrowRight } from 'lucide-react';
import type { AuthConfig } from '../types';
import { JUSKU_LOGO_URL } from './Layout';

interface LoginViewProps {
  brandName: string;
  auth: AuthConfig;
  onUnlock: (remember: boolean) => void;
}

const PREVIEW_BOTTLES = [
  {
    src: '/src/assets/images/jus_mangga_bottle_1797666021270.jpg',
    label: 'Jus Mangga',
  },
  {
    src: '/src/assets/images/jus_alpukat_bottle_1797666020938.jpg',
    label: 'Jus Alpukat',
  },
  {
    src: '/src/assets/images/jus_naga_bottle_1797666022033.jpg',
    label: 'Jus Buah Naga',
  },
];

export function LoginView({ brandName, auth, onUnlock }: LoginViewProps) {
  const [username, setUsername] = useState(auth.username);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const uOk = username.trim().toLowerCase() === auth.username.trim().toLowerCase();
    const pOk = pin.trim() === auth.pin;
    if (!uOk || !pOk) {
      setError('Username atau kata sandi tidak sesuai. Silakan coba lagi.');
      return;
    }
    setError('');
    onUnlock(remember);
  };

  return (
    <div className="flex min-h-screen items-center justify-center p-4 lg:p-8">
      <div className="glass-shell grid w-full max-w-5xl grid-cols-1 gap-6 rounded-[32px] p-5 sm:p-8 lg:grid-cols-12 lg:items-center lg:gap-8">
        {/* Signature Prismatic Glowing Dark Showcase Card (Desktop) */}
        <div className="hidden lg:col-span-6 lg:block">
          <div className="prismatic-dark-card">
            <div className="prismatic-dark-inner flex min-h-[470px] flex-col justify-between p-8 text-white">
              <div className="flex items-center gap-3">
                <img
                  src={JUSKU_LOGO_URL}
                  alt="Logo JUSKU"
                  referrerPolicy="no-referrer"
                  className="h-12 w-12 rounded-full bg-white object-contain p-1 shadow-md"
                />
                <span className="font-display text-xl font-bold tracking-tight">
                  {brandName || 'JUSKU'}
                </span>
              </div>

              <div className="space-y-4">
                <h1 className="font-display text-3xl font-bold leading-tight text-balance">
                  Kelola POS harian, titip / konsinyasi, dan arus kas dalam satu ruang kaca privat.
                </h1>
                <p className="text-sm leading-relaxed text-[#C6CBE0]">
                  Buku harian otomatis yang bersih setiap hari, sinkronisasi Google Sheets, dan
                  cetak nota instan langsung dari HP maupun laptop.
                </p>

                <div className="grid grid-cols-3 gap-2.5 pt-2">
                  {PREVIEW_BOTTLES.map((b) => (
                    <div
                      key={b.label}
                      className="overflow-hidden rounded-2xl border border-white/25 bg-white/10 p-1 backdrop-blur-md"
                    >
                      <img
                        src={b.src}
                        alt={b.label}
                        referrerPolicy="no-referrer"
                        className="aspect-square w-full rounded-xl object-cover"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <p className="text-xs text-[#9CA4C2]">
                Akses privat · Tersimpan aman di perangkat Anda
              </p>
            </div>
          </div>
        </div>

        {/* Frosted Login Form Side */}
        <div className="mx-auto w-full max-w-md lg:col-span-6 lg:max-w-none">
          <div className="glass-panel-strong rounded-[26px] p-6 sm:p-8">
            <div className="mb-6 flex flex-col items-center text-center lg:items-start lg:text-left">
              <img
                src={JUSKU_LOGO_URL}
                alt="Logo JUSKU"
                referrerPolicy="no-referrer"
                className="mb-3 h-20 w-20 rounded-full bg-white object-contain p-1 shadow-md ring-2 ring-white/90 lg:hidden"
              />
              <div className="mb-3 hidden h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6E60FF] to-[#4F46E5] text-white shadow-md shadow-[#5B50F6]/30 lg:flex">
                <Lock className="h-5 w-5" />
              </div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#141824]">
                Masuk ke {brandName || 'JUSKU'}
              </h2>
              <p className="mt-1 text-sm text-[#545D78]">
                Halaman private untuk mengelola JUSKU
              </p>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label htmlFor="login-user" className="mb-1.5 block text-xs font-semibold text-[#363E57]">
                  Username
                </label>
                <input
                  id="login-user"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username"
                  className="glass-input h-12 w-full rounded-2xl px-4 text-sm text-[#141824]"
                />
              </div>

              <div>
                <label htmlFor="login-pin" className="mb-1.5 block text-xs font-semibold text-[#363E57]">
                  Kata Sandi / PIN
                </label>
                <div className="relative">
                  <input
                    id="login-pin"
                    type={showPin ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={pin}
                    onChange={(e) => setPin(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    autoFocus
                    className="glass-input h-12 w-full rounded-2xl pl-4 pr-11 text-sm text-[#141824]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPin((v) => !v)}
                    aria-label={showPin ? 'Sembunyikan sandi' : 'Lihat sandi'}
                    className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-xl text-[#545D78] hover:text-[#141824]"
                  >
                    {showPin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#424B65]">
                <input
                  type="checkbox"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  className="h-4 w-4 rounded accent-[#5B50F6]"
                />
                <span>Tetap masuk di perangkat ini</span>
              </label>

              {error && (
                <p role="alert" className="rounded-xl bg-[#FEF2F2]/90 px-3 py-2 text-xs font-medium text-[#B91C1C]">
                  {error}
                </p>
              )}

              <button
                type="submit"
                className="glass-pill-active flex h-12 w-full items-center justify-center gap-2 rounded-full px-4 text-sm font-semibold transition-transform active:scale-[0.99]"
              >
                <span>Masuk Dashboard</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}
