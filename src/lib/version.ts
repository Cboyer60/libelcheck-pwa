// Après une publication, GitHub Pages ne sert plus les morceaux de code de la version précédente.
// Une page restée ouverte qui en demande un (PDF, autre écran) doit être rechargée.

export const versionPerimee = (e: unknown) =>
  /dynamically imported module|importing a module script failed/i.test(String((e as Error | undefined)?.message ?? ''))

/**
 * Recharge la page sur l'écran voulu. Automatique : une fois par minute au plus, pour ne pas boucler
 * si le fichier manque vraiment ; demandé par un clic (force) : toujours.
 */
export function rechargerSur(hash: string, force = false): boolean {
  const dernier = Number(sessionStorage.getItem('libelcheck-rechargement') ?? 0)
  if (!force && Date.now() - dernier < 60_000) return false
  sessionStorage.setItem('libelcheck-rechargement', String(Date.now()))
  history.replaceState(null, '', '#' + hash)
  location.reload()
  return true
}

export const VERSION = __VERSION__ + (__COMMIT__ ? ` (${__COMMIT__})` : '')

/** La version publiée, si elle diffère de celle qui tourne ; null si à jour, hors ligne ou en développement. */
export async function versionPubliee(): Promise<string | null> {
  try {
    const r = await fetch('./version.json', { cache: 'no-store' })
    if (!r.ok) return null
    const v = (await r.json()) as { version: string; commit: string }
    return v.commit && v.commit !== __COMMIT__ ? `${v.version} (${v.commit})` : null
  } catch { return null }
}

/**
 * « Mettre à jour l'application » : retire le service worker et le cache de LibelCheck, puis recharge
 * depuis le réseau. Les dossiers (IndexedDB) et les réglages (localStorage) ne sont pas touchés.
 * Limité à la portée de l'appli : les autres sites du même domaine github.io gardent les leurs.
 */
export async function mettreAJour() {
  const portee = new URL('./', location.href.split('#')[0]).href
  for (const r of (await navigator.serviceWorker?.getRegistrations()) ?? []) if (r.scope === portee) await r.unregister()
  if ('caches' in window) for (const k of await caches.keys()) if (k.includes(portee)) await caches.delete(k)
  location.reload()
}
