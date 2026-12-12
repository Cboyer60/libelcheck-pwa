// Poids attendu d'un colis selon l'article déclaré : à comparer au poids enregistré par le transporteur.

export const GROUPES = ['Mode', 'Jeux & jouets', 'Informatique & high-tech', 'Autres'] as const

// shortcut: fourchettes estimées (article seul, en grammes), à affiner en pesant de vrais envois.
// Les id ne changent jamais : ils sont écrits dans les certificats (« electronique » = téléphone).
export const CATEGORIES: Record<string, { nom: string; groupe: (typeof GROUPES)[number]; g?: [number, number] }> = {
  tshirt: { nom: 'T-shirt / top', groupe: 'Mode', g: [100, 300] },
  chemise: { nom: 'Chemise / blouse', groupe: 'Mode', g: [150, 350] },
  pull: { nom: 'Pull / sweat', groupe: 'Mode', g: [300, 800] },
  jean: { nom: 'Jean / pantalon', groupe: 'Mode', g: [400, 900] },
  robe: { nom: 'Robe / jupe', groupe: 'Mode', g: [150, 700] },
  veste: { nom: 'Veste / manteau', groupe: 'Mode', g: [500, 2000] },
  chaussures: { nom: 'Chaussures / baskets (paire)', groupe: 'Mode', g: [400, 1500] },
  sac: { nom: 'Sac / maroquinerie', groupe: 'Mode', g: [300, 1500] },
  montre: { nom: 'Montre (connectée ou non)', groupe: 'Mode', g: [30, 250] },
  accessoire: { nom: 'Bijou / accessoire', groupe: 'Mode', g: [10, 300] },
  console: { nom: 'Console de salon (PS5, Xbox…)', groupe: 'Jeux & jouets', g: [2000, 5000] },
  consoleportable: { nom: 'Console portable (Switch, Steam Deck…)', groupe: 'Jeux & jouets', g: [300, 800] },
  jeu: { nom: 'Jeu vidéo / DVD', groupe: 'Jeux & jouets', g: [80, 250] },
  manette: { nom: 'Manette / accessoire de jeu', groupe: 'Jeux & jouets', g: [150, 600] },
  cartes: { nom: 'Cartes à collectionner', groupe: 'Jeux & jouets', g: [5, 500] },
  lego: { nom: 'LEGO / jeu de société', groupe: 'Jeux & jouets', g: [200, 3000] },
  jouet: { nom: 'Jouet', groupe: 'Jeux & jouets', g: [100, 2000] },
  ordinateur: { nom: 'Ordinateur portable', groupe: 'Informatique & high-tech', g: [1000, 3000] },
  tablette: { nom: 'Tablette / liseuse', groupe: 'Informatique & high-tech', g: [150, 800] },
  electronique: { nom: 'Téléphone', groupe: 'Informatique & high-tech', g: [130, 250] },
  audio: { nom: 'Écouteurs / casque audio', groupe: 'Informatique & high-tech', g: [50, 400] },
  composant: { nom: 'Composant / accessoire PC', groupe: 'Informatique & high-tech', g: [50, 2000] },
  photo: { nom: 'Appareil photo / objectif', groupe: 'Informatique & high-tech', g: [300, 1500] },
  livre: { nom: 'Livre / BD / manga', groupe: 'Autres', g: [150, 1000] },
  autre: { nom: 'Autre / lot mixte', groupe: 'Autres' },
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

// Le mot-clé trouvé le plus tôt dans l'intitulé gagne : l'objet principal vient d'abord (« PS5 + 2 manettes »,
// « Manette PS5 »). À position égale, l'ordre de cette liste départage (« Pokémon Écarlate » : jeu avant cartes).
// shortcut: liste écrite à la main, à enrichir avec de vrais intitulés d'annonces.
export const MOTS_CLES: [string, RegExp][] = [
  ['composant', /carte graphique|\b(rtx|gtx|gpu|ssd|ram)\b|processeur|disque dur|clavier|souris|moniteur|ecran pc/],
  ['jeu', /\bjeux? (video|ps\d|switch|xbox|wii|3?ds|pc)\b|mario|zelda|\bgta\b|fifa|\bfc ?2\d\b|call of duty|minecraft|pokemon (ecarlate|violet|epee|bouclier|legendes|perle|diamant)/],
  ['manette', /manette|joy-?con|dualsense|volant|casque (gaming|vr|ps\d|xbox)|psvr|meta quest|oculus/],
  ['cartes', /pokemon|yu-?gi-?oh|\bmagic\b|booster|\bdisplay\b|\bpsa\b|\betb\b|cartes? a collectionner/],
  ['consoleportable', /\bswitch\b|steam deck|game ?boy|\b3?ds\b|\bpsp\b|ps ?vita|rog ally/],
  ['console', /\bps[1-5]\b|playstation|xbox|\bwii\b|gamecube|nintendo 64|\bn64\b|super nintendo|megadrive|\bsega\b/],
  ['lego', /\blego\b|jeu de societe|puzzle|monopoly|catan|dixit/],
  ['ordinateur', /macbook|ordinateur|\bpc portable\b|laptop|thinkpad|chromebook|zenbook|vivobook|ideapad/],
  ['tablette', /ipad|tablette|kindle|kobo|liseuse|galaxy tab/],
  ['electronique', /iphone|smartphone|telephone|\bgalaxy\b|\bpixel\b|xiaomi|redmi|oneplus|huawei|motorola/],
  ['audio', /airpods|ecouteurs|casque|\bbeats\b|\bbose\b|enceinte|\bjbl\b|marshall/],
  ['photo', /appareil photo|objectif|reflex|hybride|\beos\b|nikon|fujifilm|gopro|polaroid|camescope/],
  ['montre', /montre|apple watch|rolex|seiko|casio|garmin|swatch|tissot|smartwatch/],
  ['veste', /veste|manteau|doudoune|blouson|parka|trench|perfecto|impermeable|moncler|north face/],
  ['pull', /\bpull|sweat|hoodie|cardigan|polaire|gilet/],
  ['robe', /\brobe|\bjupe|combinaison/],
  ['chemise', /chemise|blouse|chemisier/],
  ['tshirt', /t-?shirt|\btee\b|debardeur|\bpolo\b|\btop\b|maillot/],
  ['jean', /\bjeans?\b|pantalon|levi'?s|chino|jogging|legging|\bshort\b/],
  ['chaussures', /chaussure|basket|sneaker|\bnike\b|air max|air force|jordan|new balance|adidas|yeezy|converse|\bvans\b|botte|bottine|escarpin|mocassin|sandale|martens|timberland|salomon|asics/],
  ['accessoire', /\bbague|collier|bracelet|boucles? d.oreilles|bijou|ceinture|lunettes|echarpe|foulard|casquette|bonnet/],
  ['sac', /\bsac\b|sacoche|pochette|cabas|tote ?bag|portefeuille|valise|longchamp|vuitton|chanel|hermes|\bdior\b|gucci|prada|michael kors/],
  ['jouet', /playmobil|jouet|peluche|poupee|barbie|hot wheels|figurine|\bnerf\b/],
  ['livre', /\blivre|roman|manga|\bbd\b|bande dessinee|\btome\b/],
]

/** Catégorie probable d'après l'intitulé de l'annonce, ou null. Accents et majuscules ignorés. */
export function devinerCategorie(intitule: string): string | null {
  const t = intitule.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()
  let meilleur: string | null = null, pos = Infinity
  for (const [id, re] of MOTS_CLES) {
    const i = t.search(re)
    if (i >= 0 && i < pos) { meilleur = id; pos = i }
  }
  return meilleur
}
