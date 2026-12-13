import { expect, type Page } from '@playwright/test'
import QRCode from 'qrcode'

export const CODE_QR = 'K7MX4P'
export const URL_QR = `https://cboyer60.github.io/libelcheck-pwa/?c=${CODE_QR}`

/**
 * Fausse caméra : getUserMedia renvoie le flux d'un canvas repeint en continu (le flux n'émet
 * d'images que si le canvas change). Avec qr, le canvas montre ce QR, comme un colis filmé.
 * Le menu Partager est retiré pour que « Télécharger le certificat PDF » télécharge vraiment.
 * Sauf expliquee: false, la carte « L'appareil photo » est réputée déjà vue (camera.spec.ts la teste).
 */
export async function fausseCamera(page: Page, { qr = false, expliquee = true } = {}) {
  const image = qr ? await QRCode.toDataURL(URL_QR, { margin: 2, width: 360 }) : null
  await page.addInitScript(([image, expliquee]) => {
    if (expliquee) localStorage.setItem('libelcheck-camera-expliquee', '1')
    const c = document.createElement('canvas')
    c.width = 640; c.height = 480
    const ctx = c.getContext('2d')!
    const img = new Image()
    if (image) img.src = image
    let n = 0
    setInterval(() => {
      n++
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, 640, 480)
      ctx.fillStyle = `hsl(${(n * 7) % 360} 70% 50%)`; ctx.fillRect(0, 0, 640, 30) // bande qui change à chaque image
      if (image && img.complete) ctx.drawImage(img, 140, 80, 360, 360)
      else { ctx.fillStyle = '#0B192C'; ctx.fillRect(200, 140, 240, 200) } // « colis »
    }, 50)
    // Sur le prototype : WebKit ignore une méthode posée sur l'objet navigator.mediaDevices.
    MediaDevices.prototype.getUserMedia = async () => c.captureStream(20)
    // Safari iOS n'a pas BarcodeDetector (WebKit non plus) : sur « iPhone », le QR est lu par jsQR.
    // @ts-expect-error retrait volontaire
    if (/iPhone/.test(navigator.userAgent)) delete window.BarcodeDetector
    // @ts-expect-error retrait volontaire
    delete Navigator.prototype.canShare
    // @ts-expect-error retrait volontaire
    delete Navigator.prototype.share
  }, [image, expliquee] as const)
}

/**
 * Message attendu après la prise. Le WebKit de Playwright refuse les Blob dans IndexedDB (contexte éphémère,
 * comme la navigation privée de Safari) : l'appli doit alors dire que le dossier n'est pas rangé.
 */
export const sansGalerie = (page: Page) => page.context().browser()!.browserType().name() === 'webkit'
export const messageRangement = (page: Page) => page.getByText(sansGalerie(page)
  ? 'Non rangé sur ce téléphone (navigation privée ?) : enregistrez le PDF maintenant.'
  : '✓ Rangé dans Mes dossiers sur ce téléphone.')

/** Attend que la fausse caméra envoie des images. */
export const cameraPrete = (page: Page) =>
  expect.poll(() => page.getByLabel('Aperçu de la caméra').evaluate(v => (v as HTMLVideoElement).videoWidth)).toBeGreaterThan(0)

/**
 * Garde la photo de l'aperçu sans attendre les 5 s : « Garder · n » sans alerte, « Garder quand même » avec
 * (les photos des tests s'enchaînent à moins de 3 s, d'où l'alerte d'écart dès la deuxième).
 */
export async function garder(page: Page) {
  await page.getByRole('button', { name: /^Garder/ }).click()
  await expect(page.getByRole('img', { name: "La photo qui vient d'être prise" })).toBeHidden()
}

/** Prend n photos en gardant chacune depuis l'aperçu. */
export async function prendre(page: Page, n: number) {
  await cameraPrete(page)
  for (let i = 0; i < n; i++) {
    await page.getByRole('button', { name: 'Prendre la photo' }).click()
    await garder(page)
  }
}

/** Parcours acheteur complet depuis l'accueil, QR lu par le scanner. */
export async function dossierAcheteur(page: Page) {
  await page.goto('./')
  await page.getByRole('link', { name: /Je reçois un colis/ }).click()
  await expect(page).toHaveURL(new RegExp(`#/d/${CODE_QR}\\?r=acheteur$`))
  await page.getByRole('button', { name: 'Leboncoin' }).click()
  await prendre(page, 3)
  await page.getByRole('button', { name: 'Créer le certificat' }).click()
  await expect(messageRangement(page)).toBeVisible()
}
