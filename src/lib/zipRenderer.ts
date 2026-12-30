import JSZip from 'jszip';

const MIME_TYPES: Record<string, string> = {
  html: 'text/html',
  htm: 'text/html',
  css: 'text/css',
  js: 'text/javascript',
  mjs: 'text/javascript',
  json: 'application/json',
  svg: 'image/svg+xml',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  avif: 'image/avif',
  ico: 'image/x-icon',
  woff: 'font/woff',
  woff2: 'font/woff2',
  ttf: 'font/ttf',
  otf: 'font/otf',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  ogg: 'audio/ogg',
  mp4: 'video/mp4',
  webm: 'video/webm',
  wasm: 'application/wasm',
};

const INLINE_DATA_URI_MAX_BYTES = 1.5 * 1024 * 1024;

function getMime(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return MIME_TYPES[ext] || 'application/octet-stream';
}

function normalizeZipPath(path: string): string {
  return path.replace(/\\/g, '/').replace(/^\.\//, '').replace(/^\/+/, '');
}

function resolveRelative(baseDir: string, ref: string | null): string | null {
  if (!ref) return null;
  const clean = ref.split('#')[0].split('?')[0].trim();
  if (!clean || /^(https?:|data:|blob:|mailto:|tel:|\/\/|#)/i.test(clean)) {
    return null;
  }
  const stack = clean.startsWith('/') ? [] : baseDir.split('/').filter(Boolean);
  const parts = clean.replace(/^\/+/, '').split('/');
  for (const part of parts) {
    if (!part || part === '.') continue;
    if (part === '..') stack.pop();
    else stack.push(part);
  }
  return stack.join('/');
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export function isZipBuffer(buffer: ArrayBuffer): boolean {
  const bytes = new Uint8Array(buffer);
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export async function renderZipToSandboxedHtml(
  arrayBuffer: ArrayBuffer
): Promise<{ html: string; assetCount: number; blobUrls: string[] }> {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const fileMap = new Map<string, JSZip.JSZipObject>();

  zip.forEach((relativePath, entry) => {
    if (entry.dir) return;
    const clean = normalizeZipPath(relativePath);
    if (clean.startsWith('__MACOSX/')) return;
    fileMap.set(clean, entry);
  });

  let indexPath: string | null = null;
  for (const p of fileMap.keys()) {
    if (p.toLowerCase() === 'index.html') {
      indexPath = p;
      break;
    }
  }

  if (!indexPath) {
    const candidates = Array.from(fileMap.keys()).filter((p) =>
      p.toLowerCase().endsWith('/index.html')
    );
    candidates.sort((a, b) => a.split('/').length - b.split('/').length);
    indexPath = candidates[0] || null;
  }

  if (!indexPath) {
    throw new Error('No index.html found inside the ZIP archive.');
  }

  const rootPrefix = indexPath.includes('/')
    ? indexPath.slice(0, indexPath.lastIndexOf('/') + 1)
    : '';

  const blobUrls: string[] = [];
  const urlMap = new Map<string, string>();
  const cssTextMap = new Map<string, string>();
  const jsTextMap = new Map<string, string>();

  for (const [path, entry] of fileMap.entries()) {
    if (path === indexPath) continue;
    const lower = path.toLowerCase();

    if (lower.endsWith('.css')) {
      cssTextMap.set(path, await entry.async('string'));
    } else if (lower.endsWith('.js') || lower.endsWith('.mjs')) {
      jsTextMap.set(path, await entry.async('string'));
      const rawBytes = new Uint8Array(await entry.async('arraybuffer'));
      const blobUrl = URL.createObjectURL(
        new Blob([rawBytes], { type: 'text/javascript' })
      );
      blobUrls.push(blobUrl);
      urlMap.set(path, blobUrl);
    } else {
      const rawBytes = new Uint8Array(await entry.async('arraybuffer'));
      const mime = getMime(path);
      if (rawBytes.byteLength <= INLINE_DATA_URI_MAX_BYTES) {
        urlMap.set(path, `data:${mime};base64,${bytesToBase64(rawBytes)}`);
      } else {
        const blobUrl = URL.createObjectURL(new Blob([rawBytes], { type: mime }));
        blobUrls.push(blobUrl);
        urlMap.set(path, blobUrl);
      }
    }
  }

  // Rewrite url(...) inside CSS and store final CSS text
  const rewrittenCssMap = new Map<string, string>();
  for (const [cssPath, cssText] of cssTextMap.entries()) {
    const baseDir = cssPath.includes('/')
      ? cssPath.slice(0, cssPath.lastIndexOf('/'))
      : '';
    const rewritten = cssText.replace(
      /url\(\s*(['"]?)([^'")]+)\1\s*\)/gi,
      (full, quote, ref) => {
        const resolved = resolveRelative(baseDir, ref);
        if (!resolved) return full;
        const target = urlMap.get(resolved) || urlMap.get(rootPrefix + resolved);
        return target ? `url(${quote}${target}${quote})` : full;
      }
    );
    rewrittenCssMap.set(cssPath, rewritten);
    const blobUrl = URL.createObjectURL(
      new Blob([rewritten], { type: 'text/css' })
    );
    blobUrls.push(blobUrl);
    urlMap.set(cssPath, blobUrl);
  }

  const rawHtml = await fileMap.get(indexPath)!.async('string');
  const doc = new DOMParser().parseFromString(rawHtml, 'text/html');
  const baseDir = indexPath.includes('/')
    ? indexPath.slice(0, indexPath.lastIndexOf('/'))
    : '';

  // Inline local stylesheets so opaque-origin sandboxed iframes apply them reliably
  doc.querySelectorAll('link[rel="stylesheet"][href]').forEach((node) => {
    const ref = node.getAttribute('href');
    const resolved = resolveRelative(baseDir, ref);
    if (!resolved) return;
    const key = rewrittenCssMap.has(resolved)
      ? resolved
      : rewrittenCssMap.has(rootPrefix + resolved)
      ? rootPrefix + resolved
      : null;
    if (key) {
      const style = doc.createElement('style');
      style.textContent = rewrittenCssMap.get(key) || '';
      node.replaceWith(style);
    }
  });

  // Inline local classic scripts for reliable execution inside sandboxed iframes
  doc.querySelectorAll('script[src]').forEach((node) => {
    const ref = node.getAttribute('src');
    const resolved = resolveRelative(baseDir, ref);
    if (!resolved) return;
    const key = jsTextMap.has(resolved)
      ? resolved
      : jsTextMap.has(rootPrefix + resolved)
      ? rootPrefix + resolved
      : null;
    if (key && node.getAttribute('type') !== 'module') {
      const inlineScript = doc.createElement('script');
      inlineScript.textContent = jsTextMap.get(key) || '';
      node.replaceWith(inlineScript);
    } else if (key) {
      node.setAttribute('src', urlMap.get(key) || ref || '');
    }
  });

  const rewriteAttr = (selector: string, attr: string) => {
    doc.querySelectorAll(selector).forEach((node) => {
      const ref = node.getAttribute(attr);
      const resolved = resolveRelative(baseDir, ref);
      if (!resolved) return;
      const target = urlMap.get(resolved) || urlMap.get(rootPrefix + resolved);
      if (target) node.setAttribute(attr, target);
    });
  };

  rewriteAttr('link[href]', 'href');
  rewriteAttr('img[src]', 'src');
  rewriteAttr('source[src]', 'src');
  rewriteAttr('video[poster]', 'poster');
  rewriteAttr('audio[src]', 'src');

  doc.querySelectorAll('img[srcset], source[srcset]').forEach((node) => {
    const rewritten = (node.getAttribute('srcset') || '')
      .split(',')
      .map((item) => {
        const parts = item.trim().split(/\s+/);
        const resolved = resolveRelative(baseDir, parts[0]);
        const target =
          resolved && (urlMap.get(resolved) || urlMap.get(rootPrefix + resolved));
        if (target) parts[0] = target;
        return parts.join(' ');
      })
      .join(', ');
    node.setAttribute('srcset', rewritten);
  });

  return {
    html: '<!doctype html>\n' + doc.documentElement.outerHTML,
    assetCount: fileMap.size,
    blobUrls,
  };
}

/**
 * Generates a real multi-file ZIP archive (index.html + css + js + svg asset)
 * so users can test ZIP extraction and path rewriting immediately.
 */
export async function generateSampleZipFile(): Promise<File> {
  const zip = new JSZip();

  zip.file(
    'index.html',
    `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Northwind Notes</title>
    <link rel="stylesheet" href="assets/style.css" />
  </head>
  <body>
    <main class="shell">
      <img src="assets/mark.svg" alt="Northwind emblem" width="44" height="44" />
      <h1>Northwind Notes</h1>
      <p>Multi-file ZIP bundle extracted in-browser with rewritten CSS, JS, and SVG asset paths.</p>
      <div class="actions">
        <button id="toggle">Switch Accent</button>
        <span id="status">Theme: Sky</span>
      </div>
    </main>
    <script src="assets/app.js"></script>
  </body>
</html>`
  );

  zip.file(
    'assets/style.css',
    `:root { --accent: #2aabee; }
* { box-sizing: border-box; }
body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #0b1120;
  color: #f8fafc;
  font-family: system-ui, -apple-system, sans-serif;
}
.shell {
  max-width: 480px;
  padding: 40px;
  border: 1px solid #1e293b;
  border-radius: 16px;
  background: #0f172a;
}
h1 { margin: 16px 0 10px; font-size: 28px; letter-spacing: -0.02em; }
p { margin: 0 0 24px; color: #94a3b8; line-height: 1.6; }
.actions { display: flex; align-items: center; gap: 14px; }
button {
  border: 0;
  border-radius: 8px;
  background: var(--accent);
  color: #05131d;
  padding: 10px 18px;
  font-weight: 600;
  cursor: pointer;
}
#status { font-size: 13px; color: #cbd5e1; font-family: ui-monospace, monospace; }`
  );

  zip.file(
    'assets/app.js',
    `const accents = [
  { name: 'Sky', hex: '#2aabee' },
  { name: 'Emerald', hex: '#10b981' },
  { name: 'Amber', hex: '#f59e0b' }
];
let idx = 0;
document.getElementById('toggle').addEventListener('click', () => {
  idx = (idx + 1) % accents.length;
  document.documentElement.style.setProperty('--accent', accents[idx].hex);
  document.getElementById('status').textContent = 'Theme: ' + accents[idx].name;
});`
  );

  zip.file(
    'assets/mark.svg',
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none">
  <rect width="48" height="48" rx="12" fill="#172536"/>
  <path d="M12 25L35 14L27 36L21 28L12 25Z" fill="#2AABEE"/>
</svg>`
  );

  const blob = await zip.generateAsync({ type: 'blob' });
  return new File([blob], 'northwind-notes.zip', { type: 'application/zip' });
}
