import { ref } from 'vue'

/** Caméra en plein écran (scan, prise) : la barre d'en-tête et les onglets s'effacent. */
export const pleinEcran = ref(false)
/** Parcours Dossier en cours (assistant par étapes) : les onglets s'effacent, l'assistant a sa propre barre. */
export const assistant = ref(false)
