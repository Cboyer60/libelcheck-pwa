/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { execSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

// Numéro affiché dans l'appli : version de package.json, plus le commit pour savoir exactement quel build tourne.
const version = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version as string
const commit = (() => { try { return execSync('git rev-parse --short HEAD').toString().trim() } catch { return '' } })()

export default defineConfig({
  // Chemins relatifs : le même build marche sur GitHub Pages (sous-dossier) comme à la racine d'un domaine.
  base: './',
  define: { __VERSION__: JSON.stringify(version), __COMMIT__: JSON.stringify(commit) },
  server: { port: 5180, strictPort: true },
  // Les tests de bout en bout (e2e/) sont joués par Playwright, pas par vitest.
  test: { include: ['src/**/*.test.ts'] },
  plugins: [
    vue(),
    // version.json, hors précache : l'appli le relit sur le réseau pour savoir si une version plus récente est publiée.
    { name: 'version-json', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version, commit }) }) } },
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'libelcheck-icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'LibelCheck',
        short_name: 'LibelCheck',
        description: 'Chaîne de preuve photo certifiée entre acheteur et vendeur',
        lang: 'fr',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#0B192C',
        theme_color: '#0B192C',
        icons: [
          // Icônes de la charte (charte/favicons_pwa), déclarées comme dans charte/integration/manifest.webmanifest.
          { src: 'icon-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
          { src: 'icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
          { src: 'libelcheck-icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
    }),
  ],
})
