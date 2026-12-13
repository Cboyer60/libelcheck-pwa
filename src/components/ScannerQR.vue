<script setup lang="ts">
// Lecture du QR du colis sans quitter LibelCheck : l'appareil photo du téléphone ouvrirait le navigateur,
// et sur iPhone l'application installée et Safari ne partagent pas les dossiers.
import { onBeforeUnmount, onMounted, ref } from 'vue'
import Icone from './Icone.vue'
import { pleinEcran } from '../lib/ecran'
import { lireQR } from '../lib/navigateur'

defineProps<{ titre: string }>()
const emit = defineEmits<{ code: [code: string]; fermer: [] }>()
const video = ref<HTMLVideoElement>()
const erreur = ref('')
let stream: MediaStream | null = null, minuteur = 0, fini = false

onMounted(async () => {
  pleinEcran.value = true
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
onBeforeUnmount(() => { pleinEcran.value = false; fini = true; clearTimeout(minuteur); stream?.getTracks().forEach(t => t.stop()) })
</script>

<template>
  <div class="scanner" role="dialog" aria-modal="true" :aria-label="titre">
    <div class="haut">
      <button type="button" class="nu" aria-label="Fermer le scanner" @click="emit('fermer')"><Icone nom="retour" :taille="28" /></button>
      <span>{{ titre }}</span>
    </div>
    <div class="vue">
      <video v-if="!erreur" ref="video" playsinline muted autoplay aria-label="Caméra : visez le QR LibelCheck du colis"></video>
      <div v-if="!erreur" class="viseur" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
      <p class="consigne" :class="{ erreur }" aria-live="polite">{{ erreur || 'Visez le QR collé sur le colis : il est lu tout seul.' }}</p>
    </div>
    <div class="bas">
      <button type="button" class="secours" @click="emit('fermer')"><Icone nom="clavier" /> Taper le code écrit</button>
    </div>
  </div>
</template>

<style scoped>
.scanner{position:fixed;inset:0;z-index:20;background:#000;color:#fff;display:flex;flex-direction:column}
.haut{display:flex;align-items:center;gap:4px;padding:calc(6px + env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 6px max(12px,env(safe-area-inset-left));font-weight:700;font-size:17px}
.nu{background:none;border:0;color:#fff;min-width:48px;padding:0}
.vue{flex:1;position:relative;overflow:hidden}
.vue video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.viseur{position:absolute;left:50%;top:45%;width:min(64vw,260px);aspect-ratio:1;transform:translate(-50%,-50%);border-radius:22px;box-shadow:0 0 0 100vmax rgba(0,0,0,.45)}
.viseur i{position:absolute;width:42px;height:42px;border:0 solid var(--cyan)}
.viseur i:nth-child(1){left:0;top:0;border-width:5px 0 0 5px;border-radius:22px 0 0 0}
.viseur i:nth-child(2){right:0;top:0;border-width:5px 5px 0 0;border-radius:0 22px 0 0}
.viseur i:nth-child(3){left:0;bottom:0;border-width:0 0 5px 5px;border-radius:0 0 0 22px}
.viseur i:nth-child(4){right:0;bottom:0;border-width:0 5px 5px 0;border-radius:0 0 22px 0}
.consigne{position:absolute;left:16px;right:16px;bottom:20px;margin:0;text-align:center;font-size:16px;font-weight:600;background:rgba(0,0,0,.6);border-radius:12px;padding:8px 12px}
.consigne.erreur{top:30%;bottom:auto;color:#FDE68A}
.bas{padding:14px 16px calc(18px + env(safe-area-inset-bottom))}
.secours{width:100%;background:#1E293B;color:#fff}
</style>
