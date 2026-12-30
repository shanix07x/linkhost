import { CLIENT_CHUNK_SIZE, normalizeSlug } from './constants';
import { isZipBuffer } from './zipRenderer';
import type { SiteRecord, SiteType, SlugCheckResult, UploadProgress } from '../types';

function cleanBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

function validateWorkerUrl(url: string): string {
  const cleaned = cleanBaseUrl(url);
  if (!cleaned || !/^https?:\/\//i.test(cleaned)) {
    throw new Error('Enter a valid Worker URL starting with https://');
  }
  return cleaned;
}

export async function workerSignup(
  workerUrl: string,
  username: string,
  password: string
): Promise<{ username: string; token: string; sites: SiteRecord[] }> {
  const base = validateWorkerUrl(workerUrl);
  const res = await fetch(`${base}/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Sign up failed.');
  }
  return {
    username: data.username,
    token: data.token,
    sites: Array.isArray(data.sites) ? data.sites : [],
  };
}

export async function workerLogin(
  workerUrl: string,
  username: string,
  password: string
): Promise<{ username: string; token: string; sites: SiteRecord[] }> {
  const base = validateWorkerUrl(workerUrl);
  const res = await fetch(`${base}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Sign in failed.');
  }
  return {
    username: data.username,
    token: data.token,
    sites: Array.isArray(data.sites) ? data.sites : [],
  };
}

export async function workerLogout(workerUrl: string, token: string): Promise<void> {
  try {
    const base = validateWorkerUrl(workerUrl);
    await fetch(`${base}/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // Best-effort server logout
  }
}

export async function workerCheckSlug(
  workerUrl: string,
  rawSlug: string
): Promise<SlugCheckResult> {
  const base = validateWorkerUrl(workerUrl);
  const slug = normalizeSlug(rawSlug);
  const res = await fetch(`${base}/check?name=${encodeURIComponent(slug)}`);
  const data = await res.json();
  return {
    available: Boolean(data.available),
    message: String(data.message || (data.available ? 'Name is available' : 'Name not available')),
  };
}

export async function workerDeployOrUpdateSite(params: {
  workerUrl: string;
  token: string;
  slug: string;
  type: SiteType;
  blob: Blob;
  filename: string;
  isUpdate: boolean;
  onProgress: (progress: UploadProgress) => void;
}): Promise<SiteRecord[]> {
  const base = validateWorkerUrl(params.workerUrl);
  const totalSize = params.blob.size;
  const totalChunks = Math.max(1, Math.ceil(totalSize / CLIENT_CHUNK_SIZE));
  const fileIds: string[] = [];

  for (let i = 0; i < totalChunks; i++) {
    const start = i * CLIENT_CHUNK_SIZE;
    const end = Math.min(start + CLIENT_CHUNK_SIZE, totalSize);
    const slice = params.blob.slice(start, end);
    const form = new FormData();
    const partName = `${params.filename}.part${i + 1}`;
    form.append('file', slice, partName);
    form.append('filename', partName);

    params.onProgress({
      percent: Math.round((i / totalChunks) * 90),
      label: `Uploading chunk ${i + 1} of ${totalChunks} to Telegram...`,
      currentChunk: i + 1,
      totalChunks,
    });

    const uploadRes = await fetch(`${base}/upload-chunk`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${params.token}` },
      body: form,
    });
    const uploadData = await uploadRes.json();
    if (!uploadRes.ok || !uploadData.ok || !uploadData.fileId) {
      throw new Error(uploadData.error || `Chunk ${i + 1} upload failed.`);
    }
    fileIds.push(uploadData.fileId);
  }

  params.onProgress({
    percent: 95,
    label: params.isUpdate ? 'Updating KV route...' : 'Saving route in Cloudflare KV...',
    currentChunk: totalChunks,
    totalChunks,
  });

  const endpoint = params.isUpdate ? '/update' : '/deploy';
  const res = await fetch(`${base}${endpoint}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.token}`,
    },
    body: JSON.stringify({
      slug: normalizeSlug(params.slug),
      type: params.type,
      fileIds,
      totalSize,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Deployment failed.');
  }

  params.onProgress({
    percent: 100,
    label: 'Complete',
    currentChunk: totalChunks,
    totalChunks,
  });

  return Array.isArray(data.sites) ? data.sites : [];
}

export async function workerDeleteSite(
  workerUrl: string,
  token: string,
  slug: string
): Promise<SiteRecord[]> {
  const base = validateWorkerUrl(workerUrl);
  const res = await fetch(`${base}/delete`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ slug: normalizeSlug(slug) }),
  });
  const data = await res.json();
  if (!res.ok || !data.ok) {
    throw new Error(data.error || 'Could not delete site.');
  }
  return Array.isArray(data.sites) ? data.sites : [];
}

export async function workerFetchSiteBinary(
  workerUrl: string,
  slug: string
): Promise<{ type: SiteType; buffer: ArrayBuffer; totalSize: number }> {
  const base = validateWorkerUrl(workerUrl);
  const res = await fetch(`${base}/site?name=${encodeURIComponent(normalizeSlug(slug))}`);
  if (!res.ok) {
    throw new Error(res.status === 404 ? 'Site not found.' : 'Failed to fetch site.');
  }
  const headerType = (res.headers.get('X-LinkHost-Type') || '').toLowerCase();
  const buffer = await res.arrayBuffer();
  const type: SiteType = headerType === 'zip' || isZipBuffer(buffer) ? 'zip' : 'html';
  return { type, buffer, totalSize: buffer.byteLength };
}
