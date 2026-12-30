export type SiteType = 'html' | 'zip';

export type UploadMode = 'html' | 'zip' | 'paste';

export type AppView = 'sites' | 'deploy' | 'account';

export type BackendMode = 'local' | 'worker';

export type SortOption = 'newest' | 'name' | 'size';

export type ViewMode = 'grid' | 'list';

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
  isDraft?: boolean;
}

export interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error' | 'info';
}
