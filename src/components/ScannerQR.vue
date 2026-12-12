<script setup lang="ts">
// Lecture du QR du colis sans quitter LibelCheck : l'appareil photo du téléphone ouvrirait le navigateur,
// et sur iPhone l'application installée et Safari ne partagent pas les dossiers.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { lireQR } from '../lib/navigateur'

const emit = defineEmits<{ code: [code: string]; fermer: [] }>()
const video = ref<HTMLVideoElement>()
const erreur = ref('')
let stream: MediaStream | null = null, minuteur = 0, fini = false

onMounted(async () => {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
    video.value!.srcObject = stream
  } catch {
    erreur.value = "Caméra inaccessible : autorisez-la dans les réglages du navigateur, ou tapez le code écrit sous le QR."
    return
  }
  const c = document.createElement('canvas')
  const lire = async () => {
    const v = video.value
    if (fini || !v) return
    if (v.videoWidth) {
      c.width = v.videoWidth; c.height = v.videoHeight
      c.getContext('2d')!.drawImage(v, 0, 0)
      const [code] = await lireQR(c)
      if (code && !fini) { fini = true; navigator.vibrate?.(30); emit('code', code); return }
    }
    minuteur = window.setTimeout(lire, 300)
  }
  lire()
})
onBeforeUnmount(() => { fini = true; clearTimeout(minuteur); stream?.getTracks().forEach(t => t.stop()) })
</script>

<template>
  <div class="scanner">
    <p v-if="erreur" class="warn" role="alert">{{ erreur }}</p>
    <template v-else>
      <video ref="video" playsinline muted autoplay aria-label="Caméra : visez le QR LibelCheck du colis"></video>
      <p class="note" aria-live="polite">Visez le QR LibelCheck collé sur le colis : il est lu tout seul.</p>
    </template>
    <button type="button" class="alt" @click="emit('fermer')">Annuler</button>
  </div>
</template>

<style scoped>
.scanner{display:grid;gap:10px;margin:12px 0}
.scanner video{width:100%;max-height:50vh;object-fit:cover;border-radius:14px;background:#000}
</style>
