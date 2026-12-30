import { useMemo } from 'react';
import { Download, LogOut } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { formatBytes } from '../lib/constants';
import type { SiteRecord } from '../types';

interface AccountViewProps {
  username: string;
  sites: SiteRecord[];
  onExportDirectory: () => void;
  onLogout: () => void;
}

export function AccountView({
  username,
  sites,
  onExportDirectory,
  onLogout,
}: AccountViewProps) {
  const initial = (username || 'U').slice(0, 1).toUpperCase();

  const breakdown = useMemo(() => {
    const htmlBytes = sites
      .filter((s) => s.type === 'html')
      .reduce((acc, s) => acc + (s.totalSize || 0), 0);
    const zipBytes = sites
      .filter((s) => s.type === 'zip')
      .reduce((acc, s) => acc + (s.totalSize || 0), 0);
    const total = htmlBytes + zipBytes;
    const htmlPct = total > 0 ? Math.round((htmlBytes / total) * 100) : 0;
    const zipPct = total > 0 ? 100 - htmlPct : 0;
    return { htmlBytes, zipBytes, total, htmlPct, zipPct };
  }, [sites]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account"
        description="Review your creator profile, storage usage, and site backups."
      />

      <div className="max-w-2xl space-y-5">
        <section className="rounded-2xl border border-[#222228] bg-[#111114] p-6 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#2C2C36] bg-[#1A1A20] text-lg font-bold text-zinc-100">
              {initial}
            </div>
            <div>
              <div className="font-mono text-base font-semibold text-zinc-50">
                @{username}
              </div>
              <div className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                {sites.length} published {sites.length === 1 ? 'site' : 'sites'}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="inline-flex items-center gap-2 rounded-lg border border-[#232328] bg-[#18181C] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </section>

        <section className="rounded-2xl border border-[#222228] bg-[#111114] p-6 space-y-4">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="text-sm font-semibold text-zinc-100">Storage Breakdown</h2>
            <span className="font-mono text-sm font-semibold text-zinc-50 tabular-nums">
              {formatBytes(breakdown.total)}
            </span>
          </div>

          <div className="h-2.5 w-full rounded-full bg-[#09090B] border border-[#1F1F24] overflow-hidden flex">
            {breakdown.htmlPct > 0 && (
              <div
                className="h-full bg-[#229ED9]"
                style={{ width: `${breakdown.htmlPct}%` }}
              />
            )}
            {breakdown.zipPct > 0 && (
              <div
                className="h-full bg-emerald-500"
                style={{ width: `${breakdown.zipPct}%` }}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-zinc-400">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-sm bg-[#229ED9]" aria-hidden="true" />
              <span>HTML</span>
              <span className="font-mono text-zinc-200 tabular-nums">
                {formatBytes(breakdown.htmlBytes)}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-sm bg-emerald-500" aria-hidden="true" />
              <span>ZIP</span>
              <span className="font-mono text-zinc-200 tabular-nums">
                {formatBytes(breakdown.zipBytes)}
              </span>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#222228] bg-[#111114] p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Export Site List</h2>
            <p className="mt-1 text-xs text-zinc-500">
              Download a JSON backup containing your published links and file metadata.
            </p>
          </div>
          <button
            type="button"
            disabled={sites.length === 0}
            onClick={onExportDirectory}
            className="inline-flex items-center gap-2 rounded-lg border border-[#232328] bg-[#18181C] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-[#34343C] disabled:opacity-40 cursor-pointer whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export JSON
          </button>
        </section>
      </div>
    </div>
  );
}
