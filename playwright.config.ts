import { defineConfig, devices } from '@playwright/test'

// Tests de bout en bout sur le build de production (npm run build + vite preview) : c'est lui qui a le
// service worker et le manifeste. Appareils tactiles émulés : WebKit pour l'iPhone, Chromium pour Android.
export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173/',
    trace: 'retain-on-failure',
    // Sans service worker, page.route voit toutes les requêtes ; pwa.spec.ts le réactive.
    serviceWorkers: 'block',
  },
  projects: [
    // iPhone : moteur WebKit, celui de Safari iOS (sans être Safari iOS lui-même).
    { name: 'iphone', use: { ...devices['iPhone 14'] }, testIgnore: /ordinateur/ },
    { name: 'android', use: { ...devices['Pixel 7'] }, testIgnore: /ordinateur/ },
    { name: 'tablette', use: { ...devices['Galaxy Tab S4'] }, testIgnore: /ordinateur/ },
    { name: 'ordinateur', use: { ...devices['Desktop Chrome'] }, testMatch: /ordinateur/ },
  ],
  webServer: {
    command: 'npm run build && npx vite preview --port 4173 --strictPort',
    url: 'http://localhost:4173/',
    reuseExistingServer: !process.env.CI,
    timeout: 180_000,
  },
})
