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
  Eye,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { PageHeader } from './PageHeader';
import {
  CLIENT_CHUNK_SIZE,
  STARTER_HTML_TEMPLATE,
  formatBytes,
  normalizeSlug,
} from '../lib/constants';
import { generateSlugIdea } from '../lib/slugIdeas';
import { generateSampleZipFile, renderZipToSandboxedHtml } from '../lib/zipRenderer';
import type {
  PreviewTarget,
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
  onPreviewDraft: (target: PreviewTarget) => void;
}

export function DeployPanel({
  updatingSlug,
  onCancelUpdate,
  onCheckSlug,
  onDeploy,
  onPreviewSlug,
  onPreviewDraft,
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
  const [previewingDraft, setPreviewingDraft] = useState(false);
  const [progress, setProgress] = useState<UploadProgress | null>(null);
  const [error, setError] = useState('');
  const [publishedSlug, setPublishedSlug] = useState<string | null>(null);
  const [generatingSample, setGeneratingSample] = useState(false);

  const htmlInputRef = useRef<HTMLInputElement>(null);
  const zipInputRef = useRef<HTMLInputElement>(null);
  const domainHost =
    typeof window !== 'undefined' ? window.location.host : 'shanihost.vercel.app';

  useEffect(() => {
    if (updatingSlug) {
      setSlugInput(updatingSlug);
      setSlugStatus({
        checking: false,
        result: { available: true, message: 'Ready to replace live files' },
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

  const activeFileSize =
    uploadMode === 'html'
      ? htmlFile?.size || 0
      : uploadMode === 'zip'
      ? zipFile?.size || 0
      : new Blob([pastedHtml]).size;

  const hasSource =
    (uploadMode === 'html' && Boolean(htmlFile)) ||
    (uploadMode === 'zip' && Boolean(zipFile)) ||
    (uploadMode === 'paste' && pastedHtml.trim().length > 0);

  const plannedChunks = activeFileSize
    ? Math.max(1, Math.ceil(activeFileSize / CLIENT_CHUNK_SIZE))
    : 0;

  const effectiveSlug = updatingSlug || normalizeSlug(slugInput);

  async function handlePreviewBeforePublish() {
    if (!hasSource) return;
    setError('');
    setPreviewingDraft(true);
    try {
      const labelSlug = effectiveSlug || 'draft-preview';
      if (uploadMode === 'html' && htmlFile) {
        const html = await htmlFile.text();
        onPreviewDraft({
          slug: labelSlug,
          type: 'html',
          html,
          totalSize: htmlFile.size,
          assetCount: 1,
          blobUrls: [],
          isDraft: true,
        });
      } else if (uploadMode === 'zip' && zipFile) {
        const buffer = await zipFile.arrayBuffer();
        const rendered = await renderZipToSandboxedHtml(buffer);
        onPreviewDraft({
          slug: labelSlug,
          type: 'zip',
          html: rendered.html,
          totalSize: zipFile.size,
          assetCount: rendered.assetCount,
          blobUrls: rendered.blobUrls,
          isDraft: true,
        });
      } else {
        onPreviewDraft({
          slug: labelSlug,
          type: 'html',
          html: pastedHtml,
          totalSize: new Blob([pastedHtml]).size,
          assetCount: 1,
          blobUrls: [],
          isDraft: true,
        });
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not preview selected bundle.'
      );
    } finally {
      setPreviewingDraft(false);
    }
  }

  async function handleDeployClick() {
    setError('');
    setPublishedSlug(null);

    if (!effectiveSlug) {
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
      filename = `${effectiveSlug}.html`;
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
        slug: effectiveSlug,
        type,
        blob,
        filename,
        isUpdate: Boolean(updatingSlug),
        onProgress: setProgress,
      });
      setPublishedSlug(effectiveSlug);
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

  return (
    <div className="space-y-6">
      <PageHeader
        title={updatingSlug ? `Update /${updatingSlug}` : 'New Site'}
        description={
          updatingSlug
            ? 'Upload replacement files to update this live website.'
            : 'Claim a link, drop your website files, and preview before going live.'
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left column: 2-step form */}
        <div className="lg:col-span-8 space-y-5">
          {/* Step 1: Link name */}
          <section className="rounded-2xl border border-[#222228] bg-[#111114] p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
              <label
                htmlFor="custom-slug"
                className="text-sm font-semibold text-zinc-100"
              >
                1. Custom Link
              </label>
              {!updatingSlug && (
                <button
                  type="button"
                  onClick={() => setSlugInput(generateSlugIdea())}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#229ED9] hover:underline cursor-pointer"
                >
                  <Shuffle className="h-3 w-3" />
                  Suggest name
                </button>
              )}
            </div>
            <p className="text-xs text-zinc-500 mb-4">
              Lowercase letters, numbers, and hyphens only.
            </p>
            <div className="flex items-stretch rounded-lg border border-[#232328] bg-[#09090B] focus-within:border-[#229ED9] overflow-hidden">
              <span className="hidden sm:flex items-center border-r border-[#232328] px-3.5 font-mono text-xs text-zinc-500 whitespace-nowrap select-none">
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

          {/* Step 2: Upload / paste source */}
          <section className="rounded-2xl border border-[#222228] bg-[#111114] p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-zinc-100">
                  2. Website Files
                </h2>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Choose a single HTML page, a ZIP folder, or paste markup.
                </p>
              </div>

              <div className="flex items-center gap-3 text-xs">
                <button
                  type="button"
                  onClick={handleLoadSampleZip}
                  disabled={generatingSample}
                  className="text-[#229ED9] hover:underline font-medium cursor-pointer disabled:opacity-50"
                >
                  {generatingSample ? 'Preparing...' : 'Sample ZIP'}
                </button>
                <span className="text-zinc-700" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleInsertStarterHtml}
                  className="text-[#229ED9] hover:underline font-medium cursor-pointer"
                >
                  Sample HTML
                </button>
              </div>
            </div>

            <div
              className="inline-flex flex-wrap gap-1 rounded-lg bg-[#09090B] p-1 border border-[#232328]"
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
                        ? 'bg-[#1C1C22] text-zinc-50'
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
                className={`rounded-xl border border-dashed px-6 py-12 text-center cursor-pointer transition-colors ${
                  dragging
                    ? 'border-[#229ED9] bg-[#229ED9]/5'
                    : 'border-[#2F2F37] bg-[#09090B] hover:border-[#42424E]'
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
                  {htmlFile ? formatBytes(htmlFile.size) : 'Single-page static HTML'}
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
                className={`rounded-xl border border-dashed px-6 py-12 text-center cursor-pointer transition-colors ${
                  dragging
                    ? 'border-[#229ED9] bg-[#229ED9]/5'
                    : 'border-[#2F2F37] bg-[#09090B] hover:border-[#42424E]'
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
                    : 'Include index.html with CSS, JS, images, and fonts'}
                </div>
              </div>
            )}

            {uploadMode === 'paste' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs text-zinc-500">
                  <span className="font-mono tabular-nums">
                    {formatBytes(new Blob([pastedHtml]).size)}
                  </span>
                  {pastedHtml && (
                    <button
                      type="button"
                      onClick={() => setPastedHtml('')}
                      className="inline-flex items-center gap-1 text-zinc-400 hover:text-zinc-200 cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear
                    </button>
                  )}
                </div>
                <textarea
                  value={pastedHtml}
                  onChange={(e) => setPastedHtml(e.target.value)}
                  placeholder="<!doctype html><html><body><h1>Hello world</h1></body></html>"
                  rows={12}
                  spellCheck={false}
                  className="w-full rounded-xl border border-[#232328] bg-[#09090B] p-4 font-mono text-xs text-zinc-100 placeholder:text-zinc-600 leading-relaxed focus:border-[#229ED9] focus:outline-none resize-y"
                />
              </div>
            )}
          </section>
        </div>

        {/* Right column: Publish summary card */}
        <aside className="lg:col-span-4 lg:sticky lg:top-8 rounded-2xl border border-[#222228] bg-[#111114] p-6 space-y-5">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">
              Publish Summary
            </h2>
            <p className="mt-1 font-mono text-xs text-zinc-400 break-all">
              {effectiveSlug ? `${domainHost}/${effectiveSlug}` : 'Choose a link name'}
            </p>
          </div>

          <dl className="space-y-3 border-t border-b border-[#1F1F24] py-4 text-xs">
            <div className="flex items-center justify-between">
              <dt className="text-zinc-500">Format</dt>
              <dd className="font-mono text-zinc-200 uppercase">
                {uploadMode === 'zip' ? 'ZIP' : 'HTML'}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-zinc-500">Size</dt>
              <dd className="font-mono text-zinc-200 tabular-nums">
                {activeFileSize > 0 ? formatBytes(activeFileSize) : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-zinc-500">Upload parts</dt>
              <dd className="font-mono text-zinc-200 tabular-nums">
                {plannedChunks > 0 ? plannedChunks : '—'}
              </dd>
            </div>
          </dl>

          {progress && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-zinc-300">{progress.label}</span>
                <span className="font-mono text-zinc-400 tabular-nums">
                  {progress.percent}%
                </span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-[#09090B] overflow-hidden border border-[#232328]">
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
              className="flex items-start gap-2 rounded-lg border border-red-500/25 bg-red-500/10 px-3 py-2.5 text-xs leading-relaxed text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {publishedSlug && (
            <div className="space-y-2.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-3.5 py-3 text-xs text-emerald-300">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span className="truncate">
                  Live at <span className="font-mono text-emerald-200">/{publishedSlug}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={() => onPreviewSlug(publishedSlug)}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-md bg-emerald-500/20 border border-emerald-400/30 px-3 py-1.5 text-xs font-semibold text-emerald-100 hover:bg-emerald-500/30 cursor-pointer"
              >
                Open Site
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={!hasSource || previewingDraft}
              onClick={handlePreviewBeforePublish}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[#232328] bg-[#18181C] px-4 py-2.5 text-xs font-medium text-zinc-200 hover:border-[#34343C] transition-colors disabled:opacity-40 cursor-pointer"
            >
              {previewingDraft ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Eye className="h-3.5 w-3.5" />
              )}
              Preview Draft
            </button>

            <button
              type="button"
              disabled={deploying}
              onClick={handleDeployClick}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#229ED9] px-5 py-2.5 text-sm font-semibold text-[#04131C] hover:bg-[#1D8EC4] transition-colors disabled:opacity-50 cursor-pointer"
            >
              {deploying && <Loader2 className="h-4 w-4 animate-spin" />}
              {deploying
                ? 'Publishing...'
                : updatingSlug
                ? 'Save Changes'
                : 'Deploy Website'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
}
