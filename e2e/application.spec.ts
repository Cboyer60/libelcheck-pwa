import { expect, test } from '@playwright/test'

const banniere = (page: import('@playwright/test').Page) => page.getByText('Nouvelle version disponible')

test.describe('mise à jour', () => {
  test('bannière quand version.json annonce un autre commit', async ({ page }) => {
    await page.route('**/version.json', r => r.fulfill({ json: { version: '9.9.9', commit: 'zzz9999' } }))
    await page.goto('./')
    await expect(banniere(page)).toBeVisible()
    await expect(page.getByText(/: 9\.9\.9 \(zzz9999\)\. Vous avez la /)).toBeVisible()
    await expect(page.getByRole('button', { name: "Mettre à jour l'application" })).toBeVisible()
  })

  test('pas de bannière quand la version publiée est celle qui tourne', async ({ page }) => {
    const reponse = page.waitForResponse('**/version.json') // le vrai fichier du build servi
    await page.goto('./')
    expect((await reponse).ok()).toBe(true)
    await page.evaluate(() => new Promise(requestAnimationFrame)) // laisse Vue afficher la réponse
    await expect(banniere(page)).toHaveCount(0)
  })
})

test.describe('PWA', () => {
  test.use({ serviceWorkers: 'allow' })

  test('manifeste, service worker, et accueil rechargé hors ligne', async ({ page, context, request }) => {
    await page.goto('./')
    const href = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(href).toBeTruthy()
    const manifeste = await (await request.get(href!)).json()
    expect(manifeste).toMatchObject({ name: 'LibelCheck', display: 'standalone', orientation: 'portrait', lang: 'fr' })
    for (const taille of ['192x192', '512x512']) {
      const icone = manifeste.icons.find((i: { sizes: string }) => i.sizes === taille)
      expect(icone, `icône ${taille}`).toBeTruthy()
      expect((await request.get(icone.src)).ok(), `icône ${taille} servie`).toBe(true)
    }

    // Service worker actif et maître de la page : l'appli est en cache.
    await page.waitForFunction(() => navigator.serviceWorker.controller !== null)

    await context.setOffline(true)
    await page.reload()
    await expect(page.getByRole('heading', { name: "La preuve de ce qu'il y avait dans le colis" })).toBeVisible()
    await page.getByRole('link', { name: 'Vérifier' }).click() // écran chargé à la demande, lui aussi en cache
    await expect(page.getByRole('heading', { name: 'Vérifier un dossier' })).toBeVisible()
  })
})
