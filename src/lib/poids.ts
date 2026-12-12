// Poids attendu d'un colis selon l'article déclaré : à comparer au poids enregistré par le transporteur.

// shortcut: fourchettes estimées (article seul, en grammes), à affiner en pesant de vrais envois.
export const CATEGORIES: Record<string, { nom: string; g?: [number, number] }> = {
  tshirt: { nom: 'T-shirt / top', g: [100, 300] },
  chemise: { nom: 'Chemise / blouse', g: [150, 350] },
  pull: { nom: 'Pull / sweat', g: [300, 800] },
  jean: { nom: 'Jean / pantalon', g: [400, 900] },
  robe: { nom: 'Robe / jupe', g: [150, 700] },
  veste: { nom: 'Veste / manteau', g: [500, 2000] },
  chaussures: { nom: 'Chaussures (paire)', g: [400, 1500] },
  sac: { nom: 'Sac', g: [300, 1500] },
  accessoire: { nom: 'Accessoire / bijou', g: [10, 300] },
  livre: { nom: 'Livre', g: [150, 1000] },
  jeu: { nom: 'Jeu vidéo / DVD', g: [80, 250] },
  electronique: { nom: 'Téléphone / petit électronique', g: [100, 1000] },
  jouet: { nom: 'Jouet', g: [100, 2000] },
  autre: { nom: 'Autre / lot mixte' },
}

/** Du sachet au petit carton avec calage. */
export const EMBALLAGE: [number, number] = [30, 400]

/** Fourchette du colis, emballage compris ; null si la catégorie n'en a pas. */
export function poidsAttendu(categorie: string, nombre: number): [number, number] | null {
  const g = Object.hasOwn(CATEGORIES, categorie) ? CATEGORIES[categorie].g : undefined
  return g ? [g[0] * nombre + EMBALLAGE[0], g[1] * nombre + EMBALLAGE[1]] : null
}

export const formatPoids = (g: number) =>
  g < 1000 ? `${g} g` : `${(g / 1000).toLocaleString('fr-FR', { maximumFractionDigits: 1 })} kg`

export const nomCategorie = (id: string) => Object.hasOwn(CATEGORIES, id) ? CATEGORIES[id].nom : id
