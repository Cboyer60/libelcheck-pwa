import { afterEach, describe, expect, it, vi } from 'vitest'
import { cameraExpliquee, etatCamera } from './navigateur'

function simule(etat: PermissionState | 'absent' | 'rejet', dejaVue = false) {
  const store = new Map(dejaVue ? [['libelcheck-camera-expliquee', '1']] : [])
  vi.stubGlobal('localStorage', { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) })
  vi.stubGlobal('navigator', etat === 'absent' ? {} : {
    permissions: { query: () => (etat === 'rejet' ? Promise.reject(new TypeError('camera')) : Promise.resolve({ state: etat })) },
  })
}
afterEach(() => vi.unstubAllGlobals())

describe('etatCamera', () => {
  it('autorisée : pas de carte', async () => { simule('granted'); expect(await etatCamera()).toBe('ok') })
  it('refusée : la carte dit comment la réactiver, même déjà vue', async () => { simule('denied', true); expect(await etatCamera()).toBe('refusee') })
  it('à demander : la carte une seule fois', async () => {
    simule('prompt'); expect(await etatCamera()).toBe('expliquer')
    cameraExpliquee(); expect(await etatCamera()).toBe('ok')
  })
  it('sans API des autorisations, ou camera inconnue (Firefox)', async () => {
    simule('absent'); expect(await etatCamera()).toBe('expliquer')
    simule('rejet', true); expect(await etatCamera()).toBe('ok')
  })
})
