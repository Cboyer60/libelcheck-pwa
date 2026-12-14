import { describe, expect, test } from 'vitest'
import { codeFromText, conformite, enteteHash, linkHash, newCode, nomDossier, plateformeDuTexte, sha256Hex, signLink, verifyChain, type Etape, type Maillon } from './preuve'

test('newCode : 6 caractères lisibles, différents à chaque appel', () => {
  const codes = new Set(Array.from({ length: 500 }, newCode))
  expect(codes.size).toBe(500)
  for (const c of codes) expect(c).toMatch(/^[23456789ABCDEFGHJKMNPQRSTUVWXYZ]{6}$/)
})

test('codeFromText : URL du QR, code tapé, ou rejet', () => {
  expect(codeFromText('https://cboyer60.github.io/libelcheck/?c=AB23CD')).toBe('AB23CD')
  expect(codeFromText(' ab23cd ')).toBe('AB23CD')
  expect(codeFromText('AB23C0')).toBeNull() // 0 exclu
  expect(codeFromText('https://exemple.fr/')).toBeNull()
  expect(codeFromText('<img src=x>')).toBeNull()
  expect(codeFromText(null)).toBeNull()
  expect(codeFromText('vin-ab23cd')).toBe('AB23CD') // préfixe de plateforme accepté
  expect(codeFromText('LBC-AB23CD')).toBe('AB23CD')
  expect(codeFromText('XYZ-AB23CD')).toBeNull()
})

test('nomDossier : préfixe de la plateforme, code seul sinon', () => {
  expect(nomDossier('AB23CD', 'vinted')).toBe('VIN-AB23CD')
  expect(nomDossier('AB23CD', 'leboncoin')).toBe('LBC-AB23CD')
  expect(nomDossier('AB23CD')).toBe('AB23CD')
  expect(nomDossier('AB23CD', 'toString')).toBe('AB23CD') // certificat modifié : pas de crash
})

test('plateformeDuTexte : préfixe tapé, sinon null', () => {
  expect(plateformeDuTexte(' lbc-ab23cd')).toBe('leboncoin')
  expect(plateformeDuTexte('VIN-AB23CD')).toBe('vinted')
  expect(plateformeDuTexte('AB23CD')).toBeNull()
  expect(plateformeDuTexte('https://cboyer60.github.io/libelcheck/?c=AB23CD')).toBeNull()
})

test('sha256Hex : empreinte connue de « abc »', async () => {
  expect(await sha256Hex(new Blob(['abc']))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
})

// Construit une chaîne de n photos signée comme le fait la capture.
async function chaine(n: number, h0 = 'a'.repeat(64)) {
  const keys = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])
  const cert = { h0, installation: { cle_publique: await crypto.subtle.exportKey('jwk', keys.publicKey) }, photos: [] as (Maillon & { maillon: string; signature: string })[] }
  let prev = cert.h0
  for (let i = 0; i < n; i++) {
    const p: Maillon = { rang: i + 1, etape: 'étape ' + i, sha256: String(i).repeat(64), heure_tel: `2026-12-12T12:00:0${i}.000Z`, chrono_ms: i * 5000, qr: null }
    const maillon = await linkHash(prev, p)
    cert.photos.push({ ...p, maillon, signature: await signLink(keys.privateKey, maillon) })
    prev = maillon
  }
  return cert
}

describe('verifyChain', () => {
  test('chaîne intacte acceptée', async () => {
    expect(await verifyChain(await chaine(3))).toEqual([])
  })

  test('photo modifiée, retirée ou réordonnée détectée', async () => {
    const modif = await chaine(3)
    modif.photos[1].etape = 'autre chose'
    expect((await verifyChain(modif))[0]).toMatch(/photo 2/)

    const retiree = await chaine(3)
    retiree.photos.splice(1, 1)
    expect((await verifyChain(retiree))[0]).toMatch(/photo 3/)

    const inverse = await chaine(3)
    inverse.photos.reverse()
    expect((await verifyChain(inverse)).length).toBeGreaterThan(0)
  })

  test("signature d'une autre installation refusée", async () => {
    const cert = await chaine(2), autre = await chaine(2)
    cert.installation = autre.installation
    expect((await verifyChain(cert))[0]).toMatch(/signature/)
  })
})

describe('en-tête signé', () => {
  const entete = {
    alea: 'b'.repeat(64), dossier: 'AB23CD', plateforme: 'vinted', role: 'vendeur',
    article: { intitule: 'Jean Levi\'s 501', categorie: 'jean', nombre: 1, poids_attendu_g: [430, 1300] },
  } as const

  test('accepté intact, refusé si l\'article, le côté ou le dossier change', async () => {
    const cert = { ...entete, ...await chaine(2, await enteteHash(entete)) }
    expect(await verifyChain(cert)).toEqual([])
    expect((await verifyChain({ ...cert, article: { ...entete.article, categorie: 'tshirt' } }))[0]).toMatch(/en-tête/)
    expect((await verifyChain({ ...cert, article: { ...entete.article, poids_attendu_g: [100, 200] } }))[0]).toMatch(/en-tête/)
    expect((await verifyChain({ ...cert, role: 'acheteur' }))[0]).toMatch(/en-tête/)
    expect((await verifyChain({ ...cert, dossier: 'K7MX4P' }))[0]).toMatch(/en-tête/)
  })

  test('acheteur sans article : en-tête signé aussi', async () => {
    const e = { alea: 'c'.repeat(64), dossier: 'AB23CD', plateforme: 'vinted', role: 'acheteur' } as const
    const cert = { ...e, ...await chaine(1, await enteteHash(e)) }
    expect(await verifyChain(cert)).toEqual([])
    expect((await verifyChain({ ...cert, plateforme: 'leboncoin' }))[0]).toMatch(/en-tête/)
  })
})

describe('conformite', () => {
  const ETAPES: Etape[] = [{ texte: 'A' }, { texte: 'B', qr: true }, { texte: 'C', facultatif: true }]
  const BORNES = { min: 3, max: 90 }
  const ph = (rang: number, etape: string, s: number, extra: Partial<Maillon> = {}): Maillon =>
    ({ rang, etape, sha256: '', chrono_ms: s * 1000, heure_tel: new Date(Date.UTC(2026, 11, 12, 12, 0, s)).toISOString(), qr: null, ...extra })

  const points = (r: ReturnType<typeof conformite>) => Object.fromEntries(r.criteres!.map(c => [c.nom, c.points]))

  test('100/100 quand tout est là, photo facultative absente', () => {
    expect(conformite([ph(1, 'A', 0), ph(2, 'B', 20, { qr: 'AB23CD' })], ETAPES, 'AB23CD', BORNES)).toMatchObject({ niveau: 'complet', raisons: [], score: 100 })
  })

  test('un écart hors bornes coûte le rythme : 80, confiance moyenne', () => {
    const r = conformite([ph(1, 'A', 0), ph(2, 'B', 200, { qr: 'AB23CD' })], ETAPES, 'AB23CD', BORNES)
    expect(r).toMatchObject({ niveau: 'partiel', score: 80 })
    expect(r.raisons[0]).toMatch(/200 s/)
  })

  test("QR d'un autre dossier ou photo manquante : 49 au plus, confiance faible", () => {
    const autre = conformite([ph(1, 'A', 0), ph(2, 'B', 20, { qr: 'ZZZZZZ' })], ETAPES, 'AB23CD', BORNES)
    expect(autre).toMatchObject({ niveau: 'faible', score: 49 })
    expect(autre.raisons).toEqual(["QR d'un autre dossier sur la photo 2 (ZZZZZZ)"])
    expect(conformite([ph(1, 'A', 0)], ETAPES, 'AB23CD', BORNES)).toMatchObject({ niveau: 'faible', score: 49 })
  })

  test('QR du dossier jamais lu : lien à 0, 75, confiance moyenne', () => {
    const r = conformite([ph(1, 'A', 0), ph(2, 'B', 20)], ETAPES, 'AB23CD', BORNES)
    expect(r).toMatchObject({ niveau: 'partiel', score: 75, raisons: ['QR du dossier jamais lu sur les photos'] })
  })

  test("code écrit à la main (aucune étape QR) : le lien vaut 12 sur 25", () => {
    const r = conformite([ph(1, 'A', 0), ph(2, 'B', 20)], [{ texte: 'A' }, { texte: 'B' }], 'AB23CD', BORNES)
    expect(points(r)['Lien avec le colis (QR)']).toBe(12)
    expect(r.score).toBe(87)
  })

  test('horloge du téléphone et chrono en désaccord : 0 sur 15 et signalé', () => {
    const p2 = ph(2, 'B', 20, { qr: 'AB23CD', heure_tel: new Date(Date.UTC(2026, 11, 12, 12, 5, 0)).toISOString() })
    const r = conformite([ph(1, 'A', 0), p2], ETAPES, 'AB23CD', BORNES)
    expect(points(r)["Cohérence de l'horloge"]).toBe(0)
    expect(r.score).toBe(85)
    expect(r.raisons[0]).toMatch(/horloge/)
  })

  test('bornes incluses : 3 s et 90 s passent, 2 s et 91 s non', () => {
    const avec = (s: number) => conformite([ph(1, 'A', 0), ph(2, 'B', s, { qr: 'AB23CD' })], ETAPES, 'AB23CD', BORNES)
    expect(avec(3).score).toBe(100)
    expect(avec(90).score).toBe(100)
    expect(avec(2).raisons).toEqual(['Photos 1 et 2 trop rapprochées : 2 s (minimum 3 s)'])
    expect(avec(91).raisons).toEqual(['Photos 1 et 2 trop espacées : 91 s (maximum 90 s)'])
  })

  test("QR lu sur une photo sur deux : la moitié du lien", () => {
    const deuxQr: Etape[] = [{ texte: 'A', qr: true }, { texte: 'B', qr: true }]
    const r = conformite([ph(1, 'A', 0, { qr: 'AB23CD' }), ph(2, 'B', 10)], deuxQr, 'AB23CD', BORNES)
    expect(r).toMatchObject({ score: 88, raisons: ['QR du dossier non lu sur la photo 2'] })
  })

  test('le rythme est proportionnel aux écarts dans les bornes', () => {
    const r = conformite([ph(1, 'A', 0), ph(2, 'B', 1, { qr: 'AB23CD' }), ph(3, 'C', 200)], ETAPES, 'AB23CD', BORNES)
    expect(points(r)['Rythme des photos']).toBe(0)
    expect(r.raisons).toHaveLength(2)
    const un = conformite([ph(1, 'A', 0), ph(2, 'B', 10, { qr: 'AB23CD' }), ph(3, 'C', 200)], ETAPES, 'AB23CD', BORNES)
    expect(points(un)['Rythme des photos']).toBe(10)
  })

  test('clé jetable et données non protégées : 0 sur 10, expliqué', () => {
    const r = conformite([ph(1, 'A', 0), ph(2, 'B', 20, { qr: 'AB23CD' })], ETAPES, 'AB23CD', BORNES, { cleEphemere: true, persistant: false })
    expect(r.score).toBe(90)
    expect(r.raisons).toHaveLength(2)
  })

  test('aucune photo : toutes les obligatoires manquent, pas la facultative', () => {
    expect(conformite([], ETAPES, 'AB23CD', BORNES)).toMatchObject({ niveau: 'faible', score: 45, raisons: ['Photo manquante : A', 'Photo manquante : B'] })
  })
})
