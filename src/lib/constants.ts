export const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'login',
  'signup',
  'dashboard',
  'assets',
]);

export const CLIENT_CHUNK_SIZE = 15 * 1024 * 1024; // 15 MB
export const WORKER_MAX_CHUNK_SIZE = 18 * 1024 * 1024; // 18 MB
export const DEFAULT_WORKER_URL = 'https://live.guptagudiya080.workers.dev';
export const DEFAULT_CHAT_ID_HINT = '-1005962222415';

export function normalizeUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidUsername(username: string): boolean {
  return /^[a-z0-9_]{3,32}$/.test(username);
}

export function normalizeSlug(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]/g, '');
}

export function validateSlugFormat(slug: string): { valid: boolean; message: string } {
  if (!slug) {
    return { valid: false, message: '' };
  }
  if (slug.length < 2 || slug.length > 50) {
    return { valid: false, message: 'Name must be 2–50 characters' };
  }
  if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(slug)) {
    return { valid: false, message: 'Use lowercase letters, numbers, and hyphens only' };
  }
  if (RESERVED_SLUGS.has(slug)) {
    return { valid: false, message: 'Name not available' };
  }
  return { valid: true, message: 'Name is available' };
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

export function formatDate(iso?: string): string {
  if (!iso) return 'Just now';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Just now';
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export const STARTER_HTML_TEMPLATE = `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Studio Harbor</title>
    <style>
      body {
        margin: 0;
        min-height: 100vh;
        display: grid;
        place-items: center;
        background: #0b1120;
        color: #f8fafc;
        font-family: system-ui, -apple-system, sans-serif;
      }
      main {
        max-width: 520px;
        padding: 40px;
        border: 1px solid #1e293b;
        border-radius: 14px;
        background: #111827;
      }
      h1 { margin: 0 0 12px; font-size: 30px; letter-spacing: -0.02em; }
      p { margin: 0 0 24px; color: #94a3b8; line-height: 1.6; }
      button {
        border: 0;
        border-radius: 8px;
        background: #2aabee;
        color: #05131d;
        padding: 10px 18px;
        font-weight: 600;
        cursor: pointer;
      }
    </style>
  </head>
  <body>
    <main>
      <h1>Studio Harbor</h1>
      <p>Static HTML deployed cleanly through LinkHost TG Cloud.</p>
      <button id="ping">Count clicks: 0</button>
    </main>
    <script>
      let n = 0;
      document.getElementById('ping').addEventListener('click', (e) => {
        n += 1;
        e.target.textContent = 'Count clicks: ' + n;
      });
    </script>
  </body>
</html>`;
