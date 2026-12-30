import { useEffect, useState } from 'react';
import { Loader2, ArrowLeft } from 'lucide-react';
import { workerFetchSiteBinary } from '../lib/workerClient';
import { renderZipToSandboxedHtml } from '../lib/zipRenderer';
import { BrandMark } from './BrandMark';

interface HostedSiteViewerProps {
  slug: string;
  workerUrl: string;
}

function extractDocumentTitle(html: string): string | null {
  try {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const title = doc.querySelector('title')?.textContent?.trim();
    return title || null;
  } catch {
    return null;
  }
}

export function HostedSiteViewer({ slug, workerUrl }: HostedSiteViewerProps) {
  const [status, setStatus] = useState<'loading' | 'unpacking' | 'ready' | 'error'>('loading');
  const [html, setHtml] = useState('');
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    let activeBlobUrls: string[] = [];

    async function load() {
      setStatus('loading');
      setErrorMessage('');

      try {
        const result = await workerFetchSiteBinary(workerUrl, slug);
        if (cancelled) return;

        let renderedHtml = '';
        if (result.type === 'zip') {
          setStatus('unpacking');
          const unpacked = await renderZipToSandboxedHtml(result.buffer);
          activeBlobUrls = unpacked.blobUrls;
          if (cancelled) {
            activeBlobUrls.forEach((u) => URL.revokeObjectURL(u));
            return;
          }
          renderedHtml = unpacked.html;
        } else {
          renderedHtml = new TextDecoder('utf-8').decode(new Uint8Array(result.buffer));
        }

        const pageTitle = extractDocumentTitle(renderedHtml);
        if (pageTitle) {
          document.title = pageTitle;
        }

        setHtml(renderedHtml);
        setStatus('ready');
      } catch (err) {
        if (cancelled) return;
        setErrorMessage(
          err instanceof Error ? err.message : 'Unable to load this website.'
        );
        setStatus('error');
      }
    }

    load();

    return () => {
      cancelled = true;
      activeBlobUrls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [slug, workerUrl]);

  if (status === 'ready') {
    return (
      <iframe
        srcDoc={html}
        title={`Hosted site: ${slug}`}
        sandbox="allow-scripts allow-forms allow-modals allow-popups"
        referrerPolicy="no-referrer"
        className="fixed inset-0 h-screen w-screen border-0 bg-white"
      />
    );
  }

  if (status === 'error') {
    return (
      <main className="min-h-screen bg-[#0A0A0C] text-zinc-50 flex flex-col items-center justify-center px-6 text-center">
        <BrandMark />
        <h1 className="mt-8 font-display text-2xl font-bold tracking-tight text-zinc-50">
          Site not available
        </h1>
        <p className="mt-2 max-w-md text-sm text-zinc-400 leading-relaxed">
          {errorMessage || `Could not find a hosted website at /${slug}.`}
        </p>
        <p className="mt-3 font-mono text-xs text-zinc-600">/{slug}</p>
        <a
          href="/"
          className="mt-7 inline-flex items-center gap-2 rounded-lg border border-[#232328] bg-[#141418] px-4 py-2 text-sm font-medium text-zinc-100 hover:border-[#34343C] hover:bg-[#1B1B20] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to LinkHost
        </a>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#0A0A0C] text-zinc-50 flex flex-col items-center justify-center px-6 text-center gap-4">
      <Loader2 className="h-7 w-7 text-[#229ED9] animate-spin" />
      <div className="space-y-1">
        <p className="font-mono text-sm font-medium text-zinc-100">/{slug}</p>
        <p className="text-xs text-zinc-500">
          {status === 'unpacking'
            ? 'Extracting site assets...'
            : 'Loading website...'}
        </p>
      </div>
    </main>
  );
}
