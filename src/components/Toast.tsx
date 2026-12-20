import { CheckCircle2, Info, AlertTriangle, XCircle, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastProps {
  toasts: ToastMessage[];
  onDismiss: (id: string) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-20 left-4 right-4 z-50 flex flex-col gap-2 pointer-events-none lg:bottom-6 lg:left-auto lg:right-6 lg:w-96"
    >
      {toasts.map((t) => {
        const toneStyles =
          t.tone === 'success'
            ? 'border-white/90 bg-white/74 text-[#065F46]'
            : t.tone === 'warning'
            ? 'border-[#FCD34D]/80 bg-white/78 text-[#92400E]'
            : t.tone === 'error'
            ? 'border-[#FCA5A5]/80 bg-white/78 text-[#991B1B]'
            : 'border-white/90 bg-white/74 text-[#141824]';

        const Icon =
          t.tone === 'success'
            ? CheckCircle2
            : t.tone === 'warning'
            ? AlertTriangle
            : t.tone === 'error'
            ? XCircle
            : Info;

        return (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex items-start gap-3 rounded-2xl border px-4 py-3 shadow-[0_14px_32px_-12px_rgba(32,40,78,0.24),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-2xl ${toneStyles}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="flex-1 text-sm font-medium leading-snug text-[#132019]">{t.text}</p>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Tutup notifikasi"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#687B70] hover:bg-[#F1F5F1] hover:text-[#132019]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
