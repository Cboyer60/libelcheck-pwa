import { readFileSync } from 'node:fs'
import { PDFDocument } from 'pdf-lib'
import { expect, test } from 'vitest'
import { creerPdf, lirePdf } from './pdf'
import { sha256Hex, type Certificat } from './preuve'

const jpg = new Uint8Array(readFileSync(new URL('./mini.test.jpg', import.meta.url)))

async function certificat(): Promise<Certificat> {
  const photo = (rang: number, etape: string) => ({
    rang, etape, sha256: '', heure_tel: '2026-12-12T15:13:0' + rang + '.000Z', chrono_ms: rang * 5000, qr: rang === 2 ? 'AB23CD' : null,
    maillon: 'm' + rang, signature: 's' + rang, taille: jpg.length, resolution: '8×6', fichier: `photo-${rang}.jpg`,
  })
  const c = {
    application: 'LibelCheck', version: 'test', avertissement: '', dossier: 'AB23CD', plateforme: 'vinted', role: 'vendeur',
    debut: '2026-12-12T15:13:00.000Z', fin: '2026-12-12T15:14:00.000Z', h0: 'h0',
    installation: { empreinte: 'e62fb7b1cfd200c1', cle_publique: {}, cle_ephemere: false, stockage_persistant: true },
    bornes_ecarts_s: { min: 3, max: 90 }, reprises: 1,
    conformite: { niveau: 'partiel', raisons: ['Écart de 2 s entre les photos 1 et 2 (minimum 3 s)'] },
    photos: [photo(1, "L'article, bien éclairé"), photo(2, 'Le colis fermé, QR LibelCheck collé sur la fermeture')],
    appareil: { navigateur: 'test', camera: 'test' },
  } as Certificat
  for (const p of c.photos) p.sha256 = await sha256Hex(new Blob([jpg]))
  return c
}

test('le PDF rend le certificat joint et les photos intactes', async () => {
  const cert = await certificat()
  const lu = await lirePdf(await creerPdf(cert, [jpg, jpg], { url: 'https://exemple.test/' }))
  expect(lu?.cert).toEqual(cert)
  expect(lu?.images).toHaveLength(2)
  for (const img of lu!.images) expect(await sha256Hex(new Blob([img as BlobPart]))).toBe(cert.photos[0].sha256)
})

test('lirePdf : null pour un PDF sans certificat LibelCheck', async () => {
  const doc = await PDFDocument.create()
  doc.addPage()
  expect(await lirePdf(await doc.save())).toBeNull()
})

test('certificat vendeur complet (article, 5 photos, indice, remarques) sur une seule page', async () => {
  const cert = await certificat()
  const photos = [1, 2, 3, 4, 5].map(r => ({ ...cert.photos[0], rang: r, etape: r === 5 ? 'Le colis sur la balance, poids lisible' : 'Le colis fermé, QR LibelCheck collé sur la fermeture', qr: 'AB23CD' }))
  const plein: Certificat = {
    ...cert, photos,
    article: { intitule: 'Pull en laine bleu marine taille M', nombre: 2, categorie: 'pull', poids_attendu_g: [630, 2000] },
    conformite: {
      niveau: 'partiel', score: 72, raisons: ['Écart de 2 s entre les photos 1 et 2 (minimum 3 s)', 'Données du téléphone non protégées : le navigateur peut effacer la clé'],
      criteres: [['Photos demandées', 30, 30], ['Lien avec le colis (QR)', 25, 25], ['Rythme des photos', 10, 20], ["Cohérence de l'horloge", 15, 15], ['Appareil et clé', 6, 10]].map(([nom, points, max]) => ({ nom: nom as string, points: points as number, max: max as number })),
    },
  } as Certificat
  const doc = await PDFDocument.load(await creerPdf(plein, photos.map(() => jpg), { url: 'https://exemple.test/' }))
  expect(doc.getPageCount()).toBe(1)
})
