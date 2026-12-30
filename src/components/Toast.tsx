import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import type { ToastMessage } from '../types';

interface ToastStackProps {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}

export function ToastStack({ toasts, onDismiss }: ToastStackProps) {
  if (toasts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[60] flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)] sm:w-auto"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'error'
            ? AlertCircle
            : Info;
        const accent =
          toast.tone === 'success'
            ? 'text-emerald-400'
            : toast.tone === 'error'
            ? 'text-red-400'
            : 'text-[#229ED9]';

        return (
          <div
            key={toast.id}
            className="flex items-center gap-2.5 rounded-xl border border-[#27272E] bg-[#141418]/95 backdrop-blur-md px-4 py-3 text-sm text-zinc-100 shadow-xl"
          >
            <Icon className={`h-4 w-4 shrink-0 ${accent}`} />
            <span className="flex-1 leading-snug">{toast.text}</span>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => onDismiss(toast.id)}
              className="text-zinc-500 hover:text-zinc-200 cursor-pointer p-0.5"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
