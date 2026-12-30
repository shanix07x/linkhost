export type SiteType = 'html' | 'zip';

export type UploadMode = 'html' | 'zip' | 'paste';

export type AppView = 'deploy' | 'sites' | 'files' | 'guide';

export type BackendMode = 'local' | 'worker';

export interface SiteRecord {
  slug: string;
  type: SiteType;
  chunks: number;
  totalSize: number;
  updatedAt: string;
  createdAt?: string;
}

export interface AuthSession {
  username: string;
  token: string;
  mode: BackendMode;
}

export interface SlugCheckResult {
  available: boolean;
  message: string;
}

export interface UploadProgress {
  percent: number;
  label: string;
  currentChunk: number;
  totalChunks: number;
}

export interface PreviewTarget {
  slug: string;
  type: SiteType;
  html: string;
  totalSize: number;
  assetCount: number;
  blobUrls: string[];
}
