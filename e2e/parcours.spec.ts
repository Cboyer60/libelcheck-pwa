import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { CODE_QR, dossierAcheteur, fausseCamera, prendre } from './outils'

test('accueil : les deux tuiles, pas de derniers dossiers au premier lancement', async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: "La preuve de ce qu'il y avait dans le colis" })).toBeVisible()
  const tuiles = page.getByRole('navigation', { name: 'Que faites-vous ?' }).getByRole('link')
  await expect(tuiles).toHaveText([/Je vends/, /Je reçois un colis/])
  await expect(page.getByRole('heading', { name: 'Derniers dossiers' })).toHaveCount(0)
})

test('vendeur : code créé, plateforme, article, 5 photos, certificat PDF', async ({ page }, info) => {
  await fausseCamera(page) // pas de QR filmé : le code est écrit à la main
  await page.goto('./')
  await page.getByRole('link', { name: /Je vends/ }).click()
  await page.getByRole('button', { name: 'Créer un code' }).click()
  await expect(page).toHaveURL(/#\/d\/[2-9A-HJKMNP-Z]{6}\?r=vendeur&m=1$/)
  const code = /#\/d\/(\w{6})/.exec(page.url())![1]

  await page.getByRole('button', { name: 'Vinted' }).click()
  await page.getByLabel("Intitulé de l'annonce").fill("Jean Levi's 501 taille 32")
  await expect(page.getByLabel('Catégorie')).toHaveValue('jean')
  await expect(page.getByText("Devinée d'après l'intitulé")).toBeVisible()
  await expect(page.getByText(/Poids attendu du colis : entre/)).toBeVisible()
  await page.getByRole('button', { name: 'Continuer vers les photos' }).click()

  await expect(page.getByText(`Écrivez au feutre sur la fermeture : VIN-${code}`)).toBeVisible()
  await expect(page.getByText('Photo 1/5')).toBeVisible()
  // Refaire depuis l'aperçu : la photo est retirée, on reste à l'étape 1.
  await expect.poll(() => page.getByLabel('Aperçu de la caméra').evaluate(v => (v as HTMLVideoElement).videoWidth)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Prendre la photo' }).click()
  await page.getByRole('button', { name: 'Refaire' }).click()
  await expect(page.getByText('Photo 1 retirée : reprenez-la.')).toBeVisible()
  await expect(page.getByText('Photo 1/5')).toBeVisible()

  await prendre(page, 4)
  await expect(page.getByText('Le colis sur la balance, poids lisible (facultatif)')).toBeVisible()
  await prendre(page, 1)
  await expect(page.getByText('Toutes les photos sont prises.')).toBeVisible()
  await page.getByRole('button', { name: 'Créer le certificat' }).click()

  await expect(page.getByRole('heading', { name: `Dossier VIN-${code}` })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^Conformité (complète|partielle|faible)$/ })).toBeVisible()
  await expect(page.getByText('5 photos signées · côté vendeur')).toBeVisible()
  await expect(page.getByText(/Jean Levi's 501 taille 32 \(1 × Jean \/ pantalon\)/)).toBeVisible()
  await expect(page.getByText('✓ Rangé dans Mes dossiers sur ce téléphone.')).toBeVisible()

  const telechargement = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Télécharger le certificat PDF' }).click()
  const pdf = await telechargement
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
  await page.getByRole('button', { name: 'Leboncoin' }).click()
  await expect(page.getByText('Le colis fermé, QR LibelCheck intact')).toBeVisible()
  await expect.poll(() => page.getByLabel('Aperçu de la caméra').evaluate(v => (v as HTMLVideoElement).videoWidth)).toBeGreaterThan(0)
  await page.getByRole('button', { name: 'Prendre la photo' }).click()
  await expect(page.getByText('QR du dossier lu ✓')).toBeVisible()
  await page.getByRole('button', { name: 'Garder' }).click()
  await prendre(page, 2)
  await page.getByRole('button', { name: 'Créer le certificat' }).click()

  await expect(page.getByRole('heading', { name: `Dossier LBC-${CODE_QR}` })).toBeVisible()
  await expect(page.getByRole('heading', { name: /^Conformité / })).toBeVisible()
  await expect(page.getByText('3 photos signées · côté acheteur')).toBeVisible()
  await expect(page.getByText(/^1\. Le colis fermé, QR LibelCheck intact · QR ✓$/)).toBeVisible()
})

test('QR imprimé ouvert par l\'appareil photo du téléphone (?c=) : le dossier s\'ouvre', async ({ page }) => {
  await page.goto(`./?c=${CODE_QR}`)
  await expect(page).toHaveURL(new RegExp(`#/d/${CODE_QR}$`))
  await expect(page.getByText('Ce colis est protégé par LibelCheck.')).toBeVisible()
})

test('bouton retour du navigateur : une étape à la fois, confirmation avant de quitter la prise', async ({ page }) => {
  await fausseCamera(page, { qr: true })
  await page.goto(`./#/d/${CODE_QR}`)
  const plateforme = page.getByText('sur quelle plateforme a eu lieu la vente ?')
  const quiEtesVous = page.getByText('Qui êtes-vous ?')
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
  await expect(page.getByText('Photo 2/5')).toBeVisible()

  // Refus : on reste sur la prise, photo gardée.
  page.once('dialog', d => { expect(d.message()).toBe('Quitter maintenant ? La photo déjà prise sera perdue.'); d.dismiss() })
  await page.goBack()
  await expect(page).toHaveURL(/&a=1$/)
  await expect(page.getByText('Photo 2/5')).toBeVisible()
  await expect(page.getByRole('img', { name: /^Dernière photo/ })).toBeVisible()

  // Acceptation, par la croix cette fois : retour au formulaire.
  page.once('dialog', d => d.accept())
  await page.getByRole('button', { name: 'Quitter la prise de photos' }).click()
  await expect(article).toBeVisible()
  await expect(page).not.toHaveURL(/a=1/)
})

test('Mes dossiers : ouvrir un dossier depuis l\'accueil, revenir à la liste', async ({ page }) => {
  await fausseCamera(page, { qr: true })
  await dossierAcheteur(page)
  await page.getByRole('link', { name: 'Terminé' }).click()

  await expect(page.getByRole('heading', { name: 'Derniers dossiers' })).toBeVisible()
  await page.getByRole('link', { name: new RegExp(`LBC-${CODE_QR} · Acheteur`) }).click()
  await expect(page).toHaveURL(/#\/dossiers\?id=/)
  await expect(page.getByRole('heading', { name: `Dossier LBC-${CODE_QR}` })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Refaire les photos' })).toHaveCount(0) // ouvert depuis la galerie

  // Ouvert depuis l'accueil : « ‹ Mes dossiers » revient en arrière dans l'historique, donc à l'accueil.
  await page.getByRole('button', { name: '‹ Mes dossiers' }).click()
  await expect(page.getByRole('heading', { name: "La preuve de ce qu'il y avait dans le colis" })).toBeVisible()

  // Depuis l'onglet Dossiers, le retour du navigateur ferme le dossier.
  await page.getByRole('link', { name: 'Dossiers' }).click()
  await expect(page.getByRole('heading', { name: 'Mes dossiers' })).toBeVisible()
  await page.getByRole('button', { name: new RegExp(`LBC-${CODE_QR} · Acheteur`) }).click()
  await expect(page.getByRole('heading', { name: `Dossier LBC-${CODE_QR}` })).toBeVisible()
  await page.goBack()
  await expect(page.getByRole('heading', { name: 'Mes dossiers' })).toBeVisible()
  await expect(page).toHaveURL(/#\/dossiers$/)
})
