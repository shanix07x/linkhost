import { useEffect, useState } from 'react';
import { Monitor, Smartphone, RotateCw, X } from 'lucide-react';
import { formatBytes } from '../lib/constants';
import type { PreviewTarget } from '../types';

interface SitePreviewModalProps {
  preview: PreviewTarget | null;
  onClose: () => void;
}

export function SitePreviewModal({ preview, onClose }: SitePreviewModalProps) {
  const [viewport, setViewport] = useState<'desktop' | 'mobile'>('desktop');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!preview) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [preview, onClose]);

  if (!preview) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#0A0A0C]"
      role="dialog"
      aria-modal="true"
      aria-label={`Preview of /${preview.slug}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#1F1F24] bg-[#111114] px-5 py-3">
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="font-mono font-semibold text-zinc-100 truncate">
            /{preview.slug}
          </span>
          {preview.isDraft && (
            <>
              <span className="text-zinc-700" aria-hidden="true">·</span>
              <span className="text-xs font-medium text-[#229ED9]">Draft</span>
            </>
          )}
          <span className="text-zinc-700" aria-hidden="true">·</span>
          <span className="font-mono text-xs text-zinc-400 tabular-nums">
            {formatBytes(preview.totalSize)}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <div className="flex items-center gap-0.5 rounded-lg border border-[#232328] bg-[#0A0A0C] p-0.5">
            <button
              type="button"
              onClick={() => setViewport('desktop')}
              aria-label="Desktop view"
              className={`rounded-md p-1.5 cursor-pointer transition-colors ${
                viewport === 'desktop'
                  ? 'bg-[#1B1B20] text-zinc-50'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Monitor className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewport('mobile')}
              aria-label="Mobile view"
              className={`rounded-md p-1.5 cursor-pointer transition-colors ${
                viewport === 'mobile'
                  ? 'bg-[#1B1B20] text-zinc-50'
                  : 'text-zinc-500 hover:text-zinc-200'
              }`}
            >
              <Smartphone className="h-4 w-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => setReloadKey((k) => k + 1)}
            aria-label="Reload preview"
            className="rounded-lg border border-[#232328] bg-[#0A0A0C] p-2 text-zinc-300 hover:bg-[#1B1B20] hover:text-zinc-100 cursor-pointer"
          >
            <RotateCw className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#232328] bg-[#0A0A0C] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-[#1B1B20] cursor-pointer whitespace-nowrap"
          >
            <X className="h-3.5 w-3.5" />
            Close
          </button>
        </div>
      </div>

      <div className="flex-1 flex items-stretch justify-center overflow-auto bg-[#070709] p-0 sm:p-4">
        <iframe
          key={reloadKey}
          srcDoc={preview.html}
          title={`Hosted site preview: ${preview.slug}`}
          sandbox="allow-scripts allow-forms allow-modals allow-popups"
          referrerPolicy="no-referrer"
          className={`bg-white border-0 transition-all duration-200 ${
            viewport === 'mobile'
              ? 'w-[390px] max-w-full min-h-[700px] sm:rounded-xl sm:border sm:border-[#232328]'
              : 'w-full h-full sm:rounded-lg sm:border sm:border-[#1F1F24]'
          }`}
        />
      </div>
    </div>
  );
}
