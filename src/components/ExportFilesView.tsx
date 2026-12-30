import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import { Copy, Check, Download, FolderArchive } from 'lucide-react';
import { PageHeader } from './PageHeader';
import { DEPLOY_BUNDLE_FILES, type DeployBundleFile } from '../data/deployTemplates';
import { formatBytes } from '../lib/constants';

interface ExportFilesViewProps {
  workerUrl: string;
  onChangeWorkerUrl: (url: string) => void;
}

export function ExportFilesView({
  workerUrl,
  onChangeWorkerUrl,
}: ExportFilesViewProps) {
  const [selectedId, setSelectedId] = useState<DeployBundleFile['id']>('worker');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [downloadingAll, setDownloadingAll] = useState(false);

  const selectedFile = useMemo(
    () => DEPLOY_BUNDLE_FILES.find((f) => f.id === selectedId) || DEPLOY_BUNDLE_FILES[0],
    [selectedId]
  );

  const content = useMemo(
    () => selectedFile.getContent(workerUrl),
    [selectedFile, workerUrl]
  );
  const lines = useMemo(() => content.split('\n'), [content]);
  const byteSize = useMemo(() => new Blob([content]).size, [content]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(selectedFile.id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // Clipboard blocked
    }
  }

  function triggerDownload(blob: Blob, filename: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  function handleDownloadSingle() {
    const mime =
      selectedFile.language === 'json'
        ? 'application/json'
        : selectedFile.language === 'html'
        ? 'text/html'
        : 'text/javascript';
    triggerDownload(new Blob([content], { type: mime }), selectedFile.filename);
  }

  async function handleDownloadAllZip() {
    setDownloadingAll(true);
    try {
      const zip = new JSZip();
      for (const file of DEPLOY_BUNDLE_FILES) {
        zip.file(file.filename, file.getContent(workerUrl));
      }
      const blob = await zip.generateAsync({ type: 'blob' });
      triggerDownload(blob, 'linkhost-files.zip');
    } finally {
      setDownloadingAll(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Hosting Files"
        description="Copy or download the 3 complete files to run LinkHost on Cloudflare Workers and Vercel."
        action={
          <button
            type="button"
            disabled={downloadingAll}
            onClick={handleDownloadAllZip}
            className="inline-flex items-center gap-2 rounded-lg bg-[#229ED9] px-4 py-2 text-sm font-semibold text-[#04131C] hover:bg-[#1D8EC4] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
          >
            <FolderArchive className="h-4 w-4" />
            {downloadingAll ? 'Packing...' : 'Download All (.zip)'}
          </button>
        }
      />

      {/* Quick Worker URL input */}
      <div className="rounded-xl border border-[#232328] bg-[#111114] p-4 flex flex-col sm:flex-row sm:items-center gap-3">
        <label
          htmlFor="export-worker-url"
          className="text-sm font-medium text-zinc-200 whitespace-nowrap"
        >
          Your Worker URL
        </label>
        <input
          id="export-worker-url"
          type="url"
          value={workerUrl}
          onChange={(e) => onChangeWorkerUrl(e.target.value)}
          placeholder="https://my-worker.workers.dev"
          className="flex-1 rounded-lg border border-[#232328] bg-[#0A0A0C] px-3.5 py-2 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-[#229ED9] focus:outline-none"
        />
      </div>

      {/* Code frame */}
      <section className="rounded-2xl border border-[#232328] bg-[#111114] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#1F1F24] px-4 py-3">
          <div className="flex items-center gap-1 rounded-lg bg-[#0A0A0C] p-1 border border-[#232328]" role="tablist">
            {DEPLOY_BUNDLE_FILES.map((file) => {
              const active = file.id === selectedId;
              return (
                <button
                  key={file.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setSelectedId(file.id)}
                  className={`rounded-md px-3 py-1.5 font-mono text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1B1B20] text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  {file.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <span className="hidden sm:inline font-mono text-xs text-zinc-500 tabular-nums mr-1">
              {lines.length} lines · {formatBytes(byteSize)}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#232328] bg-[#18181C] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer whitespace-nowrap"
            >
              {copiedId === selectedFile.id ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy Code
                </>
              )}
            </button>
            <button
              type="button"
              onClick={handleDownloadSingle}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#232328] bg-[#18181C] px-3 py-1.5 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              Download
            </button>
          </div>
        </div>

        <div className="max-h-[560px] overflow-auto bg-[#0A0A0C]">
          <pre className="py-4 text-xs leading-6 font-mono text-zinc-200">
            <code>
              {lines.map((line, index) => (
                <div key={index} className="flex px-4 hover:bg-[#131317]">
                  <span className="w-10 shrink-0 select-none pr-4 text-right text-zinc-600 tabular-nums">
                    {index + 1}
                  </span>
                  <span className="whitespace-pre">{line || ' '}</span>
                </div>
              ))}
            </code>
          </pre>
        </div>
      </section>
    </div>
  );
}
