import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { viteSingleFile } from 'vite-plugin-singlefile'

// `npm run build:single` produces one self-contained HTML file (fonts inlined)
// hosted build: tell the browser to fetch the script fonts at LOW priority (network only, no extra work), so they are already cached when the background atlas build needs them
const preloadFonts = () => ({
  name: 'preload-fonts',
  transformIndexHtml: { order: 'post', handler: (html, ctx) => Object.keys(ctx.bundle || {}).filter((f) => /lw-.*\.woff2$/.test(f)).map((f) => ({ tag: 'link', injectTo: 'head', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: './' + f, crossorigin: '', fetchpriority: 'low' } })) },
})

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [react(), ...(mode === 'single' ? [viteSingleFile()] : [preloadFonts()])],
  build: { assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096, chunkSizeWarningLimit: 2000 },
}))
