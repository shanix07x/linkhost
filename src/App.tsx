/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { AccountView } from './components/AccountView';
import { AuthView } from './components/AuthView';
import { DeployPanel } from './components/DeployPanel';
import { HostedSiteViewer } from './components/HostedSiteViewer';
import { Sidebar } from './components/Sidebar';
import { SiteDetailsModal } from './components/SiteDetailsModal';
import { SitePreviewModal } from './components/SitePreviewModal';
import { SitesManager } from './components/SitesManager';
import { ToastStack } from './components/Toast';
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
  ToastMessage,
  UploadProgress,
} from './types';

function detectInitialSlug(): string | null {
  if (typeof window === 'undefined') return null;
  const raw = window.location.pathname.replace(/^\/+|\/+$/g, '');
  if (!raw || raw === 'index.html') return null;
  if (raw.startsWith('assets/') || raw.startsWith('src/')) return null;
  const firstSegment = raw.split('/')[0].trim().toLowerCase();
  if (!firstSegment || !/^[a-z0-9][a-z0-9-]*$/.test(firstSegment)) return null;
  return firstSegment;
}

function detectDefaultBackendMode(): BackendMode {
  if (typeof window === 'undefined') return 'worker';
  if (window.location.hostname.endsWith('.run.app')) {
    return 'local';
  }
  return 'worker';
}

export default function App() {
  const [initialSlug] = useState<string | null>(() => detectInitialSlug());
  const [backendMode] = useState<BackendMode>(() => detectDefaultBackendMode());
  const [workerUrl] = useState(DEFAULT_WORKER_URL);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [sites, setSites] = useState<SiteRecord[]>([]);
  const [activeView, setActiveView] = useState<AppView>('sites');
  const [updatingSlug, setUpdatingSlug] = useState<string | null>(null);
  const [selectedSite, setSelectedSite] = useState<SiteRecord | null>(null);
  const [preview, setPreview] = useState<PreviewTarget | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const toastIdRef = useRef(1);

  const pushToast = useCallback(
    (text: string, tone: ToastMessage['tone'] = 'success') => {
      const id = toastIdRef.current++;
      setToasts((prev) => [...prev, { id, text, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    []
  );

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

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

  const handleCheckSlug = useCallback(
    async (slug: string): Promise<SlugCheckResult> => {
      const mode = session?.mode || backendMode;
      return mode === 'worker'
        ? workerCheckSlug(workerUrl, slug)
        : localCheckSlug(slug);
    },
    [session?.mode, backendMode, workerUrl]
  );

  // Immediately render hosted website full-screen on /:slug routes
  if (initialSlug) {
    return <HostedSiteViewer slug={initialSlug} workerUrl={workerUrl} />;
  }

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
    setActiveView('sites');
    pushToast(
      params.authMode === 'signup' ? 'Account created' : 'Signed in successfully'
    );
  }

  async function handleLogout() {
    if (session?.mode === 'worker' && session.token) {
      await workerLogout(workerUrl, session.token);
    }
    setSession(null);
    setSites([]);
    setUpdatingSlug(null);
    setSelectedSite(null);
    closePreview();
    setActiveView('sites');
  }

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
    pushToast(
      params.isUpdate ? `Updated /${params.slug}` : `Published /${params.slug}`
    );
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
    pushToast(`Deleted /${slug}`, 'info');
  }

  async function handleCopyUrl(slug: string) {
    const url = `${window.location.origin}/${slug}`;
    try {
      await navigator.clipboard.writeText(url);
      pushToast(`Copied link for /${slug}`);
    } catch {
      pushToast('Could not copy link', 'error');
    }
  }

  async function handleDownloadBackup(site: SiteRecord) {
    try {
      const mode = session?.mode || backendMode;
      const fetched =
        mode === 'worker'
          ? await workerFetchSiteBinary(workerUrl, site.slug)
          : await localFetchSiteBinary(site.slug);
      const mime = fetched.type === 'zip' ? 'application/zip' : 'text/html';
      const ext = fetched.type === 'zip' ? 'zip' : 'html';
      const blobUrl = URL.createObjectURL(new Blob([fetched.buffer], { type: mime }));
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${site.slug}.${ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
      pushToast(`Downloaded ${site.slug}.${ext}`);
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : 'Download failed',
        'error'
      );
    }
  }

  async function handleOpenLive(slug: string) {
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
      pushToast(
        err instanceof Error ? err.message : 'Unable to open live preview.',
        'error'
      );
    }
  }

  function handleExportDirectory() {
    if (!session) return;
    const payload = {
      account: session.username,
      exportedAt: new Date().toISOString(),
      sites: sites.map((s) => ({
        slug: s.slug,
        url: `${window.location.origin}/${s.slug}`,
        type: s.type,
        sizeBytes: s.totalSize,
        updatedAt: s.updatedAt,
      })),
    };
    const blobUrl = URL.createObjectURL(
      new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    );
    const a = document.createElement('a');
    a.href = blobUrl;
    a.download = `linkhost-sites-${session.username}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(blobUrl);
    pushToast('Exported site list JSON');
  }

  function handleStartUpdate(slug: string) {
    setUpdatingSlug(slug);
    setActiveView('deploy');
  }

  if (!session) {
    return (
      <>
        <AuthView onSubmitAuth={handleSubmitAuth} />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-50 flex flex-col lg:flex-row">
      <Sidebar
        username={session.username}
        activeView={activeView}
        siteCount={sites.length}
        onNavigate={setActiveView}
        onLogout={handleLogout}
      />

      <main className="flex-1 min-w-0 px-5 py-7 sm:px-8 lg:px-12 lg:py-10">
        <div className="mx-auto max-w-5xl">
          {activeView === 'sites' && (
            <SitesManager
              sites={sites}
              onOpenLive={handleOpenLive}
              onStartUpdate={handleStartUpdate}
              onSelectDetails={setSelectedSite}
              onCopyUrl={handleCopyUrl}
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
              onPreviewDraft={setPreview}
            />
          )}

          {activeView === 'account' && (
            <AccountView
              username={session.username}
              sites={sites}
              onExportDirectory={handleExportDirectory}
              onLogout={handleLogout}
            />
          )}
        </div>
      </main>

      <SiteDetailsModal
        site={selectedSite}
        onClose={() => setSelectedSite(null)}
        onPreview={handleOpenLive}
        onDownload={handleDownloadBackup}
        onUpdate={handleStartUpdate}
        onDelete={handleDeleteSite}
        onCopyUrl={handleCopyUrl}
      />

      <SitePreviewModal preview={preview} onClose={closePreview} />
      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
