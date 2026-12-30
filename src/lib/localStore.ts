import {
  CLIENT_CHUNK_SIZE,
  isValidUsername,
  normalizeSlug,
  normalizeUsername,
  validateSlugFormat,
} from './constants';
import type { SiteRecord, SiteType, SlugCheckResult, UploadProgress } from '../types';

const DB_NAME = 'linkhost_tg_cloud_v1';
const DB_VERSION = 1;
const STORE_USERS = 'users';
const STORE_SITES = 'sites';
const STORE_BLOBS = 'blobs';

interface StoredUser {
  username: string;
  passwordHash: string;
  salt: string;
  sites: string[];
  createdAt: string;
}

interface StoredSiteMeta {
  slug: string;
  type: SiteType;
  owner: string;
  chunks: number;
  totalSize: number;
  createdAt: string;
  updatedAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_USERS)) {
        db.createObjectStore(STORE_USERS, { keyPath: 'username' });
      }
      if (!db.objectStoreNames.contains(STORE_SITES)) {
        db.createObjectStore(STORE_SITES, { keyPath: 'slug' });
      }
      if (!db.objectStoreNames.contains(STORE_BLOBS)) {
        db.createObjectStore(STORE_BLOBS);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Could not open local database.'));
  });
}

function txRequest<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB request failed.'));
  });
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const arr = new Uint8Array(hex.length / 2);
  for (let i = 0; i < arr.length; i++) {
    arr[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
  }
  return arr;
}

async function deriveHash(password: string, saltHex: string): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: hexToBytes(saltHex).buffer as ArrayBuffer,
      iterations: 60000,
      hash: 'SHA-256',
    },
    key,
    256
  );
  return bytesToHex(new Uint8Array(bits));
}

function createMemoryToken(): string {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

async function hydrateSites(slugs: string[], db: IDBDatabase): Promise<SiteRecord[]> {
  const store = db.transaction(STORE_SITES, 'readonly').objectStore(STORE_SITES);
  const results: SiteRecord[] = [];
  for (const slug of slugs) {
    const meta = await txRequest<StoredSiteMeta | undefined>(store.get(slug));
    if (meta) {
      results.push({
        slug: meta.slug,
        type: meta.type,
        chunks: meta.chunks,
        totalSize: meta.totalSize,
        updatedAt: meta.updatedAt,
        createdAt: meta.createdAt,
      });
    }
  }
  return results;
}

export async function localSignup(
  rawUsername: string,
  password: string
): Promise<{ username: string; token: string; sites: SiteRecord[] }> {
  const username = normalizeUsername(rawUsername);
  if (!isValidUsername(username)) {
    throw new Error('Username must be 3–32 alphanumeric or underscore characters.');
  }
  if (password.length < 4) {
    throw new Error('Password must be at least 4 characters.');
  }

  const db = await openDb();
  const usersStore = db.transaction(STORE_USERS, 'readwrite').objectStore(STORE_USERS);
  const existing = await txRequest<StoredUser | undefined>(usersStore.get(username));
  if (existing) {
    throw new Error('Username is already taken.');
  }

  const saltBytes = new Uint8Array(16);
  crypto.getRandomValues(saltBytes);
  const salt = bytesToHex(saltBytes);
  const passwordHash = await deriveHash(password, salt);

  const user: StoredUser = {
    username,
    passwordHash,
    salt,
    sites: [],
    createdAt: new Date().toISOString(),
  };

  await txRequest(
    db.transaction(STORE_USERS, 'readwrite').objectStore(STORE_USERS).put(user)
  );

  return { username, token: createMemoryToken(), sites: [] };
}

export async function localLogin(
  rawUsername: string,
  password: string
): Promise<{ username: string; token: string; sites: SiteRecord[] }> {
  const username = normalizeUsername(rawUsername);
  if (!username || !password) {
    throw new Error('Enter both username and password.');
  }

  const db = await openDb();
  const user = await txRequest<StoredUser | undefined>(
    db.transaction(STORE_USERS, 'readonly').objectStore(STORE_USERS).get(username)
  );
  if (!user) {
    throw new Error('Invalid username or password.');
  }

  const hash = await deriveHash(password, user.salt);
  if (hash !== user.passwordHash) {
    throw new Error('Invalid username or password.');
  }

  const sites = await hydrateSites(user.sites, db);
  return { username, token: createMemoryToken(), sites };
}

export async function localCheckSlug(rawSlug: string): Promise<SlugCheckResult> {
  const slug = normalizeSlug(rawSlug);
  const check = validateSlugFormat(slug);
  if (!check.valid) {
    return { available: false, message: check.message };
  }

  const db = await openDb();
  const existing = await txRequest<StoredSiteMeta | undefined>(
    db.transaction(STORE_SITES, 'readonly').objectStore(STORE_SITES).get(slug)
  );
  if (existing) {
    return { available: false, message: 'Name not available' };
  }

  return { available: true, message: 'Name is available' };
}

export async function localDeployOrUpdateSite(params: {
  username: string;
  slug: string;
  type: SiteType;
  blob: Blob;
  isUpdate: boolean;
  onProgress: (progress: UploadProgress) => void;
}): Promise<SiteRecord[]> {
  const slug = normalizeSlug(params.slug);
  const check = validateSlugFormat(slug);
  if (!check.valid) {
    throw new Error(check.message || 'Invalid custom link name.');
  }

  const totalSize = params.blob.size;
  const totalChunks = Math.max(1, Math.ceil(totalSize / CLIENT_CHUNK_SIZE));

  for (let i = 0; i < totalChunks; i++) {
    params.onProgress({
      percent: Math.round(((i + 0.5) / totalChunks) * 85),
      label:
        totalChunks > 1
          ? `Packing chunk ${i + 1} of ${totalChunks}...`
          : 'Saving site bundle locally...',
      currentChunk: i + 1,
      totalChunks,
    });
    await new Promise((r) => setTimeout(r, 90));
  }

  const buffer = await params.blob.arrayBuffer();
  const db = await openDb();

  const existing = await txRequest<StoredSiteMeta | undefined>(
    db.transaction(STORE_SITES, 'readonly').objectStore(STORE_SITES).get(slug)
  );

  if (params.isUpdate) {
    if (!existing) throw new Error('Site not found.');
    if (existing.owner !== params.username) throw new Error('Permission denied.');
  } else if (existing) {
    throw new Error('Name not available');
  }

  const now = new Date().toISOString();
  const meta: StoredSiteMeta = {
    slug,
    type: params.type,
    owner: params.username,
    chunks: totalChunks,
    totalSize,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };

  await txRequest(
    db.transaction(STORE_SITES, 'readwrite').objectStore(STORE_SITES).put(meta)
  );
  await txRequest(
    db.transaction(STORE_BLOBS, 'readwrite').objectStore(STORE_BLOBS).put(buffer, slug)
  );

  const user = await txRequest<StoredUser | undefined>(
    db.transaction(STORE_USERS, 'readonly').objectStore(STORE_USERS).get(params.username)
  );
  const nextSlugs = user ? [...user.sites] : [];
  if (!nextSlugs.includes(slug)) {
    nextSlugs.unshift(slug);
  }
  if (user) {
    await txRequest(
      db.transaction(STORE_USERS, 'readwrite').objectStore(STORE_USERS).put({
        ...user,
        sites: nextSlugs,
      })
    );
  }

  params.onProgress({
    percent: 100,
    label: 'Complete',
    currentChunk: totalChunks,
    totalChunks,
  });

  return hydrateSites(nextSlugs, db);
}

export async function localDeleteSite(
  username: string,
  slug: string
): Promise<SiteRecord[]> {
  const db = await openDb();
  const existing = await txRequest<StoredSiteMeta | undefined>(
    db.transaction(STORE_SITES, 'readonly').objectStore(STORE_SITES).get(slug)
  );
  if (!existing) throw new Error('Site not found.');
  if (existing.owner !== username) throw new Error('Permission denied.');

  await txRequest(
    db.transaction(STORE_SITES, 'readwrite').objectStore(STORE_SITES).delete(slug)
  );
  await txRequest(
    db.transaction(STORE_BLOBS, 'readwrite').objectStore(STORE_BLOBS).delete(slug)
  );

  const user = await txRequest<StoredUser | undefined>(
    db.transaction(STORE_USERS, 'readonly').objectStore(STORE_USERS).get(username)
  );
  const remaining = (user?.sites || []).filter((s) => s !== slug);
  if (user) {
    await txRequest(
      db.transaction(STORE_USERS, 'readwrite').objectStore(STORE_USERS).put({
        ...user,
        sites: remaining,
      })
    );
  }

  return hydrateSites(remaining, db);
}

export async function localFetchSiteBinary(
  slug: string
): Promise<{ type: SiteType; buffer: ArrayBuffer; totalSize: number }> {
  const db = await openDb();
  const meta = await txRequest<StoredSiteMeta | undefined>(
    db.transaction(STORE_SITES, 'readonly').objectStore(STORE_SITES).get(slug)
  );
  const buffer = await txRequest<ArrayBuffer | undefined>(
    db.transaction(STORE_BLOBS, 'readonly').objectStore(STORE_BLOBS).get(slug)
  );
  if (!meta || !buffer) {
    throw new Error('Site bundle not found in local storage.');
  }
  return { type: meta.type, buffer, totalSize: meta.totalSize };
}
