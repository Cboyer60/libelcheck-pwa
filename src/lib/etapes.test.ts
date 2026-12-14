import { expect, test } from 'vitest'
import { BORNES, etapesDuCertificat, etapesPour } from './etapes'
import { conformite, type Maillon } from './preuve'

test('etapesPour : code écrit à la main, plus aucune étape n\'exige le QR', () => {
  for (const role of ['vendeur', 'acheteur'] as const) {
    expect(etapesPour(role, false).some(e => e.qr)).toBe(true)
    const m = etapesPour(role, true)
    expect(m.some(e => e.qr)).toBe(false)
    expect(m.some(e => /code .*écrit/.test(e.texte))).toBe(true)
    expect(m).toHaveLength(etapesPour(role, false).length)
  }
})

test('etapesPour : la photo sur la balance seulement avec une balance déclarée', () => {
  expect(etapesPour('vendeur', false).some(e => e.balance)).toBe(false)
  expect(etapesPour('vendeur', false, true).at(-1)).toMatchObject({ balance: true, facultatif: true })
  expect(etapesPour('vendeur', true, true)).toHaveLength(etapesPour('vendeur', false).length + 1)
  expect(etapesPour('acheteur', false, true)).toEqual(etapesPour('acheteur', false))
})

test('etapesDuCertificat retrouve le code écrit et la balance d\'après les photos', () => {
  const avec = etapesPour('vendeur', true, true)
  expect(etapesDuCertificat('vendeur', avec.map(e => e.texte))).toEqual(avec)
  expect(etapesDuCertificat('vendeur', [])).toEqual(etapesPour('vendeur', false))
})

test('conformité complète sans QR quand le code est écrit à la main', () => {
  const etapes = etapesPour('acheteur', true)
  const photos: Maillon[] = etapes.map((e, i) => ({ rang: i + 1, etape: e.texte, sha256: 'x', heure_tel: new Date(i * 10_000).toISOString(), chrono_ms: i * 10_000, qr: null }))
  expect(conformite(photos, etapes, 'AB23CD', BORNES).niveau).toBe('complet')
})
