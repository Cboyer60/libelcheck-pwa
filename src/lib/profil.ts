import { computed, ref, watch } from 'vue'

// Réglages du profil, gardés sur ce téléphone (pas de compte dans le prototype). Le prénom ne va dans aucun certificat.
const BALANCE = 'libelcheck-balance', PRENOM = 'libelcheck-prenom'
export const aUneBalance = ref(localStorage.getItem(BALANCE) === '1')
watch(aUneBalance, v => localStorage.setItem(BALANCE, v ? '1' : '0'))
export const prenom = ref(localStorage.getItem(PRENOM) ?? '')
watch(prenom, v => localStorage.setItem(PRENOM, v.trim()))
/** « Jean-Paul Martin » → « JM » ; vide sans prénom. */
export const initiales = computed(() => prenom.value.trim().split(/\s+/).filter(Boolean).slice(0, 2).map(m => m[0].toUpperCase()).join(''))
