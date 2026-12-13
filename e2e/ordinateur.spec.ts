import { expect, test } from '@playwright/test'

// Projet « ordinateur » : ni écran tactile ni pointeur grossier.

test('prise de photos bloquée : « Continuez sur votre téléphone » avec un QR', async ({ page }) => {
  await page.goto('./#/d?r=vendeur')
  await expect(page.getByRole('heading', { name: 'Continuez sur votre téléphone' })).toBeVisible()
  await expect(page.getByRole('img', { name: 'QR pour ouvrir cet écran sur le téléphone' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Créer un code' })).toHaveCount(0)

  await page.goto('./#/d/K7MX4P?p=vinted&r=acheteur')
  await expect(page.getByRole('heading', { name: 'Continuez sur votre téléphone' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Prendre la photo' })).toHaveCount(0)
})

test("pas d'installation proposée : le manifeste est retiré, Vérifier reste accessible", async ({ page }) => {
  await page.goto('./')
  await expect(page.getByRole('heading', { name: "La preuve de ce qu'il y avait dans le colis" })).toBeVisible()
  await expect(page.locator('link[rel="manifest"]')).toHaveCount(0)
  await page.getByRole('link', { name: 'Vérifier' }).click()
  await expect(page.getByRole('heading', { name: 'Vérifier un dossier' })).toBeVisible()
})
