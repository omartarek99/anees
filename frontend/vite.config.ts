import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// The site's Content-Security-Policy (vercel.json) lets the inline <script>s of index.html run by their sha256 hashes. Editing one of them changes
// its hash, so the build stops and prints the new hash to put in vercel.json -- otherwise the policy would block that script on the live site.
const cspInlineScripts = () => ({
  name: 'csp-inline-scripts',
  apply: 'build' as const,
  transformIndexHtml(html: string) {
    const policy = readFileSync(new URL('../vercel.json', import.meta.url), 'utf8');
    for (const [, attrs, code] of html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)) {
      if (/application\/ld\+json/.test(attrs)) continue; // data, not a script
      const hash = `'sha256-${createHash('sha256').update(code.replace(/\r\n/g, '\n')).digest('base64')}'`; // as Vercel builds it (LF)
      if (!policy.includes(hash)) throw new Error(`An inline <script> in index.html changed. Put ${hash} in place of its old hash in vercel.json (script-src).`);
    }
  },
});

// Developer notes in index.html stay in the source, not in the pages the site serves.
const stripHtmlComments = () => ({
  name: 'strip-html-comments',
  apply: 'build' as const,
  transformIndexHtml: (html: string) => html.replace(/<!--[\s\S]*?-->\s*/g, ''),
});

export default defineConfig(({ isSsrBuild }) => ({
  plugins: [react(), cspInlineScripts(), stripHtmlComments()],
  // The source code is not shipped with the site: no source maps, and no comments left in the built files.
  esbuild: { legalComments: 'none' },
  build: {
    sourcemap: false,
    // The pre-render build (npm run build, scripts/prerender.mjs) is a Node bundle: it keeps the default file names and chunks.
    rollupOptions: isSsrBuild ? {} : {
      // Libraries change far less often than app code: separate chunks stay cached across deploys.
      // 10-character hashes (the default is 8): every built file gets a new address, so a browser that cached a "not found" for an old address during a
      // deploy (the files are cached for a year) never asks for it again.
      output: { entryFileNames: 'assets/[name]-[hash:10].js', chunkFileNames: 'assets/[name]-[hash:10].js', assetFileNames: 'assets/[name]-[hash:10][extname]', manualChunks: { react: ['react', 'react-dom', 'react-router-dom'], motion: ['framer-motion'] } },
    },
  },
  server: {
    // Not 5173 — that's taken by another local project on this machine; kept off the common
    // default more generally so the two don't collide again next time either.
    port: 5190,
    proxy: {
      '/api': {
        target: 'http://localhost:4000',
        changeOrigin: true,
      },
    },
  },
}));
