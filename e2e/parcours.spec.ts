import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'
import { CODE_QR, LIGNE_CLE, cameraPrete, dossierAcheteur, enregistrerPdf, fausseCamera, garder, indice, messageRangement, prendre, sansGalerie } from './outils'

const ACCUEIL = "La preuve de ce qu'il y avait dans le colis"
const onglets = (page: Page) => page.getByRole('navigation', { name: 'Navigation principale' })
const etape = (page: Page, n: number, total: number) => expect(page.getByText(`Étape ${n} sur ${total}`, { exact: true })).toBeVisible()
const titre = (page: Page, texte: string) => expect(page.getByRole('heading', { level: 1, name: texte })).toBeVisible()

test('accueil : les deux tuiles, pas de derniers dossiers au premier lancement', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: ACCUEIL })).toBeVisible()
  await expect(onglets(page)).toBeVisible()
  const tuiles = page.getByRole('navigation', { name: 'Que faites-vous ?' }).getByRole('link')
  await expect(tuiles).toHaveText([/Je vends/, /Je reçois un colis/])
  await expect(page.getByRole('heading', { name: 'Derniers dossiers' })).toHaveCount(0)
})

test('vendeur : code créé, plateforme, article, 4 photos sans balance, certificat PDF', async ({ page }, info) => {
  await fausseCamera(page) // pas de QR filmé : le code est écrit à la main
  await page.goto('./')
  await page.getByRole('link', { name: /Je vends/ }).click()
  await etape(page, 1, 4)
  await titre(page, "J'envoie un colis")
  await expect(onglets(page)).toHaveCount(0) // masqués pendant tout le dossier
  await page.getByRole('button', { name: 'Créer un code' }).click()
  await expect(page).toHaveURL(/#\/d\/[2-9A-HJKMNP-Z]{6}\?r=vendeur&m=1$/)
  const code = /#\/d\/(\w{6})/.exec(page.url())![1]

  await etape(page, 2, 4)
  await titre(page, 'Où a eu lieu la vente ?')
  await expect(page.getByText(`Dossier ${code}`)).toBeVisible()
  await page.getByRole('button', { name: 'Vinted' }).click()
  await etape(page, 3, 4)
  await titre(page, 'Ce que vous envoyez')
  await expect(page.getByText(`Dossier VIN-${code}`)).toBeVisible()
  await page.getByLabel("Intitulé de l'annonce").fill("Jean Levi's 501 taille 32")
  await expect(page.getByLabel('Catégorie')).toHaveValue('jean')
  await expect(page.getByText("Devinée d'après l'intitulé")).toBeVisible()
  await expect(page.getByText(/Poids attendu du colis : entre/)).toBeVisible()
  await page.getByRole('button', { name: 'Continuer vers les photos' }).click()

  await expect(page.getByText(`Écrivez au feutre sur la fermeture : VIN-${code}`)).toBeVisible()
  await expect(page.getByText('Photo 1/4')).toBeVisible()
  // Refaire depuis l'aperçu : la photo est retirée, on reste à l'étape 1.
  await cameraPrete(page)
  await page.getByRole('button', { name: 'Prendre la photo' }).click()
  await page.getByRole('button', { name: 'Refaire' }).click()
  await expect(page.getByText('Photo 1 retirée : reprenez-la.')).toBeVisible()
  await expect(page.getByText('Photo 1/4')).toBeVisible()

  // Sans balance déclarée dans le profil (0.10.0) : pas de photo sur la balance, ni Passer ni Terminer.
  await expect(page.getByRole('button', { name: /^Passer/ })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Terminer' })).toHaveCount(0)
  await prendre(page, 4)
  await expect(page.getByText('Toutes les photos sont prises.')).toBeVisible()
  await page.getByRole('button', { name: 'Créer le certificat' }).click()

  await expect(page.getByRole('heading', { name: `Dossier VIN-${code}` })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^Confiance (élevée|moyenne|faible)$/ })).toBeVisible()
  await expect(page.getByText('4 photos signées · côté vendeur')).toBeVisible()
  // Indice (0.11.0) : code écrit au feutre, pas d'étape QR, donc demi-note pour le lien avec le colis.
  const { score, criteres, somme } = await indice(page)
  expect(criteres['Photos demandées']).toBe('30/30')
  expect(criteres['Lien avec le colis (QR)']).toBe('12/25')
  expect(score).toBe(somme)
  await expect(page.getByText(/Jean Levi's 501 taille 32 \(1 × Jean \/ pantalon\)/)).toBeVisible()
  await expect(messageRangement(page)).toBeVisible()

  // PDF créé dès l'affichage : Ouvrir (nouvel onglet), pas de Partager sans menu de partage, Enregistrer.
  await expect(page.getByText(LIGNE_CLE)).toBeVisible()
  const ouvrir = page.getByRole('link', { name: 'Ouvrir le certificat PDF' })
  await expect(ouvrir).toHaveAttribute('href', /^blob:/)
  await expect(ouvrir).toHaveAttribute('target', '_blank')
  await expect(page.getByRole('button', { name: 'Partager' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: /certificat PDF/ })).toHaveCount(0) // ancien bouton Envoyer/Télécharger
  const pdf = await enregistrerPdf(page)
  expect(pdf.suggestedFilename()).toBe(`libelcheck-VIN-${code}-vendeur-certificat.pdf`)
  const chemin = info.outputPath('certificat.pdf')
  await pdf.saveAs(chemin)
  expect((await readFile(chemin)).subarray(0, 5).toString()).toBe('%PDF-')
})

test('acheteur : le scanner s\'ouvre seul, lit le QR, photos et résultat', async ({ page }) => {
  await fausseCamera(page, { qr: true })
  await page.goto('./')
  await page.getByRole('link', { name: /Je reçois un colis/ }).click()
  await expect(page.getByRole('dialog', { name: 'Je reçois un colis' })).toBeVisible()
  await expect(page).toHaveURL(new RegExp(`#/d/${CODE_QR}\\?r=acheteur$`)) // QR lu sans rien toucher
  await etape(page, 2, 3)
  await titre(page, 'Où a eu lieu la vente ?')
  await expect(onglets(page)).toHaveCount(0)
  await page.getByRole('button', { name: 'Leboncoin' }).click()
  await expect(page.getByText('Le colis fermé, QR LibelCheck intact')).toBeVisible()
  await cameraPrete(page)
  await page.getByRole('button', { name: 'Prendre la photo' }).click()
  await expect(page.locator('.apercu').getByText('QR du dossier lu ✓')).toBeVisible()
  await garder(page)
  await prendre(page, 2)
  await page.getByRole('button', { name: 'Créer le certificat' }).click()

  await expect(page.getByRole('heading', { name: `Dossier LBC-${CODE_QR}` })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^Confiance (élevée|moyenne|faible)$/ })).toBeVisible()
  await expect(page.getByText('3 photos signées · côté acheteur')).toBeVisible()
  const { score, criteres, somme } = await indice(page)
  expect(criteres['Photos demandées']).toBe('30/30')
  expect(criteres['Lien avec le colis (QR)']).toBe('25/25')
  expect(score).toBe(somme)
  await expect(page.getByText(/^1\. Le colis fermé, QR LibelCheck intact · QR ✓$/)).toBeVisible()
  await page.getByRole('link', { name: 'Terminé' }).click()
  await expect(onglets(page)).toBeVisible() // de retour hors du dossier
})

// Bogue connu de la 0.8.0 : l'assistant (lib/ecran.ts) s'éteint après l'article, et hors prise pleinEcran est faux,
// donc les onglets réapparaissent sur l'écran de résultat. test.fail : ce test échouera le jour du correctif, retirez alors .fail.
test.fail('résultat : les onglets restent masqués', async ({ page }) => {
  await fausseCamera(page, { qr: true })
  await dossierAcheteur(page)
  await expect(onglets(page)).toHaveCount(0, { timeout: 2000 })
})

test('QR imprimé ouvert par l\'appareil photo du téléphone (?c=) : le dossier s\'ouvre', async ({ page }) => {
  await page.goto(`./?c=${CODE_QR}`)
  await expect(page).toHaveURL(new RegExp(`#/d/${CODE_QR}$`))
  await expect(page.getByText('Ce colis est protégé par LibelCheck.')).toBeVisible()
})

test('bouton retour du navigateur : une étape à la fois, confirmation avant de quitter la prise', async ({ page }) => {
  await fausseCamera(page, { qr: true })
  await page.goto(`./#/d/${CODE_QR}`)
  const plateforme = page.getByRole('heading', { name: 'Où a eu lieu la vente ?' })
  const quiEtesVous = page.getByRole('heading', { name: 'Qui êtes-vous ?' })
  const article = page.getByRole('heading', { name: 'Ce que vous envoyez' })
  const prise = page.getByRole('button', { name: 'Prendre la photo' })

  await page.getByRole('button', { name: 'Vinted' }).click()
  await expect(page).toHaveURL(/\?p=vinted$/)
  await page.getByRole('button', { name: /J'emballe ce colis/ }).click()
  await expect(page).toHaveURL(/\?p=vinted&r=vendeur$/)
  await page.getByLabel("Intitulé de l'annonce").fill('Console Switch')
  await page.getByRole('button', { name: 'Continuer vers les photos' }).click()
  await expect(page).toHaveURL(/&a=1$/)
  await expect(prise).toBeVisible()

  // Sans photo, pas de question : retour au formulaire de l'article.
  await page.goBack()
  await expect(article).toBeVisible()
  await expect(page.getByLabel("Intitulé de l'annonce")).toHaveValue('Console Switch')
  await page.goBack()
  await expect(quiEtesVous).toBeVisible()
  await page.goBack()
  await expect(plateforme).toBeVisible()

  // De nouveau jusqu'à la prise, avec une photo prise cette fois.
  await page.goForward()
  await page.goForward()
  await page.getByRole('button', { name: 'Continuer vers les photos' }).click()
  await prendre(page, 1)
  await expect(page.getByText('Photo 2/4')).toBeVisible()

  // Refus : on reste sur la prise, photo gardée.
  page.once('dialog', d => { expect(d.message()).toBe('Quitter maintenant ? La photo déjà prise sera perdue.'); d.dismiss() })
  await page.goBack()
  await expect(page).toHaveURL(/&a=1$/)
  await expect(page.getByText('Photo 2/4')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Revoir la dernière photo/ })).toBeVisible()

  // Acceptation, par la croix de la prise cette fois : le dossier est quitté, retour à l'accueil.
  page.once('dialog', d => { expect(d.message()).toBe('Quitter maintenant ? La photo déjà prise sera perdue.'); d.accept() })
  await page.getByRole('button', { name: 'Quitter le dossier' }).click()
  await expect(page.getByRole('heading', { name: ACCUEIL })).toBeVisible()
  await expect(onglets(page)).toBeVisible()
})

test('assistant : ‹ recule d\'une étape, ✕ quitte le dossier', async ({ page }) => {
  await fausseCamera(page) // le scanner s'ouvre plus bas, sans carte caméra
  await page.goto('./')
  await page.getByRole('link', { name: /Je vends/ }).click()
  await page.getByRole('button', { name: 'Créer un code' }).click()
  await page.getByRole('button', { name: 'Vinted' }).click()
  await etape(page, 3, 4)

  const precedent = page.getByRole('button', { name: 'Étape précédente' })
  await precedent.click()
  await etape(page, 2, 4)
  await titre(page, 'Où a eu lieu la vente ?')
  await precedent.click()
  await etape(page, 1, 4)
  await titre(page, "J'envoie un colis")
  await precedent.click()
  await expect(page.getByRole('heading', { name: ACCUEIL })).toBeVisible()

  // ✕ depuis une étape au milieu : retour direct à l'accueil, onglets revenus.
  await page.getByRole('link', { name: /Je reçois un colis/ }).click()
  await page.getByRole('button', { name: 'Taper le code écrit' }).click() // ferme le scanner
  await etape(page, 1, 3)
  await page.getByLabel('Code du colis').fill(CODE_QR)
  await page.getByRole('button', { name: 'Ouvrir' }).click()
  await etape(page, 2, 3)
  await page.getByRole('button', { name: 'Quitter le dossier' }).click()
  await expect(page.getByRole('heading', { name: ACCUEIL })).toBeVisible()
  await expect(onglets(page)).toBeVisible()

  // Lien ouvert directement, sans historique : ‹ mène à l'accueil.
  await page.goto(`./#/d/${CODE_QR}`)
  await etape(page, 2, 4)
  await precedent.click()
  await expect(page.getByRole('heading', { name: ACCUEIL })).toBeVisible()
})

test('Mes dossiers : ouvrir un dossier depuis l\'accueil, revenir à la liste', async ({ page }) => {
  test.skip(sansGalerie(page), 'galerie indisponible dans le WebKit de Playwright (Blob refusés par IndexedDB)')
  await fausseCamera(page, { qr: true })
  await dossierAcheteur(page)
  await page.getByRole('link', { name: 'Terminé' }).click()

  await expect(page.getByRole('heading', { name: 'Derniers dossiers' })).toBeVisible()
  await page.getByRole('link', { name: new RegExp(`LBC-${CODE_QR} · Acheteur`) }).click()
  await expect(page).toHaveURL(/#\/dossiers\?id=/)
  // Barre du dossier (0.10.0) : code et « Acheteur · date » dans le h1, plus de h1 « Dossier … ».
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`^LBC-${CODE_QR} Acheteur · \\d`) })).toBeVisible()
  await expect(page.getByRole('heading', { name: `Dossier LBC-${CODE_QR}` })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Refaire les photos' })).toHaveCount(0) // ouvert depuis la galerie

  // Ouvert depuis l'accueil, le retour de la barre mène quand même à la liste (0.8.1).
  await page.getByRole('button', { name: 'Retour à Mes dossiers' }).click()
  await expect(page.getByRole('heading', { name: 'Mes dossiers' })).toBeVisible()
  await expect(page).toHaveURL(/#\/dossiers$/)

  // Ouvert depuis la liste, le retour du navigateur ferme le dossier.
  await page.getByRole('button', { name: new RegExp(`LBC-${CODE_QR} · Acheteur`) }).click()
  await expect(page.getByRole('heading', { level: 1, name: new RegExp(`^LBC-${CODE_QR}`) })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Mes dossiers' })).toBeVisible()
  await expect(page).toHaveURL(/#\/dossiers$/)
})

test('scanner : plein écran sans débordement horizontal', async ({ page }) => {
  await fausseCamera(page)
  await page.goto('./')
  await page.getByRole('link', { name: /Je reçois un colis/ }).click()
  const scanner = page.getByRole('button', { name: 'Taper le code écrit' })
  await expect(scanner).toBeVisible()
  // L'en-tête de l'assistant, à marges négatives, dépassait de 16 px quand l'écran passe à padding 0.
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0)
})
