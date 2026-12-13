<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import Icone, { type NomIcone } from './components/Icone.vue'
import { assistant, pleinEcran } from './lib/ecran'

const route = useRoute()
const accueil = computed(() => route.path === '/')
const ONGLETS: { to: string; nom: string; icone: NomIcone }[] = [
  { to: '/', nom: 'Accueil', icone: 'accueil' },
  { to: '/dossiers', nom: 'Dossiers', icone: 'dossiers' },
  { to: '/verifier', nom: 'Vérifier', icone: 'verifier' },
  { to: '/planche', nom: 'QR', icone: 'qr' },
]
const actif = (to: string) => (to === '/' ? accueil.value : route.path.startsWith(to))
</script>

<template>
  <main class="ecran" :class="{ accueil, plein: pleinEcran }">
    <RouterView />
  </main>
  <nav v-if="!pleinEcran && !assistant" class="onglets noprint" aria-label="Navigation principale">
    <RouterLink v-for="o in ONGLETS" :key="o.to" :to="o.to" :class="{ actif: actif(o.to) }" :aria-current="actif(o.to) ? 'page' : undefined">
      <Icone :nom="o.icone" />
      <span>{{ o.nom }}</span>
    </RouterLink>
  </nav>
</template>
