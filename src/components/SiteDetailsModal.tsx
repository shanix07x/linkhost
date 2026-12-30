import { useEffect, useState } from 'react';
import {
  X,
  ExternalLink,
  Copy,
  Check,
  Download,
  RefreshCw,
  Trash2,
  Share2,
  Eye,
} from 'lucide-react';
import { formatBytes, formatDate } from '../lib/constants';
import type { SiteRecord } from '../types';

interface SiteDetailsModalProps {
  site: SiteRecord | null;
  onClose: () => void;
  onPreview: (slug: string) => Promise<void>;
  onDownload: (site: SiteRecord) => Promise<void>;
  onUpdate: (slug: string) => void;
  onDelete: (slug: string) => Promise<void>;
  onCopyUrl: (slug: string) => Promise<void>;
}

export function SiteDetailsModal({
  site,
  onClose,
  onPreview,
  onDownload,
  onUpdate,
  onDelete,
  onCopyUrl,
}: SiteDetailsModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copiedHtml, setCopiedHtml] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!site) return;
    setConfirmDelete(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [site, onClose]);

  if (!site) return null;

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://shanihost.vercel.app';
  const liveUrl = `${origin}/${site.slug}`;
  const embedSnippet = `<a href="${liveUrl}" target="_blank" rel="noopener noreferrer">${site.slug}</a>`;
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  async function handleCopyUrl() {
    await onCopyUrl(site!.slug);
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 1500);
  }

  async function handleCopyEmbed() {
    try {
      await navigator.clipboard.writeText(embedSnippet);
      setCopiedHtml(true);
      window.setTimeout(() => setCopiedHtml(false), 1500);
    } catch {
      // Clipboard blocked
    }
  }

  async function handleShare() {
    if (!canShare) return;
    try {
      await navigator.share({ title: site!.slug, url: liveUrl });
    } catch {
      // Cancelled by user
    }
  }

  async function handleDownloadClick() {
    setDownloading(true);
    try {
      await onDownload(site!);
    } finally {
      setDownloading(false);
    }
  }

  async function handleDeleteClick() {
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    try {
      await onDelete(site!.slug);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Site details for /${site.slug}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg rounded-2xl border border-[#27272E] bg-[#111114] overflow-hidden shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#1F1F24] px-6 py-4">
          <div className="min-w-0">
            <h2 className="font-mono text-base font-semibold text-zinc-50 truncate">
              /{site.slug}
            </h2>
            <p className="mt-0.5 text-xs text-zinc-500">
              {site.type.toUpperCase()} · {formatBytes(site.totalSize)} · Updated{' '}
              {formatDate(site.updatedAt)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details"
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#1B1B20] hover:text-zinc-100 cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6 space-y-5">
          {/* Live URL bar */}
          <div>
            <div className="text-xs font-medium text-zinc-400 mb-2">Live URL</div>
            <div className="flex items-center gap-2">
              <div className="flex-1 min-w-0 rounded-lg border border-[#232328] bg-[#09090B] px-3 py-2 font-mono text-xs text-zinc-200 truncate">
                {liveUrl}
              </div>
              <button
                type="button"
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#232328] bg-[#18181C] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer shrink-0"
              >
                {copiedUrl ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Primary actions */}
          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={liveUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#229ED9] px-4 py-2.5 text-xs font-semibold text-[#04131C] hover:bg-[#1D8EC4] transition-colors"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              Open Live Site
            </a>
            <button
              type="button"
              onClick={() => {
                onClose();
                onPreview(site.slug);
              }}
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#232328] bg-[#18181C] px-4 py-2.5 text-xs font-medium text-zinc-100 hover:border-[#34343C] cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5" />
              Quick Preview
            </button>
          </div>

          {/* Metadata rows */}
          <dl className="grid grid-cols-3 gap-4 rounded-xl border border-[#1F1F24] bg-[#0B0B0E] p-4">
            <div>
              <dt className="text-[11px] text-zinc-500">Format</dt>
              <dd className="mt-1 font-mono text-sm font-medium text-zinc-100 uppercase">
                {site.type}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-zinc-500">Bundle Size</dt>
              <dd className="mt-1 font-mono text-sm font-medium text-zinc-100 tabular-nums">
                {formatBytes(site.totalSize)}
              </dd>
            </div>
            <div>
              <dt className="text-[11px] text-zinc-500">Parts</dt>
              <dd className="mt-1 font-mono text-sm font-medium text-zinc-100 tabular-nums">
                {site.chunks}
              </dd>
            </div>
          </dl>

          {/* HTML link snippet */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-zinc-400">HTML Link</span>
              <button
                type="button"
                onClick={handleCopyEmbed}
                className="text-xs text-[#229ED9] hover:underline cursor-pointer"
              >
                {copiedHtml ? 'Copied' : 'Copy snippet'}
              </button>
            </div>
            <div className="rounded-lg border border-[#1F1F24] bg-[#09090B] px-3 py-2 font-mono text-[11px] text-zinc-400 overflow-x-auto whitespace-nowrap">
              {embedSnippet}
            </div>
          </div>

          {/* Secondary management row */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1F1F24] pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={downloading}
                onClick={handleDownloadClick}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#232328] bg-[#18181C] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                {downloading ? 'Saving...' : 'Download'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onUpdate(site.slug);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#232328] bg-[#18181C] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Update
              </button>
              {canShare && (
                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#232328] bg-[#18181C] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  Share
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteClick}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-50 ${
                confirmDelete
                  ? 'border-red-500 bg-red-500/20 text-red-200'
                  : 'border-[#232328] text-zinc-400 hover:border-red-500/40 hover:text-red-300'
              }`}
            >
              <Trash2 className="h-3.5 w-3.5" />
              {deleting ? 'Deleting...' : confirmDelete ? 'Confirm Delete' : 'Delete'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
