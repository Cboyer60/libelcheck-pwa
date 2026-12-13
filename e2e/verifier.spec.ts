import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { dossierAcheteur, enregistrerPdf, fausseCamera, indice, sansGalerie } from './outils'

// Le certificat du dossier tel que l'appli l'a rangé dans « Mes dossiers » (IndexedDB).
const certificatRange = (page: Page) => page.evaluate(() => new Promise<Record<string, unknown>>((ok, ko) => {
  const o = indexedDB.open('libelcheck')
  o.onerror = () => ko(o.error)
  o.onsuccess = () => {
    const r = o.result.transaction('dossiers').objectStore('dossiers').getAll()
    r.onsuccess = () => ok(r.result[0].cert)
  }
}))

const indiceVerifie = (page: Page) => page.locator('dt', { hasText: 'Indice de confiance' }).locator('xpath=following-sibling::dd[1]')

async function deposer(page: Page, name: string, mimeType: string, buffer: Buffer) {
  await page.getByLabel(/Le certificat PDF/).setInputFiles({ name, mimeType, buffer })
}

test.beforeEach(async ({ page }) => {
  await fausseCamera(page, { qr: true })
  await dossierAcheteur(page)
})

test('certificat PDF : intact accepté, photo retouchée refusée', async ({ page }, info) => {
  const { score } = await indice(page)
  await (await enregistrerPdf(page)).saveAs(info.outputPath('certificat.pdf'))
  const pdf = await readFile(info.outputPath('certificat.pdf'))

  await page.getByRole('link', { name: 'Vérifier' }).click()
  await deposer(page, 'certificat.pdf', 'application/pdf', pdf)
  await expect(page.getByRole('heading', { name: 'Dossier intact' })).toBeVisible()
  await expect(page.getByText('3 photos, dans l\'ordre de prise')).toBeVisible()
  // L'indice est recalculé depuis les photos signées : le même qu'au résultat.
  await expect(indiceVerifie(page)).toHaveText(new RegExp(`^${score}/100 Confiance (élevée|moyenne|faible)$`))

  // Un octet de la première photo JPEG intégrée change : son empreinte ne correspond plus.
  const modifie = Buffer.from(pdf)
  const jpeg = modifie.indexOf(Buffer.from([0xff, 0xd8, 0xff]))
  expect(jpeg).toBeGreaterThan(0)
  modifie[jpeg + 1000] ^= 0xff
  await deposer(page, 'certificat-modifie.pdf', 'application/pdf', modifie)
  await expect(page.getByRole('heading', { name: 'Dossier altéré' })).toBeVisible()
  await expect(page.getByText(/photo 1 absente du PDF ou modifiée/)).toBeVisible()
})

test('certificat JSON : intact accepté, en-tête modifié refusé', async ({ page }) => {
  test.skip(sansGalerie(page), 'le certificat est relu dans la galerie, indisponible dans le WebKit de Playwright')
  const cert = await certificatRange(page)
  await page.getByRole('link', { name: 'Vérifier' }).click()

  await deposer(page, 'certificat.json', 'application/json', Buffer.from(JSON.stringify(cert)))
  await expect(page.getByRole('heading', { name: 'Dossier intact' })).toBeVisible()
  const score = (cert.conformite as { score: number }).score
  await expect(indiceVerifie(page)).toHaveText(new RegExp(`^${score}/100 Confiance`))
  await expect(page.getByText(/Le fichier annonce/)).toHaveCount(0)

  // Indice retouché dans le fichier : il n'est pas signé, le dossier reste intact mais le recalcul prime.
  const gonfle = { ...cert, conformite: { ...(cert.conformite as object), score: 7 } }
  await deposer(page, 'certificat-indice.json', 'application/json', Buffer.from(JSON.stringify(gonfle)))
  await expect(page.getByRole('heading', { name: 'Dossier intact' })).toBeVisible()
  await expect(indiceVerifie(page)).toContainText(`${score}/100 Confiance`)
  await expect(page.getByText("Le fichier annonce 7/100 : l'indice a été modifié après la prise. Seul le recalcul ci-dessus compte.")).toBeVisible()

  await deposer(page, 'certificat-modifie.json', 'application/json', Buffer.from(JSON.stringify({ ...cert, plateforme: 'vinted' })))
  await expect(page.getByRole('heading', { name: 'Dossier altéré' })).toBeVisible()
  await expect(page.getByText(/en-tête modifié/)).toBeVisible()
})
