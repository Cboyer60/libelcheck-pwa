<script setup lang="ts">
import { computed, ref } from 'vue'
import { dejaInstallee, invitation, surOrdinateur } from '../lib/installation'

const CLE = 'libelcheck-installer-ferme'
// « Plus tard » : l'invitation revient au bout de 7 jours.
const ferme = ref(Date.now() - Number(localStorage.getItem(CLE) ?? 0) < 7 * 864e5)
// iPhone et iPad n'ont pas d'invitation automatique : on explique le geste dans Safari.
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
const visible = computed(() => !ferme.value && !surOrdinateur() && !dejaInstallee() && (invitation.value || ios))

function fermer() { localStorage.setItem(CLE, String(Date.now())); ferme.value = true }
async function installer() {
  const i = invitation.value
  if (!i) return
  await i.prompt()
  if ((await i.userChoice).outcome === 'accepted') invitation.value = null
}
</script>

<template>
  <aside v-if="visible" class="installer" aria-label="Installer LibelCheck">
    <p><b>Installez LibelCheck sur l'écran d'accueil.</b> Vos dossiers restent dans l'application, et elle s'ouvre même sans réseau.</p>
    <p v-if="!invitation" class="note">Dans Safari, touchez le bouton Partager, puis « Sur l'écran d'accueil ».</p>
    <div class="row">
      <button v-if="invitation" type="button" @click="installer">Installer</button>
      <button type="button" class="lien" @click="fermer">Plus tard</button>
    </div>
  </aside>
</template>

<style scoped>
.installer{background:#ECFEFF;border:2px solid var(--cyan);border-radius:18px;padding:12px 16px;margin:16px 0}
.installer p{margin:.3em 0}
.installer .row{margin:8px 0 0}
</style>
