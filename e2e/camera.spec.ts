import { expect, test, type Page } from '@playwright/test'
import { CODE_QR, fausseCamera } from './outils'

// Carte « L'appareil photo » (0.9.1) : affichée avant la première ouverture de la caméra,
// tant que l'autorisation n'est pas accordée et que la carte n'a pas été validée.
const carte = (page: Page) => page.getByRole('dialog', { name: "L'appareil photo", exact: true })
const scanner = (page: Page) => page.getByRole('button', { name: 'Taper le code écrit' })
const titre = (page: Page, texte: string) => expect(page.getByRole('heading', { level: 1, name: texte })).toBeVisible()

test('carte caméra : affichée la première fois, « Continuer » ouvre la caméra, puis plus jamais', async ({ page }) => {
  await fausseCamera(page, { expliquee: false })
  await page.goto('./')
  await page.getByRole('link', { name: /Je reçois un colis/ }).click()
  await expect(carte(page)).toBeVisible()
  await expect(carte(page)).toContainText('touchez « Autoriser »')
  await expect(scanner(page)).toBeHidden()

  await carte(page).getByRole('button', { name: 'Continuer' }).click()
  await expect(scanner(page)).toBeVisible()
  await expect(carte(page)).toBeHidden()
  expect(await page.evaluate(() => localStorage.getItem('libelcheck-camera-expliquee'))).toBe('1')

  // Rouvert dans la même visite : directement le scanner.
  await scanner(page).click()
  await page.getByRole('button', { name: 'Scanner le QR du colis' }).click()
  await expect(scanner(page)).toBeVisible()
  await expect(carte(page)).toBeHidden()

  // Visite suivante, puis étape photos : toujours pas de carte.
  await page.reload()
  await expect(scanner(page)).toBeVisible()
  await expect(carte(page)).toBeHidden()
  await page.goto(`./#/d/${CODE_QR}?p=leboncoin&r=acheteur`)
  await page.reload()
  await expect(page.getByRole('button', { name: 'Prendre la photo' })).toBeVisible()
  await expect(carte(page)).toBeHidden()
})

test('carte caméra : « Retour » ferme la carte sans la marquer comme vue', async ({ page }) => {
  await fausseCamera(page, { expliquee: false })
  await page.goto('./')
  await page.getByRole('link', { name: /Je reçois un colis/ }).click()
  await carte(page).getByRole('button', { name: 'Retour' }).click()
  await expect(carte(page)).toBeHidden()
  await expect(scanner(page)).toBeHidden()
  await titre(page, 'Je reçois un colis')

  // Étape photos : « Retour » revient à l'étape précédente, la carte revient à la tentative suivante.
  await page.getByLabel('Code du colis').fill(CODE_QR)
  await page.getByRole('button', { name: 'Ouvrir' }).click()
  await page.getByRole('button', { name: 'Leboncoin' }).click()
  await expect(carte(page)).toBeVisible()
  await carte(page).getByRole('button', { name: 'Retour' }).click()
  await titre(page, 'Où a eu lieu la vente ?')
  await page.getByRole('button', { name: 'Leboncoin' }).click()
  await expect(carte(page)).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('libelcheck-camera-expliquee'))).toBeNull()
})

test('carte caméra : autorisation refusée, consignes et « Réessayer »', async ({ page }) => {
  await fausseCamera(page)
  await page.addInitScript(() => {
    const query = Permissions.prototype.query
    Permissions.prototype.query = function (d) {
      return d.name === ('camera' as PermissionName) ? Promise.resolve({ state: 'denied' } as PermissionStatus) : query.call(this, d)
    }
  })
  await page.goto('./')
  await page.getByRole('link', { name: /Je reçois un colis/ }).click()
  const bloquee = page.getByRole('dialog', { name: "L'appareil photo est bloqué" })
  await expect(bloquee).toBeVisible()
  await expect(bloquee.getByRole('listitem').first()).toContainText(/Réglages|l'icône à gauche de l'adresse/)
  await expect(bloquee.getByRole('button', { name: 'Retour' })).toBeVisible()
  await bloquee.getByRole('button', { name: 'Réessayer' }).click()
  await expect(scanner(page)).toBeVisible()
})
