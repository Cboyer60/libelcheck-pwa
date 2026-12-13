import { afterEach, describe, expect, test, vi } from 'vitest'
import { rechargerSur, versionPerimee, versionPubliee } from './version'

afterEach(() => vi.unstubAllGlobals())

test('versionPerimee : morceau de code disparu après une mise à jour, selon le navigateur', () => {
  expect(versionPerimee(new TypeError('Failed to fetch dynamically imported module: https://x/assets/pdf-C9aLQ0ja.js'))).toBe(true) // Chrome
  expect(versionPerimee(new TypeError('Importing a module script failed.'))).toBe(true) // Safari
  expect(versionPerimee(new TypeError('error loading dynamically imported module: https://x/a.js'))).toBe(true) // Firefox
  expect(versionPerimee(new Error('JPEG'))).toBe(false)
  expect(versionPerimee(undefined)).toBe(false)
})

describe('versionPubliee', () => {
  // version.json simulé ; __COMMIT__ est le commit courant, injecté par vite.config.ts.
  const publie = (json: () => unknown, ok = true) => {
    const f = vi.fn(async () => ({ ok, json: async () => json() }))
    vi.stubGlobal('fetch', f)
    return f
  }

  test('autre commit publié : version et commit à afficher', async () => {
    const f = publie(() => ({ version: '9.9.9', commit: 'zzz9999' }))
    expect(await versionPubliee()).toBe('9.9.9 (zzz9999)')
    expect(f).toHaveBeenCalledWith('./version.json', { cache: 'no-store' }) // jamais la copie du cache
  })

  test('même commit, commit vide, erreur HTTP, JSON illisible, hors ligne : rien à proposer', async () => {
    publie(() => ({ version: '9.9.9', commit: __COMMIT__ }))
    expect(await versionPubliee()).toBeNull()
    publie(() => ({ version: '9.9.9', commit: '' }))
    expect(await versionPubliee()).toBeNull()
    publie(() => ({ version: '9.9.9', commit: 'zzz9999' }), false)
    expect(await versionPubliee()).toBeNull()
    publie(() => { throw new SyntaxError('Unexpected token <') }) // page d'erreur HTML à la place du JSON
    expect(await versionPubliee()).toBeNull()
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch') }))
    expect(await versionPubliee()).toBeNull()
  })
})

describe('rechargerSur', () => {
  const navigateur = () => {
    const stockage = new Map<string, string>()
    const reload = vi.fn(), replaceState = vi.fn()
    vi.stubGlobal('sessionStorage', { getItem: (k: string) => stockage.get(k) ?? null, setItem: (k: string, v: string) => stockage.set(k, v) })
    vi.stubGlobal('location', { reload })
    vi.stubGlobal('history', { replaceState })
    return { reload, replaceState }
  }

  test("recharge sur l'écran demandé, puis pas plus d'une fois par minute", () => {
    const nav = navigateur()
    expect(rechargerSur('/dossiers')).toBe(true)
    expect(nav.replaceState).toHaveBeenCalledWith(null, '', '#/dossiers')
    expect(nav.reload).toHaveBeenCalledTimes(1)
    // Le fichier manque vraiment : pas de boucle de rechargements.
    expect(rechargerSur('/dossiers')).toBe(false)
    expect(nav.reload).toHaveBeenCalledTimes(1)
  })

  test('demandé par un clic : recharge même juste après un rechargement', () => {
    const nav = navigateur()
    rechargerSur('/')
    expect(rechargerSur('/verifier', true)).toBe(true)
    expect(nav.reload).toHaveBeenCalledTimes(2)
  })
})
