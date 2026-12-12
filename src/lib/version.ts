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
