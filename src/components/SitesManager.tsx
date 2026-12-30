import { useState } from 'react';
import {
  Search,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  Trash2,
  Plus,
  Globe,
} from 'lucide-react';
import { PageHeader } from './PageHeader';
import { formatBytes, formatDate } from '../lib/constants';
import type { SiteRecord } from '../types';

interface SitesManagerProps {
  sites: SiteRecord[];
  onOpenLive: (slug: string) => Promise<void>;
  onStartUpdate: (slug: string) => void;
  onDelete: (slug: string) => Promise<void>;
  onGoToDeploy: () => void;
}

export function SitesManager({
  sites,
  onOpenLive,
  onStartUpdate,
  onDelete,
  onGoToDeploy,
}: SitesManagerProps) {
  const [query, setQuery] = useState('');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);
  const [confirmSlug, setConfirmSlug] = useState<string | null>(null);
  const [busySlug, setBusySlug] = useState<string | null>(null);

  const host =
    typeof window !== 'undefined' ? window.location.host : 'your-domain.vercel.app';
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-domain.vercel.app';

  const filtered = sites.filter((site) =>
    site.slug.toLowerCase().includes(query.trim().toLowerCase())
  );

  async function handleCopy(slug: string) {
    try {
      await navigator.clipboard.writeText(`${origin}/${slug}`);
      setCopiedSlug(slug);
      window.setTimeout(() => setCopiedSlug(null), 1500);
    } catch {
      // Clipboard blocked
    }
  }

  async function handleDelete(slug: string) {
    if (confirmSlug !== slug) {
      setConfirmSlug(slug);
      window.setTimeout(() => {
        setConfirmSlug((curr) => (curr === slug ? null : curr));
      }, 3500);
      return;
    }
    setBusySlug(slug);
    try {
      await onDelete(slug);
      setConfirmSlug(null);
    } finally {
      setBusySlug(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Sites"
        description={
          sites.length === 0
            ? 'Publish your first website in seconds.'
            : `${sites.length} ${sites.length === 1 ? 'website' : 'websites'} published under your account.`
        }
        action={
          <button
            type="button"
            onClick={onGoToDeploy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#229ED9] px-4 py-2 text-sm font-semibold text-[#04131C] hover:bg-[#1D8EC4] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            New Site
          </button>
        }
      />

      {sites.length > 0 && (
        <div className="relative max-w-sm">
          <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search sites..."
            className="w-full rounded-lg border border-[#232328] bg-[#111114] pl-9 pr-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#229ED9] focus:outline-none"
          />
        </div>
      )}

      {sites.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[#2A2A32] bg-[#111114]/60 px-6 py-20 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#232328] bg-[#18181D] text-zinc-400">
            <Globe className="h-5 w-5" />
          </div>
          <h2 className="mt-5 font-display text-lg font-semibold text-zinc-100">
            No websites yet
          </h2>
          <p className="mt-1.5 text-sm text-zinc-400 max-w-sm mx-auto leading-relaxed">
            Upload an HTML file, a ZIP folder, or paste your code to publish your first custom link.
          </p>
          <button
            type="button"
            onClick={onGoToDeploy}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-[#229ED9] px-5 py-2.5 text-sm font-semibold text-[#04131C] hover:bg-[#1D8EC4] transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Publish First Site
          </button>
        </section>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#232328] bg-[#111114] px-6 py-14 text-center text-sm text-zinc-400">
          No sites found matching &ldquo;{query}&rdquo;.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((site) => {
            const isConfirming = confirmSlug === site.slug;
            const isBusy = busySlug === site.slug;
            return (
              <article
                key={site.slug}
                className="group rounded-xl border border-[#232328] bg-[#111114] overflow-hidden flex flex-col transition-colors hover:border-[#34343C]"
              >
                {/* Mini browser bar */}
                <button
                  type="button"
                  onClick={() => onOpenLive(site.slug)}
                  className="flex items-center gap-1.5 border-b border-[#1F1F24] bg-[#0D0D10] px-3.5 py-2.5 text-left cursor-pointer"
                >
                  <span className="h-2 w-2 rounded-full bg-[#27272A]" />
                  <span className="h-2 w-2 rounded-full bg-[#27272A]" />
                  <span className="h-2 w-2 rounded-full bg-[#27272A]" />
                  <span className="ml-2 truncate font-mono text-[11px] text-zinc-500 group-hover:text-zinc-300 transition-colors">
                    {host}/{site.slug}
                  </span>
                </button>

                <div className="flex-1 p-5 flex flex-col justify-between gap-5">
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenLive(site.slug)}
                      className="font-mono text-base font-semibold text-zinc-100 hover:text-[#229ED9] transition-colors cursor-pointer text-left break-all"
                    >
                      /{site.slug}
                    </button>
                    <p className="mt-1.5 font-mono text-xs text-zinc-500 tabular-nums">
                      {site.type.toUpperCase()}
                      <span className="mx-1.5 text-zinc-700" aria-hidden="true">·</span>
                      {formatBytes(site.totalSize)}
                      <span className="mx-1.5 text-zinc-700" aria-hidden="true">·</span>
                      {formatDate(site.updatedAt)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenLive(site.slug)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#229ED9] px-3 py-1.5 text-xs font-semibold text-[#04131C] hover:bg-[#1D8EC4] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      Open
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(site.slug)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#232328] bg-[#18181C] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#34343C] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {copiedSlug === site.slug ? (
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
                    <button
                      type="button"
                      onClick={() => onStartUpdate(site.slug)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#232328] bg-[#18181C] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#34343C] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Update
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleDelete(site.slug)}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap disabled:opacity-50 ${
                        isConfirming
                          ? 'border-red-500 bg-red-500/20 text-red-200'
                          : 'border-[#232328] bg-transparent text-zinc-400 hover:border-red-500/40 hover:text-red-300'
                      }`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      {isConfirming ? 'Sure?' : 'Delete'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
