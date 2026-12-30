import { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Upload,
  FileCode2,
  FolderArchive,
  Code2,
  Loader2,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { PageHeader } from './PageHeader';
import {
  CLIENT_CHUNK_SIZE,
  STARTER_HTML_TEMPLATE,
  formatBytes,
  normalizeSlug,
} from '../lib/constants';
import { generateSampleZipFile } from '../lib/zipRenderer';
import type {
  SlugCheckResult,
  SiteType,
  UploadMode,
  UploadProgress,
} from '../types';

interface DeployPanelProps {
  updatingSlug: string | null;
  onCancelUpdate: () => void;
  onCheckSlug: (slug: string) => Promise<SlugCheckResult>;
  onDeploy: (params: {
    slug: string;
    type: SiteType;
    blob: Blob;
    filename: string;
    isUpdate: boolean;
    onProgress: (p: UploadProgress) => void;
  }) => Promise<void>;
  onPreviewSlug: (slug: string) => Promise<void>;
}

export function DeployPanel({
  updatingSlug,
  onCancelUpdate,
  onCheckSlug,
  onDeploy,
  onPreviewSlug,
}: DeployPanelProps) {
  const [slugInput, setSlugInput] = useState('');
  const [slugStatus, setSlugStatus] = useState<{
    checking: boolean;
    result: SlugCheckResult | null;
  }>({ checking: false, result: null });

  const [uploadMode, setUploadMode] = useState<UploadMode>('html');
  const [htmlFile, setHtmlFile] = useState<File | null>(null);
  const [zipFile, setZipFile] = useState<File | null>(null);
  const [pastedHtml, setPastedHtml] = useState('');
  const [dragging, setDragging] = useState(false);

  const [deploying, setDeploying] = useState(false);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState('');
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [generatingSample, setGeneratingSample] = useState(false);

  const htmlInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const domainHost =
    typeof window !== 'undefined' ? window.location.host : 'your-domain.vercel.app';

  useEffect(() => {
    if (updatingSlug) {
      setSlugInput(updatingSlug);
      setSlugStatus({
        checking: false,
        result: { available: true, message: 'Ready to replace files' },
      });
      setPublishedSlug(null);
      setError('');
    }
  }, [updatingSlug]);

  useEffect(() => {
    if (updatingSlug) return;
    const slug = normalizeSlug(slugInput);
    if (!slug) {
      setSlugStatus({ checking: false, result: null });
      return;
    }

    setSlugStatus({ checking: true, result: null });
    const timer = window.setTimeout(async () => {
      try {
        const result = await onCheckSlug(slug);
        setSlugStatus({ checking: false, result });
      } catch {
        setSlugStatus({
          checking: false,
          result: { available: false, message: 'Could not check availability' },
        });
      }
    }, 260);

    return () => window.clearTimeout(timer);
  }, [slugInput, updatingSlug, onCheckSlug]);

  async function handleLoadSampleZip() {
    setGeneratingSample(true);
    setError('');
    try {
      const file = await generateSampleZipFile();
      setZipFile(file);
      setUploadMode('zip');
      if (!updatingSlug && !slugInput) setSlugInput('northwind-notes');
    } catch {
      setError('Could not create sample ZIP.');
    } finally {
      setGeneratingSample(false);
    }
  }

  function handleInsertStarterHtml() {
    setPastedHtml(STARTER_HTML_TEMPLATE);
    setUploadMode('paste');
    if (!updatingSlug && !slugInput) setSlugInput('studio-harbor');
  }

  function handleDropFile(file: File | undefined) {
    setDragging(false);
    if (!file) return;
    setError('');
    if (uploadMode === 'zip' || file.name.toLowerCase().endsWith('.zip')) {
      setUploadMode('zip');
      setZipFile(file);
    } else {
      setUploadMode('html');
      setHtmlFile(file);
    }
  }

  async function handleDeployClick() {
    setError('');
    setPublishedSlug(null);

    const slug = updatingSlug || normalizeSlug(slugInput);
    if (!slug) {
      setError('Choose a link name first.');
      return;
    }
    if (!updatingSlug && !slugStatus.result?.available) {
      setError('Choose an available link name first.');
      return;
    }

    let blob: Blob;
    let type: SiteType;
    let filename: string;

    if (uploadMode === 'html') {
      if (!htmlFile) {
        setError('Choose an .html file to upload.');
        return;
      }
      blob = htmlFile;
      type = 'html';
      filename = htmlFile.name;
    } else if (uploadMode === 'zip') {
      if (!zipFile) {
        setError('Choose a .zip folder to upload.');
        return;
      }
      blob = zipFile;
      type = 'zip';
      filename = zipFile.name;
    } else {
      const code = pastedHtml.trim();
      if (!code) {
        setError('Paste your HTML code first.');
        return;
      }
      blob = new Blob([code], { type: 'text/html' });
      type = 'html';
      filename = `${slug}.html`;
    }

    setDeploying(true);
    setProgress({
      percent: 0,
      label: 'Preparing files...',
      currentChunk: 0,
      totalChunks: Math.max(1, Math.ceil(blob.size / CLIENT_CHUNK_SIZE)),
    });

    try {
      await onDeploy({
        slug,
        type,
        blob,
        filename,
        isUpdate: Boolean(updatingSlug),
        onProgress: setProgress,
      });
      setPublishedSlug(slug);
      if (updatingSlug) {
        onCancelUpdate();
      } else {
        setSlugInput('');
        setSlugStatus({ checking: false, result: null });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Deploy failed.');
    } finally {
      setDeploying(false);
    }
  }

  const activeFileSize =
    uploadMode === 'html'
      ? htmlFile?.size || 0
      : uploadMode === 'zip'
      ? zipFile?.size || 0
      : new Blob([pastedHtml]).size;

  return (
    <div className="space-y-6">
      <PageHeader
        title={updatingSlug ? `Update /${updatingSlug}` : 'New Site'}
        description={
          updatingSlug
            ? 'Upload new files to replace this live website.'
            : 'Choose a custom link, add your files, and publish immediately.'
        }
        action={
          updatingSlug ? (
            <button
              type="button"
              onClick={() => {
                onCancelUpdate();
                setSlugInput('');
                setSlugStatus({ checking: false, result: null });
              }}
              className="rounded-lg border border-[#232328] bg-[#18181C] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer"
            >
              Cancel Update
            </button>
          ) : undefined
        }
      />

      <div className="max-w-3xl space-y-5">
        {/* Step 1: Link name */}
        <section className="rounded-2xl border border-[#232328] bg-[#111114] p-6">
          <label
            htmlFor="custom-slug"
            className="block text-sm font-semibold text-zinc-100 mb-1"
          >
            1. Pick your link name
          </label>
          <p className="text-xs text-zinc-500 mb-4">
            Letters, numbers, and hyphens only. Example: my-portfolio
          </p>
          <div className="flex items-stretch rounded-lg border border-[#232328] bg-[#0A0A0C] focus-within:border-[#229ED9] overflow-hidden">
            <span className="hidden sm:flex items-center border-r border-[#232328] px-3.5 font-mono text-sm text-zinc-500 whitespace-nowrap select-none">
              {domainHost}/
            </span>
            <input
              id="custom-slug"
              type="text"
              value={slugInput}
              disabled={Boolean(updatingSlug)}
              onChange={(e) => setSlugInput(normalizeSlug(e.target.value))}
              placeholder="my-website"
              autoComplete="off"
              className="flex-1 bg-transparent px-3.5 py-2.5 font-mono text-sm text-zinc-50 placeholder:text-zinc-600 focus:outline-none disabled:opacity-60"
            />
          </div>

          <div className="mt-2.5 min-h-[20px] flex items-center gap-2 text-xs">
            {slugStatus.checking && (
              <>
                <Loader2 className="h-3.5 w-3.5 text-zinc-400 animate-spin" />
                <span className="text-zinc-400">Checking availability...</span>
              </>
            )}
            {!slugStatus.checking && slugStatus.result && (
              <>
                {slugStatus.result.available ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                ) : (
                  <XCircle className="h-3.5 w-3.5 text-red-400 shrink-0" />
                )}
                <span
                  className={
                    slugStatus.result.available ? 'text-emerald-400' : 'text-red-400'
                  }
                >
                  {slugStatus.result.message}
                </span>
              </>
            )}
          </div>
        </section>

        {/* Step 2: Files */}
        <section className="rounded-2xl border border-[#232328] bg-[#111114] p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-zinc-100">
                2. Add your website files
              </h2>
              <p className="text-xs text-zinc-500 mt-0.5">
                Single HTML page, full ZIP folder, or pasted code.
              </p>
            </div>

            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={handleLoadSampleZip}
                disabled={generatingSample}
                className="text-[#229ED9] hover:underline font-medium cursor-pointer disabled:opacity-50"
              >
                {generatingSample ? 'Preparing...' : 'Try sample ZIP'}
              </button>
              <span className="text-zinc-700" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={handleInsertStarterHtml}
                className="text-[#229ED9] hover:underline font-medium cursor-pointer"
              >
                Try sample HTML
              </button>
            </div>
          </div>

          <div
            className="inline-flex flex-wrap gap-1 rounded-lg bg-[#0A0A0C] p-1 border border-[#232328]"
            role="tablist"
          >
            {[
              { id: 'html' as const, label: 'HTML File', icon: FileCode2 },
              { id: 'zip' as const, label: 'ZIP Folder', icon: FolderArchive },
              { id: 'paste' as const, label: 'Paste Code', icon: Code2 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = uploadMode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    setUploadMode(tab.id);
                    setError('');
                  }}
                  className={`flex items-center gap-2 rounded-md px-3.5 py-2 text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#1B1B20] text-zinc-50'
                      : 'text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {uploadMode === 'html' && (
            <div
              onClick={() => htmlInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                handleDropFile(e.dataTransfer.files[0]);
              }}
              className={`rounded-xl border border-dashed px-6 py-11 text-center cursor-pointer transition-colors ${
                dragging
                  ? 'border-[#229ED9] bg-[#229ED9]/5'
                  : 'border-[#2F2F37] bg-[#0A0A0C] hover:border-[#42424E]'
              }`}
            >
              <input
                ref={htmlInputRef}
                type="file"
                accept=".html,.htm,text/html"
                className="hidden"
                onChange={(e) => setHtmlFile(e.target.files?.[0] || null)}
              />
              <Upload className="h-6 w-6 text-zinc-500 mx-auto mb-3" />
              <div className="text-sm font-medium text-zinc-200">
                {htmlFile ? htmlFile.name : 'Click or drag your .html file here'}
              </div>
              <div className="mt-1 text-xs text-zinc-500 font-mono tabular-nums">
                {htmlFile ? formatBytes(htmlFile.size) : 'Single-page HTML website'}
              </div>
            </div>
          )}

          {uploadMode === 'zip' && (
            <div
              onClick={() => zipInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                handleDropFile(e.dataTransfer.files[0]);
              }}
              className={`rounded-xl border border-dashed px-6 py-11 text-center cursor-pointer transition-colors ${
                dragging
                  ? 'border-[#229ED9] bg-[#229ED9]/5'
                  : 'border-[#2F2F37] bg-[#0A0A0C] hover:border-[#42424E]'
              }`}
            >
              <input
                ref={zipInputRef}
                type="file"
                accept=".zip,application/zip"
                className="hidden"
                onChange={(e) => setZipFile(e.target.files?.[0] || null)}
              />
              <FolderArchive className="h-6 w-6 text-zinc-500 mx-auto mb-3" />
              <div className="text-sm font-medium text-zinc-200">
                {zipFile ? zipFile.name : 'Click or drag your .zip folder here'}
              </div>
              <div className="mt-1 text-xs text-zinc-500">
                {zipFile
                  ? `${formatBytes(zipFile.size)} · Ready to publish`
                  : 'Include index.html with CSS, JS, and images (large files auto-split)'}
              </div>
            </div>
          )}

          {uploadMode === 'paste' && (
            <textarea
              value={pastedHtml}
              onChange={(e) => setPastedHtml(e.target.value)}
              placeholder="<!doctype html><html><body><h1>Hello world</h1></body></html>"
              rows={10}
              spellCheck={false}
              className="w-full rounded-xl border border-[#232328] bg-[#0A0A0C] p-4 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 leading-relaxed focus:border-[#229ED9] focus:outline-none resize-y"
            />
          )}
        </section>

        {/* Step 3: Publish action */}
        <section className="rounded-2xl border border-[#232328] bg-[#111114] p-6 space-y-4">
          {progress && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">{progress.label}</span>
                <span className="font-mono text-zinc-400 tabular-nums">
                  {progress.percent}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#0A0A0C] overflow-hidden border border-[#232328]">
                <div
                  className="h-full bg-[#229ED9] transition-transform duration-200 origin-left"
                  style={{ transform: `scaleX(${progress.percent / 100})` }}
                />
              </div>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/10 px-3.5 py-2.5 text-sm text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {publishedSlug && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">
              <span className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Live at <span className="font-mono text-emerald-200">/{publishedSlug}</span>
              </span>
              <button
                type="button"
                onClick={() => onPreviewSlug(publishedSlug)}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 px-3 py-1 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 cursor-pointer"
              >
                Open Site
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-xs text-zinc-500 font-mono tabular-nums">
              {activeFileSize > 0 ? formatBytes(activeFileSize) : 'Step 3 of 3'}
            </span>
            <button
              type="button"
              disabled={deploying}
              onClick={handleDeployClick}
              className="inline-flex items-center gap-2 rounded-lg bg-[#229ED9] px-6 py-2.5 text-sm font-semibold text-[#04131C] hover:bg-[#1D8EC4] transition-colors disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              {deploying && <Loader2 className="h-4 w-4 animate-spin" />}
              {deploying
                ? 'Publishing...'
                : updatingSlug
                ? 'Save Changes'
                : 'Deploy Website'}
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
