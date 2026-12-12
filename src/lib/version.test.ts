import { expect, test } from 'vitest'
import { versionPerimee } from './version'

test('versionPerimee : morceau de code disparu après une mise à jour, selon le navigateur', () => {
  expect(versionPerimee(new TypeError('Failed to fetch dynamically imported module: https://x/assets/pdf-C9aLQ0ja.js'))).toBe(true) // Chrome
  expect(versionPerimee(new TypeError('Importing a module script failed.'))).toBe(true) // Safari
  expect(versionPerimee(new TypeError('error loading dynamically imported module: https://x/a.js'))).toBe(true) // Firefox
  expect(versionPerimee(new Error('JPEG'))).toBe(false)
  expect(versionPerimee(undefined)).toBe(false)
})
