import { expect, test, type Page } from '@playwright/test'
import { CODE_QR, cameraPrete, fausseCamera } from './outils'

// Aperçu après chaque prise (0.9.0) : gardé seul au bout de 5 s sans alerte, choix obligatoire avec alerte.
// Ces tests attendent vraiment ces 5 s : l'horloge de Playwright figerait aussi la fausse caméra (setInterval).

const apercu = (page: Page) => page.locator('.apercu')
const photoPrise = (page: Page) => page.getByRole('img', { name: "La photo qui vient d'être prise" })
const declencheur = (page: Page) => page.getByRole('button', { name: 'Prendre la photo' })

test('aperçu sans alerte : compte à rebours, photo gardée seule, vignette pour la revoir', async ({ page }) => {
  await fausseCamera(page)
  await page.goto(`./#/d/${CODE_QR}?p=vinted&r=vendeur`)
  await page.getByLabel("Intitulé de l'annonce").fill('Console Switch')
  await page.getByRole('button', { name: 'Continuer vers les photos' }).click()
  await cameraPrete(page)
  await declencheur(page).click()

  await expect(apercu(page)).not.toHaveClass(/alerte/)
  await expect(apercu(page).getByText("Photo 1/4 · L'article, bien éclairé")).toBeVisible()
  await expect(page.getByRole('button', { name: 'Refaire' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Garder \(automatique dans [1-5] s\)$/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Garder (automatique dans 3 s)' })).toBeVisible() // il décompte
  await expect(declencheur(page)).toBeDisabled()

  // Aucun clic : l'aperçu se ferme seul et la photo est gardée.
  await expect(photoPrise(page)).toBeHidden({ timeout: 8000 })
  await expect(page.getByText('Photo 2/4')).toBeVisible()
  await expect(declencheur(page)).toBeEnabled()

  // La vignette rouvre la dernière photo, sans compte à rebours.
  const vignette = page.getByRole('button', { name: "Revoir la dernière photo : L'article, bien éclairé" })
  await vignette.click()
  await expect(page.getByRole('img', { name: 'La dernière photo prise' })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Garder/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Fermer' }).click()
  await expect(page.getByRole('img', { name: 'La dernière photo prise' })).toBeHidden()
  await expect(page.getByText('Photo 2/4')).toBeVisible()

  // « Refaire » depuis la vignette retire la photo (l'ancien « Reprendre »).
  await vignette.click()
  await page.getByRole('button', { name: 'Refaire' }).click()
  await expect(page.getByText('Photo 1 retirée : reprenez-la.')).toBeVisible()
  await expect(page.getByText('Photo 1/4')).toBeVisible()
  await expect(vignette).toHaveCount(0)
})

test('aperçu avec alerte : pas de validation automatique, il faut choisir', async ({ page }) => {
  await fausseCamera(page) // pas de QR filmé : l'étape 1 de l'acheteur le demande
  await page.goto(`./#/d/${CODE_QR}?p=leboncoin&r=acheteur&a=1`)
  await expect(page.getByText('Le colis fermé, QR LibelCheck intact')).toBeVisible()
  await cameraPrete(page)
  await declencheur(page).click()

  await expect(apercu(page)).toHaveClass(/alerte/)
  await expect(apercu(page).getByText('QR non lu : rapprochez-vous, évitez les reflets du scotch, puis « Refaire ».')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Garder quand même' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Refaire' })).toBeVisible()
  await expect(page.getByRole('button', { name: /automatique/ })).toHaveCount(0)
  await page.getByRole('button', { name: 'Garder quand même' }).click()
  await expect(photoPrise(page)).toBeHidden()
  await expect(page.getByText('Photo 2/3')).toBeVisible()

  // Photo suivante tout de suite (< 3 s après la précédente) : alerte d'écart.
  await declencheur(page).click()
  await expect(apercu(page)).toHaveClass(/alerte/)
  await expect(apercu(page).getByText(/^Photo prise [0-2] s après la précédente \(minimum 3 s\)\.$/)).toBeVisible()

  // Plus de 5 s sans rien toucher : l'aperçu est toujours là, le déclencheur toujours bloqué.
  await page.waitForTimeout(6500)
  await expect(photoPrise(page)).toBeVisible()
  await expect(declencheur(page)).toBeDisabled()
  await page.getByRole('button', { name: 'Refaire' }).click()
  await expect(page.getByText('Photo 2 retirée : reprenez-la.')).toBeVisible()
  await expect(page.getByText('Photo 2/3')).toBeVisible()
})
