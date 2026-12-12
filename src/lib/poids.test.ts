import { expect, test } from 'vitest'
import { formatPoids, poidsAttendu } from './poids'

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
