import { defineConfig } from 'vite'
import preact from '@preact/preset-vite'
import tailwindcss from '@tailwindcss/vite'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const panelDir = path.dirname(fileURLToPath(import.meta.url))
const site = JSON.parse(
  fs.readFileSync(path.join(panelDir, '..', 'site.config.json'), 'utf8')
)

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')

function siteMeta(config) {
  return {
    name: 'site-meta',
    transformIndexHtml(html) {
      return {
        html: html.replace(
          /<html lang="[^"]*">/,
          `<html lang="${config.idioma || 'es'}">`
        ),
        tags: [
          {
            tag: 'title',
            children: escapeHtml(`Panel · ${config.nombre || ''}`),
            injectTo: 'head',
          },
        ],
      }
    },
  }
}

export default defineConfig({
  plugins: [preact(), tailwindcss(), siteMeta(site)],
  base: './',
  // El panel lee su propio adminpanel/.env (no el .env del sitio).
  server: {
    port: 5174,
    strictPort: true,
    proxy: {
      // API PHP local
      '/api': {
        target: 'http://127.0.0.1:8000',
        changeOrigin: true,
      },
      // Archivos subidos (media/ en la raíz del repo)
      '/media': {
        target: 'http://127.0.0.1:8001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/media/, ''),
      },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
  },
})
