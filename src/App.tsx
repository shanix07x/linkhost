/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useState } from 'react';
import { AuthView } from './components/AuthView';
import { BrandMark } from './components/BrandMark';
import { DeployPanel } from './components/DeployPanel';
import { ExportFilesView } from './components/ExportFilesView';
import { HostedSiteViewer } from './components/HostedSiteViewer';
import { SetupGuideView } from './components/SetupGuideView';
import { Sidebar } from './components/Sidebar';
import { SitePreviewModal } from './components/SitePreviewModal';
import { SitesManager } from './components/SitesManager';
import { DEFAULT_WORKER_URL } from './lib/constants';
import {
  localCheckSlug,
  localDeleteSite,
  localDeployOrUpdateSite,
  localFetchSiteBinary,
  localLogin,
  localSignup,
} from './lib/localStore';
import {
  workerCheckSlug,
  workerDeleteSite,
  workerDeployOrUpdateSite,
  workerFetchSiteBinary,
  workerLogin,
  workerLogout,
  workerSignup,
} from './lib/workerClient';
import { renderZipToSandboxedHtml } from './lib/zipRenderer';
import type {
  AppView,
  AuthSession,
  BackendMode,
  PreviewTarget,
  SiteRecord,
  SiteType,
  SlugCheckResult,
  UploadProgress,
} from './types';

function detectInitialSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (!raw || raw === 'index.html') return null;
  // Ignore nested static asset paths just in case
  if (raw.startsWith('assets/') || raw.startsWith('src/')) return null;
  // Use first segment as slug for clean /:slug routes
  const firstSegment = raw.split('/')[0].trim().toLowerCase();
  if (!firstSegment || !/^[a-z0-9][a-z0-9-]*$/.test(firstSegment)) return null;
  return firstSegment;
}

function detectDefaultBackendMode(): BackendMode {
  if (typeof window === 'undefined') return 'worker';
  // Keep AI Studio preview usable locally when ALLOWED_ORIGIN is locked to Vercel
  if (window.location.hostname.endsWith('.run.app')) {
    return 'local';
  }
  return 'worker';
}

export default function App() {
  const [initialSlug] = useState<string | null>(() => detectInitialSlug());
  const [backendMode, setBackendMode] = useState<BackendMode>(() =>
    detectDefaultBackendMode()
  );
  const [workerUrl, setWorkerUrl] = useState(DEFAULT_WORKER_URL);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [activeView, setActiveView] = useState<AppView>('sites');
  const [guestFilesMode, setGuestFilesMode] = useState(false);
  const [updatingSlug, setUpdatingSlug] = useState<string | null>(null);
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const [previewError, setPreviewError] = useState('');

  useEffect(() => {
    return () => {
      preview?.blobUrls?.forEach((u) => URL.revokeObjectURL(u));
    };
  }, [preview]);

  const closePreview = useCallback(() => {
    setPreview((curr) => {
      curr?.blobUrls?.forEach((u) => URL.revokeObjectURL(u));
      return null;
    });
  }, []);

  async function handleSubmitAuth(params: {
    authMode: 'signin' | 'signup';
    username: string;
    password: string;
  }) {
    if (backendMode === 'worker') {
      const result =
        params.authMode === 'signup'
          ? await workerSignup(workerUrl, params.username, params.password)
          : await workerLogin(workerUrl, params.username, params.password);
      setSession({
        username: result.username,
        token: result.token,
        mode: 'worker',
      });
      setSites(result.sites);
    } else {
      const result =
        params.authMode === 'signup'
          ? await localSignup(params.username, params.password)
          : await localLogin(params.username, params.password);
      setSession({
        username: result.username,
        token: result.token,
        mode: 'local',
      });
      setSites(result.sites);
    }
    setGuestFilesMode(false);
    setActiveView('sites');
  }

  async function handleLogout() {
    if (session?.mode === 'worker' && session.token) {
      await workerLogout(workerUrl, session.token);
    }
    setSession(null);
    setSites([]);
    setUpdatingSlug(null);
    closePreview();
    setActiveView('sites');
  }

  const handleCheckSlug = useCallback(
    async (slug: string): Promise<SlugCheckResult> => {
      const mode = session?.mode || backendMode;
      return mode === 'worker'
        ? workerCheckSlug(workerUrl, slug)
        : localCheckSlug(slug);
    },
    [session?.mode, backendMode, workerUrl]
  );

  async function handleDeploy(params: {
    slug: string;
    type: SiteType;
    blob: Blob;
    filename: string;
    isUpdate: boolean;
    onProgress: (p: UploadProgress) => void;
  }) {
    if (!session) throw new Error('Sign in required.');
    if (session.mode === 'worker') {
      const nextSites = await workerDeployOrUpdateSite({
        workerUrl,
        token: session.token,
        slug: params.slug,
        type: params.type,
        blob: params.blob,
        filename: params.filename,
        isUpdate: params.isUpdate,
        onProgress: params.onProgress,
      });
      setSites(nextSites);
    } else {
      const nextSites = await localDeployOrUpdateSite({
        username: session.username,
        slug: params.slug,
        type: params.type,
        blob: params.blob,
        isUpdate: params.isUpdate,
        onProgress: params.onProgress,
      });
      setSites(nextSites);
    }
  }

  async function handleDeleteSite(slug: string) {
    if (!session) return;
    if (session.mode === 'worker') {
      const nextSites = await workerDeleteSite(workerUrl, session.token, slug);
      setSites(nextSites);
    } else {
      const nextSites = await localDeleteSite(session.username, slug);
      setSites(nextSites);
    }
    if (updatingSlug === slug) setUpdatingSlug(null);
  }

  async function handleOpenLive(slug: string) {
    setPreviewError('');
    try {
      const mode = session?.mode || backendMode;
      const fetched =
        mode === 'worker'
          ? await workerFetchSiteBinary(workerUrl, slug)
          : await localFetchSiteBinary(slug);

      if (fetched.type === 'zip') {
        const rendered = await renderZipToSandboxedHtml(fetched.buffer);
        setPreview({
          slug,
          type: 'zip',
          html: rendered.html,
          totalSize: fetched.totalSize,
          assetCount: rendered.assetCount,
          blobUrls: rendered.blobUrls,
        });
      } else {
        const html = new TextDecoder('utf-8').decode(new Uint8Array(fetched.buffer));
        setPreview({
          slug,
          type: 'html',
          html,
          totalSize: fetched.totalSize,
          assetCount: 1,
          blobUrls: [],
        });
      }
    } catch (err) {
      setPreviewError(
        err instanceof Error ? err.message : 'Unable to open live preview.'
      );
    }
  }

  function handleStartUpdate(slug: string) {
    setUpdatingSlug(slug);
    setActiveView('deploy');
  }

  // Immediately render hosted website full-screen on /:slug routes
  if (initialSlug) {
    return <HostedSiteViewer slug={initialSlug} workerUrl={workerUrl} />;
  }

  if (!session && guestFilesMode) {
    return (
      <div className="min-h-screen bg-[#0A0A0C] text-zinc-50">
        <header className="sticky top-0 z-20 border-b border-[#1F1F24] bg-[#0D0D10]/95 backdrop-blur-sm">
          <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-6">
            <BrandMark />
            <button
              type="button"
              onClick={() => setGuestFilesMode(false)}
              className="rounded-lg border border-[#232328] bg-[#18181C] px-4 py-2 text-xs font-medium text-zinc-200 hover:border-[#34343C] cursor-pointer whitespace-nowrap"
            >
              Back to Sign In
            </button>
          </div>
        </header>
        <main className="mx-auto max-w-5xl px-6 py-10">
          <ExportFilesView
            workerUrl={workerUrl}
            onChangeWorkerUrl={setWorkerUrl}
          />
        </main>
      </div>
    );
  }

  if (!session) {
    return (
      <AuthView
        onSubmitAuth={handleSubmitAuth}
        onOpenFilesWithoutAuth={() => setGuestFilesMode(true)}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#0A0A0C] text-zinc-50 flex flex-col lg:flex-row">
      <Sidebar
        username={session.username}
        activeView={activeView}
        backendMode={session.mode}
        siteCount={sites.length}
        onNavigate={setActiveView}
        onLogout={handleLogout}
      />

      <main className="flex-1 min-w-0 px-5 py-7 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-5xl">
          {previewError && (
            <div
              role="alert"
              className="mb-6 flex items-center justify-between gap-3 rounded-lg border border-red-500/25 bg-red-500/10 px-4 py-3 text-sm text-red-300"
            >
              <span>{previewError}</span>
              <button
                type="button"
                onClick={() => setPreviewError('')}
                className="text-xs font-medium text-red-200 hover:underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {activeView === 'sites' && (
            <SitesManager
              sites={sites}
              onOpenLive={handleOpenLive}
              onStartUpdate={handleStartUpdate}
              onDelete={handleDeleteSite}
              onGoToDeploy={() => setActiveView('deploy')}
            />
          )}

          {activeView === 'deploy' && (
            <DeployPanel
              updatingSlug={updatingSlug}
              onCancelUpdate={() => setUpdatingSlug(null)}
              onCheckSlug={handleCheckSlug}
              onDeploy={handleDeploy}
              onPreviewSlug={handleOpenLive}
            />
          )}

          {activeView === 'files' && (
            <ExportFilesView
              workerUrl={workerUrl}
              onChangeWorkerUrl={setWorkerUrl}
            />
          )}

          {activeView === 'guide' && (
            <SetupGuideView
              backendMode={backendMode}
              workerUrl={workerUrl}
              onChangeBackendMode={setBackendMode}
              onChangeWorkerUrl={setWorkerUrl}
              onOpenFiles={() => setActiveView('files')}
            />
          )}
        </div>
      </main>

      <SitePreviewModal preview={preview} onClose={closePreview} />
    </div>
  );
}
