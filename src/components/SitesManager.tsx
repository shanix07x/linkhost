import { useMemo, useState } from 'react';
import {
  Search,
  ExternalLink,
  Copy,
  Check,
  RefreshCw,
  Plus,
  Globe,
  LayoutGrid,
  List,
  MoreHorizontal,
} from 'lucide-react';
import { PageHeader } from './PageHeader';
import { formatBytes, formatDate } from '../lib/constants';
import type { SiteRecord, SortOption, ViewMode } from '../types';

interface SitesManagerProps {
  sites: SiteRecord[];
  onOpenLive: (slug: string) => Promise<void>;
  onStartUpdate: (slug: string) => void;
  onSelectDetails: (site: SiteRecord) => void;
  onCopyUrl: (slug: string) => Promise<void>;
  onGoToDeploy: () => void;
}

export function SitesManager({
  sites,
  onOpenLive,
  onStartUpdate,
  onSelectDetails,
  onCopyUrl,
  onGoToDeploy,
}: SitesManagerProps) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'html' | 'zip'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [copiedSlug, setCopiedSlug] = useState<string | null>(null);

  const host =
    typeof window !== 'undefined' ? window.location.host : 'shanihost.vercel.app';

  const stats = useMemo(() => {
    const totalBytes = sites.reduce((sum, s) => sum + (s.totalSize || 0), 0);
    const htmlCount = sites.filter((s) => s.type === 'html').length;
    const zipCount = sites.filter((s) => s.type === 'zip').length;
    const latest = sites
      .map((s) => s.updatedAt)
      .filter(Boolean)
      .sort()
      .pop();
    return { totalBytes, htmlCount, zipCount, latest };
  }, [sites]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = sites.filter((site) => {
      if (typeFilter !== 'all' && site.type !== typeFilter) return false;
      if (q && !site.slug.toLowerCase().includes(q)) return false;
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'name') return a.slug.localeCompare(b.slug);
      if (sortBy === 'size') return (b.totalSize || 0) - (a.totalSize || 0);
      return (b.updatedAt || '').localeCompare(a.updatedAt || '');
    });
  }, [sites, query, typeFilter, sortBy]);

  async function handleCopy(slug: string) {
    await onCopyUrl(slug);
    setCopiedSlug(slug);
    window.setTimeout(() => setCopiedSlug(null), 1500);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Sites"
        description={
          sites.length === 0
            ? 'Launch your first website with a custom link.'
            : 'Manage, preview, update, and share your published websites.'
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

      {/* Real live overview strip */}
      {sites.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-xl border border-[#222228] bg-[#111114] px-5 py-4">
            <div className="text-xs text-zinc-500">Published Sites</div>
            <div className="mt-1.5 font-display text-2xl font-bold text-zinc-50 tabular-nums">
              {sites.length}
            </div>
          </div>
          <div className="rounded-xl border border-[#222228] bg-[#111114] px-5 py-4">
            <div className="text-xs text-zinc-500">Storage Used</div>
            <div className="mt-1.5 font-display text-2xl font-bold text-zinc-50 tabular-nums">
              {formatBytes(stats.totalBytes)}
            </div>
          </div>
          <div className="rounded-xl border border-[#222228] bg-[#111114] px-5 py-4">
            <div className="text-xs text-zinc-500">Formats</div>
            <div className="mt-1.5 font-mono text-sm font-semibold text-zinc-100 tabular-nums pt-1">
              {stats.htmlCount} HTML
              <span className="mx-2 text-zinc-600" aria-hidden="true">·</span>
              {stats.zipCount} ZIP
            </div>
          </div>
          <div className="rounded-xl border border-[#222228] bg-[#111114] px-5 py-4">
            <div className="text-xs text-zinc-500">Last Updated</div>
            <div className="mt-1.5 font-mono text-sm font-semibold text-zinc-100 tabular-nums pt-1">
              {formatDate(stats.latest)}
            </div>
          </div>
        </div>
      )}

      {/* Search, filter, sort & view toolbar */}
      {sites.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
            <div className="relative flex-1 max-w-xs min-w-[180px]">
              <Search className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search sites..."
                className="w-full rounded-lg border border-[#222228] bg-[#111114] pl-9 pr-3 py-2 text-sm text-zinc-100 placeholder:text-zinc-500 focus:border-[#229ED9] focus:outline-none"
              />
            </div>

            <div className="flex items-center gap-0.5 rounded-lg border border-[#222228] bg-[#111114] p-0.5">
              {(['all', 'html', 'zip'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium uppercase cursor-pointer transition-colors ${
                    typeFilter === t
                      ? 'bg-[#1D1D24] text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Sort sites"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-lg border border-[#222228] bg-[#111114] px-3 py-2 text-xs font-medium text-zinc-200 focus:border-[#229ED9] focus:outline-none cursor-pointer"
            >
              <option value="newest">Newest</option>
              <option value="name">Name (A–Z)</option>
              <option value="size">Largest</option>
            </select>

            <div className="flex items-center gap-0.5 rounded-lg border border-[#222228] bg-[#111114] p-0.5">
              <button
                type="button"
                aria-label="Grid view"
                onClick={() => setViewMode('grid')}
                className={`rounded-md p-1.5 cursor-pointer transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-[#1D1D24] text-zinc-50'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                aria-label="List view"
                onClick={() => setViewMode('list')}
                className={`rounded-md p-1.5 cursor-pointer transition-colors ${
                  viewMode === 'list'
                    ? 'bg-[#1D1D24] text-zinc-50'
                    : 'text-zinc-500 hover:text-zinc-200'
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Empty state */}
      {sites.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-[#2A2A32] bg-[#111114]/60 px-6 py-24 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#232328] bg-[#18181D] text-zinc-400">
            <Globe className="h-5 w-5" />
          </div>
          <h2 className="mt-5 font-display text-lg font-semibold text-zinc-100">
            No websites published yet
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
        <div className="rounded-xl border border-[#222228] bg-[#111114] px-6 py-14 text-center text-sm text-zinc-400">
          No websites match your current filter.
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((site) => (
            <article
              key={site.slug}
              className="group rounded-xl border border-[#222228] bg-[#111114] overflow-hidden flex flex-col transition-colors hover:border-[#34343D]"
            >
              {/* Mini browser frame header */}
              <button
                type="button"
                onClick={() => onOpenLive(site.slug)}
                className="flex items-center gap-1.5 border-b border-[#1C1C22] bg-[#0C0C0F] px-3.5 py-2.5 text-left cursor-pointer"
              >
                <span className="h-2 w-2 rounded-full bg-[#27272A]" />
                <span className="h-2 w-2 rounded-full bg-[#27272A]" />
                <span className="h-2 w-2 rounded-full bg-[#27272A]" />
                <span className="ml-2 truncate font-mono text-[11px] text-zinc-500 group-hover:text-zinc-300 transition-colors">
                  {host}/{site.slug}
                </span>
              </button>

              <div className="flex-1 p-5 flex flex-col justify-between gap-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onSelectDetails(site)}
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
                  <button
                    type="button"
                    aria-label={`Manage /${site.slug}`}
                    onClick={() => onSelectDetails(site)}
                    className="rounded-lg p-1.5 text-zinc-500 hover:bg-[#1C1C22] hover:text-zinc-100 transition-colors cursor-pointer shrink-0"
                  >
                    <MoreHorizontal className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onOpenLive(site.slug)}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#229ED9] px-3 py-2 text-xs font-semibold text-[#04131C] hover:bg-[#1D8EC4] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCopy(site.slug)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#232328] bg-[#18181C] px-3 py-2 text-xs font-medium text-zinc-200 hover:border-[#34343C] transition-colors cursor-pointer whitespace-nowrap"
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
                    className="inline-flex items-center justify-center rounded-lg border border-[#232328] bg-[#18181C] p-2 text-zinc-300 hover:border-[#34343C] hover:text-zinc-100 transition-colors cursor-pointer"
                    aria-label={`Update /${site.slug}`}
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="rounded-xl border border-[#222228] bg-[#111114] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#1C1C22] text-xs font-medium text-zinc-500">
                  <th className="py-3 pl-5 pr-4">Site</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4 text-right">Size</th>
                  <th className="py-3 px-4">Updated</th>
                  <th className="py-3 pl-4 pr-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#1C1C22]">
                {filtered.map((site) => (
                  <tr
                    key={site.slug}
                    className="hover:bg-[#16161B] transition-colors"
                  >
                    <td className="py-3.5 pl-5 pr-4">
                      <button
                        type="button"
                        onClick={() => onSelectDetails(site)}
                        className="font-mono text-sm font-medium text-zinc-100 hover:text-[#229ED9] cursor-pointer"
                      >
                        /{site.slug}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-zinc-400 uppercase">
                      {site.type}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono text-xs text-zinc-300 tabular-nums whitespace-nowrap">
                      {formatBytes(site.totalSize)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-zinc-400 tabular-nums whitespace-nowrap">
                      {formatDate(site.updatedAt)}
                    </td>
                    <td className="py-3.5 pl-4 pr-5">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => onOpenLive(site.slug)}
                          className="rounded-md bg-[#229ED9] px-2.5 py-1.5 text-xs font-semibold text-[#04131C] hover:bg-[#1D8EC4] cursor-pointer whitespace-nowrap"
                        >
                          Preview
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCopy(site.slug)}
                          className="rounded-md border border-[#232328] bg-[#18181C] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer whitespace-nowrap"
                        >
                          {copiedSlug === site.slug ? 'Copied' : 'Copy'}
                        </button>
                        <button
                          type="button"
                          onClick={() => onSelectDetails(site)}
                          className="rounded-md border border-[#232328] bg-[#18181C] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer whitespace-nowrap"
                        >
                          Manage
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
