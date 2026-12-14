import { expect, test } from '@playwright/test'
import { CODE_QR, cameraPrete, fausseCamera, indice, prendre } from './outils'

// Indice de confiance (0.11.0) : un QR d'un autre dossier met le lien à 0 et plafonne l'indice à 49.
test('indice : QR d\'un autre dossier, lien à 0 et indice plafonné à 49', async ({ page }) => {
  await fausseCamera(page, { qr: true }) // la caméra filme le QR de K7MX4P
  await page.goto('./#/d/H8WN3Q?p=leboncoin&r=acheteur')
  await cameraPrete(page)
  await page.getByRole('button', { name: 'Prendre la photo' }).click()
  await expect(page.locator('.apercu').getByText(`Attention : ce QR est celui d'un autre dossier (${CODE_QR}).`)).toBeVisible()
  await page.getByRole('button', { name: 'Garder quand même' }).click()
  await prendre(page, 2)
  await page.getByRole('button', { name: 'Créer le certificat' }).click()

  const { score, criteres, somme } = await indice(page)
  expect(criteres['Photos demandées']).toBe('30/30')
  expect(criteres['Lien avec le colis (QR)']).toBe('0/25')
  expect(score).toBe(Math.min(somme, 49))
  expect(score).toBeLessThanOrEqual(49)
  await expect(page.getByRole('heading', { name: 'Confiance faible' })).toBeVisible()
  await expect(page.getByRole('listitem').filter({ hasText: `QR d'un autre dossier sur la photo 1 (${CODE_QR})` })).toBeVisible()
})
