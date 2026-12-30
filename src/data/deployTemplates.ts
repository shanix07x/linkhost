import workerSource from '../../deploy/worker.js?raw';
import vercelSource from '../../deploy/vercel.json?raw';
import indexHtmlSource from '../../deploy/index.html?raw';

export interface DeployBundleFile {
  id: 'worker' | 'vercel' | 'index';
  filename: string;
  label: string;
  language: string;
  description: string;
  getContent: (workerUrl: string) => string;
}

export const DEPLOY_BUNDLE_FILES: DeployBundleFile[] = [
  {
    id: 'worker',
    filename: 'worker.js',
    label: 'worker.js',
    language: 'javascript',
    description: 'Cloudflare Worker API with SITES_KV routing, PBKDF2 auth, Bearer sessions, and chunked Telegram uploads.',
    getContent: () => workerSource,
  },
  {
    id: 'vercel',
    filename: 'vercel.json',
    label: 'vercel.json',
    language: 'json',
    description: 'Vercel SPA rewrite configuration routing any /:slug* request to /index.html without 404 errors.',
    getContent: () => vercelSource,
  },
  {
    id: 'index',
    filename: 'index.html',
    label: 'index.html',
    language: 'html',
    description: 'Standalone frontend with slug routing, JSZip extraction, sandboxed iframe preview, auth, and sites dashboard.',
    getContent: (workerUrl: string) => {
      const cleaned = workerUrl.trim().replace(/\/+$/, '');
      if (!cleaned) return indexHtmlSource;
      return indexHtmlSource.replace(
        'const WORKER_URL = "https://live.guptagudiya080.workers.dev";',
        `const WORKER_URL = ${JSON.stringify(cleaned)};`
      );
    },
  },
];

export function buildWranglerSnippet(allowedOrigin: string, chatId: string): string {
  const origin = allowedOrigin.trim().replace(/\/+$/, '') || 'https://your-app.vercel.app';
  const targetChat = chatId.trim() || '-1005962222415';
  return `name = "linkhost-tg-cloud"
main = "worker.js"
compatibility_date = "2025-01-01"

[[kv_namespaces]]
binding = "SITES_KV"
id = "REPLACE_WITH_YOUR_KV_NAMESPACE_ID"

[vars]
ALLOWED_ORIGIN = "${origin}"
CHAT_ID = "${targetChat}"

# Set your Telegram bot token as an encrypted secret (never in source code):
# npx wrangler secret put BOT_TOKEN`;
}
