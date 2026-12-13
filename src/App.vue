<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icone, { type NomIcone } from './components/Icone.vue'
import { pleinEcran } from './lib/ecran'

const route = useRoute(), router = useRouter()
const accueil = computed(() => route.path === '/')
// Les écrans d'onglet n'ont pas de retour, comme dans une appli native : seul le parcours Dossier en a un.
const avecRetour = computed(() => route.path.startsWith('/d'))
const ONGLETS: { to: string; nom: string; icone: NomIcone }[] = [
  { to: '/', nom: 'Accueil', icone: 'accueil' },
  { to: '/dossiers', nom: 'Dossiers', icone: 'dossiers' },
  { to: '/verifier', nom: 'Vérifier', icone: 'verifier' },
  { to: '/planche', nom: 'QR', icone: 'qr' },
]
const actif = (to: string) => (to === '/' ? accueil.value : route.path.startsWith(to))
// Retour dans l'historique de l'app s'il existe, sinon (lien ouvert directement) vers l'accueil.
const retour = () => (history.state?.back ? router.back() : router.push('/'))
</script>

<template>
  <header v-if="avecRetour && !pleinEcran" class="barre-haut noprint">
    <button type="button" class="retour" aria-label="Retour" @click="retour"><Icone nom="retour" :taille="28" /></button>
  </header>
  <main class="ecran" :class="{ accueil, plein: pleinEcran }">
    <RouterView />
  </main>
  <nav v-if="!pleinEcran" class="onglets noprint" aria-label="Navigation principale">
    <RouterLink v-for="o in ONGLETS" :key="o.to" :to="o.to" :class="{ actif: actif(o.to) }" :aria-current="actif(o.to) ? 'page' : undefined">
      <Icone :nom="o.icone" />
      <span>{{ o.nom }}</span>
    </RouterLink>
  </nav>
</template>
