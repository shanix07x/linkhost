import { useState } from 'react';
import { Copy, Check, ArrowRight } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { DEFAULT_CHAT_ID_HINT } from '../lib/constants';
import type { BackendMode } from '../types';

interface SetupGuideViewProps {
  backendMode: BackendMode;
  workerUrl: string;
  onChangeBackendMode: (mode: BackendMode) => void;
  onChangeWorkerUrl: (url: string) => void;
  onOpenFiles: () => void;
}

export function SetupGuideView({
  backendMode,
  workerUrl,
  onChangeBackendMode,
  onChangeWorkerUrl,
  onOpenFiles,
}: SetupGuideViewProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function copyVal(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1500);
    } catch {
      // Clipboard blocked
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Setup Guide"
        description="Follow these 3 simple steps to put your hosting platform online."
        action={
          <button
            type="button"
            onClick={onOpenFiles}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#232328] bg-[#18181C] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer whitespace-nowrap"
          >
            Open Hosting Files
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        }
      />

      <div className="max-w-3xl space-y-5">
        {/* Step 1 */}
        <section className="rounded-2xl border border-[#232328] bg-[#111114] p-6 space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#229ED9]/15 border border-[#229ED9]/30 font-mono text-xs font-semibold text-[#229ED9]">
              1
            </span>
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Create a Cloudflare Worker &amp; KV
              </h2>
              <p className="mt-1 text-sm text-zinc-400 leading-relaxed">
                Open Cloudflare Dashboard → Workers &amp; Pages. Create a KV namespace named <code className="text-zinc-200">SITES_KV</code>, then create a Worker and paste <code className="text-zinc-200">worker.js</code>.
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#232328] bg-[#0A0A0C] divide-y divide-[#1F1F24]">
            {[
              { key: 'kv', name: 'SITES_KV', desc: 'KV Namespace Binding' },
              { key: 'token', name: 'BOT_TOKEN', desc: 'Secret — paste your BotFather token' },
              { key: 'chat', name: 'CHAT_ID', desc: DEFAULT_CHAT_ID_HINT, copyValue: DEFAULT_CHAT_ID_HINT },
              { key: 'origin', name: 'ALLOWED_ORIGIN', desc: 'Your Vercel site URL (from Step 2)' },
            ].map((item) => (
              <div key={item.key} className="flex items-center justify-between gap-4 px-4 py-3">
                <div className="min-w-0">
                  <div className="font-mono text-xs font-semibold text-zinc-100">{item.name}</div>
                  <div className="text-xs text-zinc-500 mt-0.5 truncate">{item.desc}</div>
                </div>
                <button
                  type="button"
                  onClick={() => copyVal(item.key, item.copyValue || item.name)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#232328] bg-[#141418] px-2.5 py-1 text-xs text-zinc-300 hover:bg-[#1C1C22] cursor-pointer shrink-0"
                >
                  {copiedKey === item.key ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* Step 2 */}
        <section className="rounded-2xl border border-[#232328] bg-[#111114] p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#229ED9]/15 border border-[#229ED9]/30 font-mono text-xs font-semibold text-[#229ED9]">
              2
            </span>
            <div className="space-y-1.5">
              <h2 className="text-base font-semibold text-zinc-100">
                Upload index.html &amp; vercel.json to Vercel
              </h2>
              <p className="text-sm text-zinc-400 leading-relaxed">
                Go to <strong className="font-medium text-zinc-200">Hosting Files</strong>, enter your Worker URL at the top, download <code className="text-zinc-200">index.html</code> and <code className="text-zinc-200">vercel.json</code>, and deploy them to Vercel.
              </p>
            </div>
          </div>
        </section>

        {/* Step 3 */}
        <section className="rounded-2xl border border-[#232328] bg-[#111114] p-6 space-y-4">
          <div className="flex items-start gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#229ED9]/15 border border-[#229ED9]/30 font-mono text-xs font-semibold text-[#229ED9]">
              3
            </span>
            <div>
              <h2 className="text-base font-semibold text-zinc-100">
                Add your Vercel URL to ALLOWED_ORIGIN
              </h2>
              <p className="mt-1 text-sm text-zinc-400 leading-relaxed">
                Copy your live Vercel domain (example: <code className="text-zinc-200">https://shanihost.vercel.app</code>) and save it in your Cloudflare Worker settings under <code className="text-zinc-200">ALLOWED_ORIGIN</code>. Done!
              </p>
            </div>
          </div>
        </section>

        {/* Optional Live Worker connection */}
        <section className="rounded-2xl border border-[#232328] bg-[#111114] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                Dashboard connection
              </h2>
              <p className="mt-0.5 text-xs text-zinc-500">
                Switch to Live Worker once you have deployed worker.js.
              </p>
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#0A0A0C] p-1 border border-[#232328]">
              <button
                type="button"
                onClick={() => onChangeBackendMode('local')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  backendMode === 'local'
                    ? 'bg-[#1B1B20] text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Local Preview
              </button>
              <button
                type="button"
                onClick={() => onChangeBackendMode('worker')}
                className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer transition-colors whitespace-nowrap ${
                  backendMode === 'worker'
                    ? 'bg-[#1B1B20] text-zinc-50'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Live Worker
              </button>
            </div>
          </div>

          {backendMode === 'worker' && (
            <input
              type="url"
              value={workerUrl}
              onChange={(e) => onChangeWorkerUrl(e.target.value)}
              placeholder="https://my-worker.workers.dev"
              className="w-full rounded-lg border border-[#232328] bg-[#0A0A0C] px-3.5 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-[#229ED9] focus:outline-none"
            />
          )}
        </section>
      </div>
    </div>
  );
}
