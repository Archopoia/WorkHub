import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import type { Plugin } from 'vite'
import { defineConfig } from 'vitest/config'

const here = (path: string): string => fileURLToPath(new URL(path, import.meta.url))

/**
 * What a built page may do: run and load the files that lie next to it, and nothing from anywhere else.
 * It is written into the page itself because a static host lets nobody set headers. frame-ancestors is
 * missing on purpose, browsers ignore it in a page. fflate must be used without its async half, and
 * worklets come from files: both would need blob: scripts, which this forbids.
 */
const POLICY = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "media-src 'self' blob:",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
  "object-src 'none'",
].join('; ')

/** Puts the policy first in the head of the built page. While developing it stays away, Vite needs more than it allows. */
const policy: Plugin = {
  name: 'policy',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: POLICY }, injectTo: 'head-prepend' }],
}

/** Everything that is handed out with the build and was made by somebody else. The licences ask to be handed out with it. */
const BORROWED = ['@fontsource-variable/montserrat', '@fontsource-variable/playfair-display', '@fontsource/patrick-hand', 'react', 'react-dom', 'scheduler', 'zustand', 'zod', 'idb', 'fflate', 'three']

const licences: Plugin = {
  name: 'licences',
  generateBundle() {
    const texts = BORROWED.map((name) => `${name}\n${'='.repeat(name.length)}\n\n${readFileSync(here(`node_modules/${name}/LICENSE`), 'utf8').trim()}\n`)
    this.emitFile({ type: 'asset', fileName: 'licences.txt', source: texts.join('\n\n') })
  },
  configureServer(server) {
    server.middlewares.use('/licences.txt', (_, answer) => {
      answer.setHeader('content-type', 'text/plain; charset=utf-8')
      answer.end(BORROWED.map((name) => readFileSync(here(`node_modules/${name}/LICENSE`), 'utf8')).join('\n\n'))
    })
  },
}

/**
 * The build is a fully static site with relative URLs, so the same output works
 * under a GitHub Pages sub-path, from any static host, or behind the optional server.
 *
 * three.js and React get files of their own: both change rarely and stay in the browser's cache,
 * and pages without the world never ask for three.js.
 */
export default defineConfig({
  base: './',
  plugins: [react(), policy, licences],
  resolve: { alias: { '@': here('./src') } },
  build: {
    outDir: '../play',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1600,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: 'three', test: /node_modules[\\/]three[\\/]/, priority: 20 },
            { name: 'ui', test: /node_modules[\\/](react|react-dom|scheduler|zustand)[\\/]/, priority: 20 },
          ],
        },
      },
    },
  },
  server: { port: 5173, strictPort: true },
  worker: { format: 'es' },
  test: { testTimeout: 90_000, include: ['tests/**/*.test.ts'] },
})
