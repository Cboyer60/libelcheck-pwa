import { afterEach, describe, expect, test, vi } from 'vitest'

// Vue complet lit document à son chargement ; installation.ts n'en utilise que shallowRef.
vi.mock('vue', () => import('@vue/reactivity'))

// installation.ts agit dès son import (écoute des événements, retrait du manifeste) :
// chaque test simule un appareil puis importe une copie neuve du module.
async function appareil({ tactile = 0, medias = [] as string[], standalone = undefined as boolean | undefined } = {}) {
  vi.resetModules()
  const ecouteurs = new Map<string, (e: Event) => void>()
  const manifeste = { remove: vi.fn() }
  vi.stubGlobal('navigator', { maxTouchPoints: tactile, standalone })
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: medias.includes(q) }))
  vi.stubGlobal('addEventListener', (type: string, f: (e: Event) => void) => ecouteurs.set(type, f))
  vi.stubGlobal('document', { querySelector: (s: string) => (s === 'link[rel="manifest"]' ? manifeste : null) })
  return { module: await import('./installation'), ecouteurs, manifeste }
}

afterEach(() => vi.unstubAllGlobals())

describe('surOrdinateur', () => {
  test('ni tactile ni pointeur grossier : ordinateur, et le manifeste est retiré', async () => {
    const { module, manifeste } = await appareil()
    expect(module.surOrdinateur()).toBe(true)
    expect(manifeste.remove).toHaveBeenCalled() // Chrome n'offre plus « Installer l'application »
  })

  test('écran tactile (téléphone, tablette, PC tactile) : pas un ordinateur', async () => {
    const { module, manifeste } = await appareil({ tactile: 5 })
    expect(module.surOrdinateur()).toBe(false)
    expect(manifeste.remove).not.toHaveBeenCalled()
  })

  test('pointeur grossier sans maxTouchPoints : pas un ordinateur', async () => {
    const { module } = await appareil({ medias: ['(pointer: coarse)'] })
    expect(module.surOrdinateur()).toBe(false)
  })
})

describe('dejaInstallee', () => {
  test('Chrome / Android : mode standalone', async () => {
    expect((await appareil({ tactile: 5, medias: ['(display-mode: standalone)'] })).module.dejaInstallee()).toBe(true)
  })
  test('Safari iOS : navigator.standalone', async () => {
    expect((await appareil({ tactile: 5, standalone: true })).module.dejaInstallee()).toBe(true)
  })
  test('dans le navigateur', async () => {
    expect((await appareil({ tactile: 5, standalone: false })).module.dejaInstallee()).toBe(false)
  })
})

test("invitation à installer : gardée pour plus tard, oubliée une fois l'appli installée", async () => {
  const { module, ecouteurs } = await appareil({ tactile: 5 })
  const e = { preventDefault: vi.fn() } as unknown as Event
  ecouteurs.get('beforeinstallprompt')!(e)
  expect(e.preventDefault).toHaveBeenCalled() // pas de bandeau automatique de Chrome
  expect(module.invitation.value).toBe(e)
  ecouteurs.get('appinstalled')!(new Event('appinstalled'))
  expect(module.invitation.value).toBeNull()
})
