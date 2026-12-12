import { expect, test } from 'vitest'
import { CATEGORIES, devinerCategorie, formatPoids, MOTS_CLES, poidsAttendu } from './poids'

test('poidsAttendu : article(s) plus emballage, null sans fourchette', () => {
  expect(poidsAttendu('jean', 1)).toEqual([430, 1300])
  expect(poidsAttendu('tshirt', 3)).toEqual([330, 1300])
  expect(poidsAttendu('autre', 1)).toBeNull()
  expect(poidsAttendu('toString', 1)).toBeNull() // catégorie inconnue ou modifiée
})

test('formatPoids : grammes sous 1 kg, kilos au-delà', () => {
  expect(formatPoids(430)).toBe('430 g')
  expect(formatPoids(1300)).toBe('1,3 kg')
  expect(formatPoids(2000)).toBe('2 kg')
})

test('devinerCategorie : intitulés courants de Vinted et Leboncoin', () => {
  const cas: [string, string | null][] = [
    ['PS5 Slim 1 To + 2 manettes', 'console'],
    ['Manette PS5 DualSense blanche', 'manette'],
    ['Casque gaming PS5', 'manette'],
    ['Nintendo Switch OLED', 'consoleportable'],
    ['Jeu Switch Mario Kart 8', 'jeu'],
    ['Pokémon Écarlate', 'jeu'],
    ['Carte Pokémon Dracaufeu PSA 9', 'cartes'],
    ['Carte graphique RTX 3070', 'composant'],
    ['LEGO Star Wars 75192', 'lego'],
    ['MacBook Air M1 13"', 'ordinateur'],
    ['iPad Air 5e génération', 'tablette'],
    ['Samsung Galaxy Tab S8', 'tablette'],
    ['iPhone 13 128 Go', 'electronique'],
    ['AirPods Pro 2', 'audio'],
    ['Appareil photo Canon EOS 2000D', 'photo'],
    ['Apple Watch Series 8', 'montre'],
    ['Veste en jean Levi\'s', 'veste'],
    ['Jean Levi\'s 501 taille 32', 'jean'],
    ['Sweat Nike gris', 'pull'],
    ['Nike Air Max 90 taille 42', 'chaussures'],
    ['Sac Longchamp Le Pliage', 'sac'],
    ['Robe longue fleurie', 'robe'],
    ['T-shirt Lacoste', 'tshirt'],
    ['Lot de vêtements', null],
  ]
  for (const [intitule, attendu] of cas) expect(devinerCategorie(intitule), intitule).toBe(attendu)
})

test('toutes les catégories devinées existent dans la table', () => {
  for (const id of MOTS_CLES.map(([id]) => id)) expect(Object.hasOwn(CATEGORIES, id), id).toBe(true)
})
