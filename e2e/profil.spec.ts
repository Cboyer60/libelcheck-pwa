import { expect, test } from '@playwright/test'
import { CODE_QR, dossierAcheteur, fausseCamera, prendre, sansGalerie } from './outils'

// 0.10.0 : profil ouvert depuis le rond en haut de l'accueil, option balance, suppression par code tapé.

test('profil : rond de l\'accueil, prénom en initiales, retour', async ({ page }) => {
  await page.goto('./')
  const rond = page.getByRole('link', { name: 'Profil', exact: true })
  await expect(rond).toHaveText('') // silhouette sans prénom
  await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link')).toHaveCount(4)

  await rond.click()
  await expect(page).toHaveURL(/#\/profil$/)
  await expect(page.getByRole('heading', { level: 1, name: 'Profil' })).toBeVisible()
  await page.getByLabel('Prénom ou pseudo').fill('Jean-Paul Martin')
  await page.getByRole('button', { name: 'Retour', exact: true }).click()
  await expect(rond).toHaveText('JM')

  // Gardé sur le téléphone ; ouvert sans historique, « Retour » mène à l'accueil.
  await page.goto('./#/profil')
  await page.reload()
  await expect(page.getByLabel('Prénom ou pseudo')).toHaveValue('Jean-Paul Martin')
  await page.getByRole('button', { name: 'Retour', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Profil', exact: true })).toHaveText('JM')
})

test('balance : désactivée par défaut ; activée, 5e photo vendeur avec « Passer »', async ({ page }) => {
  await fausseCamera(page)
  await page.goto('./#/profil')
  const balance = page.getByRole('switch', { name: /J'ai une balance/ })
  await expect(balance).not.toBeChecked()
  await balance.check()
  expect(await page.evaluate(() => localStorage.getItem('libelcheck-balance'))).toBe('1')

  await page.goto(`./#/d/${CODE_QR}?p=vinted&r=vendeur`)
  await page.getByLabel("Intitulé de l'annonce").fill('Console Switch')
  await page.getByRole('button', { name: 'Continuer vers les photos' }).click()
  await expect(page.getByText('Photo 1/5')).toBeVisible()
  await expect(page.getByRole('button', { name: /^Passer/ })).toHaveCount(0) // seule la photo balance se passe
  await prendre(page, 4)
  await expect(page.getByText('Photo 5/5')).toBeVisible()
  await expect(page.locator('#step')).toHaveText('Le colis sur la balance, poids lisible')
  await expect(page.getByRole('button', { name: 'Terminer' })).toHaveCount(0)
  await page.getByRole('button', { name: 'Passer cette photo : Le colis sur la balance, poids lisible' }).click()
  await expect(page.getByText('Toutes les photos sont prises.')).toBeVisible()
  await page.getByRole('button', { name: 'Créer le certificat' }).click()
  await expect(page.getByText('4 photos signées · côté vendeur')).toBeVisible()
})

test('suppression : le code du dossier doit être tapé', async ({ page }) => {
  test.skip(sansGalerie(page), 'galerie indisponible dans le WebKit de Playwright (Blob refusés par IndexedDB)')
  await fausseCamera(page, { qr: true })
  await dossierAcheteur(page)
  await page.goto('./#/dossiers')
  const ligne = page.getByRole('button', { name: new RegExp(`LBC-${CODE_QR} · Acheteur`) })
  await ligne.click()

  const panneau = page.getByRole('dialog', { name: 'Supprimer ce dossier ?' })
  const definitif = panneau.getByRole('button', { name: 'Supprimer définitivement' })
  await page.getByRole('button', { name: 'Supprimer du téléphone' }).click()
  await expect(panneau).toBeVisible()
  await expect(definitif).toBeDisabled()
  await panneau.locator('#code-suppr').fill('K7MX4Q')
  await expect(definitif).toBeDisabled()
  await panneau.getByRole('button', { name: 'Annuler' }).click()
  await expect(panneau).toBeHidden()

  // Rouvert : saisie vidée ; minuscules et préfixe de plateforme acceptés.
  await page.getByRole('button', { name: 'Supprimer du téléphone' }).click()
  await expect(panneau.locator('#code-suppr')).toHaveValue('')
  await panneau.locator('#code-suppr').fill(`lbc-${CODE_QR.toLowerCase()}`)
  await expect(definitif).toBeEnabled()
  await definitif.click()
  await expect(page.getByRole('heading', { name: 'Mes dossiers' })).toBeVisible()
  await expect(ligne).toHaveCount(0)
  await expect(page.getByText('Aucun dossier pour l\'instant')).toBeVisible()
})
