<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { BORNES, etapesPour } from '../lib/etapes'
import { conformite, enteteHash, linkHash, nomDossier, randomHex, sha256Hex, signLink, type Article, type Certificat, type Maillon, type PhotoCertifiee, type Plateforme, type Role } from '../lib/preuve'
import { cleInstallation, lireQR, stockagePersistant, type CleInstallation, type ResultatCapture } from '../lib/navigateur'

const props = defineProps<{ code: string; plateforme: Plateforme; role: Role; article?: Article; manuscrit?: boolean }>()
const emit = defineEmits<{ fin: [ResultatCapture] }>()

type Prise = PhotoCertifiee & { blob: Blob; url: string }
const etapes = etapesPour(props.role, props.manuscrit ?? false)
const video = ref<HTMLVideoElement>()
const facing = ref<'environment' | 'user'>('environment')
const erreurCam = ref('')
const cle = shallowRef<CleInstallation>()
const photos = shallowRef<Prise[]>([])
const idx = ref(0), reprises = ref(0), occupe = ref(false), clic = ref(false), maintenant = ref(0)
const message = ref({ texte: '', classe: 'note' })
let stream: MediaStream | undefined, tick = 0, persistant = false, verrou: WakeLockSentinel | undefined

// H0 couvre l'en-tête (enteteHash) ; sans serveur, l'aléa est tiré ici. En production, le serveur l'envoie signé avec son heure au scan du QR.
const alea = randomHex(), t0 = performance.now(), debut = new Date().toISOString()
let h0 = ''
const ms = () => Math.round(performance.now() - t0)

const etape = computed(() => etapes[idx.value])
const depuis = computed(() => {
  const last = photos.value.at(-1)
  return last ? Math.max(0, Math.round((maintenant.value - last.chrono_ms) / 1000)) : null
})
const consigne = computed(() => etape.value
  ? `${idx.value + 1}/${etapes.length} · ${etape.value.texte}${etape.value.facultatif ? ' (facultatif)' : ''}`
  : 'Toutes les photos sont prises.')

async function camera() {
  stream?.getTracks().forEach(t => t.stop())
  erreurCam.value = ''
  if (!window.isSecureContext) return void (erreurCam.value = 'Caméra indisponible : la page doit être ouverte en HTTPS.')
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing.value, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
  } catch (e) {
    erreurCam.value = `Caméra inaccessible (${(e as Error).name}). Autorisez la caméra pour ce site dans les réglages du navigateur, puis rechargez la page.`
    return
  }
  video.value!.srcObject = stream
}
function basculer() { facing.value = facing.value === 'user' ? 'environment' : 'user'; camera() }

// Écran allumé pendant la prise ; le navigateur rend le verrou quand l'appli passe en arrière-plan.
const garderEveil = () => navigator.wakeLock?.request('screen').then(v => (verrou = v), () => {})
// Retour dans l'appli (bordereau cherché ailleurs, mise en veille) : le flux vidéo est souvent mort, on le relance.
function auRetour() { if (document.visibilityState === 'visible') { camera(); garderEveil() } }
// Quitter la prise perd les photos : on demande d'abord (onglet fermé, lien Accueil, bouton retour).
const avertir = (e: BeforeUnloadEvent) => { if (photos.value.length) e.preventDefault() }
const photosPrises = (n: number) => n > 1 ? `Les ${n} photos déjà prises seront perdues.` : 'La photo déjà prise sera perdue.'
onBeforeRouteLeave(() => !photos.value.length || confirm(`Quitter maintenant ? ${photosPrises(photos.value.length)}`))

onMounted(async () => {
  camera()
  garderEveil()
  document.addEventListener('visibilitychange', auRetour)
  addEventListener('beforeunload', avertir)
  tick = window.setInterval(() => (maintenant.value = ms()), 1000)
  let k: CleInstallation
  ;[k, persistant, h0] = await Promise.all([cleInstallation(), stockagePersistant(), enteteHash({ alea, dossier: props.code, plateforme: props.plateforme, role: props.role, article: props.article })])
  cle.value = k // le bouton de prise attend la clé, donc H0 aussi
})
onBeforeUnmount(() => {
  clearInterval(tick); clearTimeout(minuteur); stream?.getTracks().forEach(t => t.stop()); verrou?.release()
  document.removeEventListener('visibilitychange', auRetour); removeEventListener('beforeunload', avertir)
})

async function prendre() {
  const v = video.value, e = etape.value
  if (occupe.value || !cle.value || !e) return
  if (!v?.videoWidth) {
    message.value = { texte: 'La caméra ne répond pas : relance en cours, réessayez dans un instant.', classe: 'warn' }
    return void camera()
  }
  // Heures relevées avant tout calcul : c'est l'instant de la prise.
  const chrono_ms = ms(), heure_tel = new Date().toISOString()
  const c = document.createElement('canvas')
  c.width = v.videoWidth; c.height = v.videoHeight
  c.getContext('2d')!.drawImage(v, 0, 0)
  occupe.value = clic.value = true
  setTimeout(() => (clic.value = false), 150)
  try {
    const blob = await new Promise<Blob>((ok, ko) => c.toBlob(b => (b ? ok(b) : ko(new Error('JPEG'))), 'image/jpeg', 0.85))
    const lus = await lireQR(c)
    const prev = photos.value.at(-1)
    const p: Maillon = { rang: photos.value.length + 1, etape: e.texte, sha256: await sha256Hex(blob), heure_tel, chrono_ms, qr: lus.includes(props.code) ? props.code : lus[0] ?? null }
    const maillon = await linkHash(prev?.maillon ?? h0, p)
    const signature = await signLink(cle.value.keys.privateKey, maillon)
    const fichier = `libelcheck-${nomDossier(props.code, props.plateforme)}-${props.role}-photo-${p.rang}.jpg`
    photos.value = [...photos.value, { ...p, maillon, signature, taille: blob.size, resolution: `${c.width}x${c.height}`, fichier, blob, url: URL.createObjectURL(blob) }]
    idx.value++
    maintenant.value = chrono_ms

    const msgs: string[] = []
    if (p.qr && p.qr !== props.code) msgs.push(`Attention : ce QR est celui d'un autre dossier (${p.qr}).`)
    else if (e.qr) msgs.push(p.qr ? 'QR du dossier lu ✓' : 'QR non lu : rapprochez-vous, évitez les reflets du scotch, puis « Refaire » ou « Reprendre ».')
    const ecart = prev ? Math.round((chrono_ms - prev.chrono_ms) / 1000) : null
    if (ecart !== null && ecart < BORNES.min) msgs.push(`Photo prise ${ecart} s après la précédente (minimum ${BORNES.min} s).`)
    if (ecart !== null && ecart > BORNES.max) msgs.push(`Photo prise ${ecart} s après la précédente (maximum ${BORNES.max} s).`)
    const seulOk = msgs.length === 1 && e.qr && p.qr === props.code
    message.value = { texte: msgs.join(' '), classe: seulOk ? 'ok' : msgs.length ? 'warn' : 'note' }
    montrer(photos.value.at(-1)!.url)
  } catch {
    message.value = { texte: 'La photo n\'a pas pu être enregistrée, réessayez.', classe: 'warn' }
  } finally {
    occupe.value = false
  }
}

// Aperçu de la photo prise, en grand sur la caméra : sans choix, elle est gardée au bout de 2,5 s.
const apercu = ref<string | null>(null)
let minuteur = 0
function montrer(url: string) {
  apercu.value = url
  navigator.vibrate?.(30)
  clearTimeout(minuteur)
  minuteur = window.setTimeout(() => (apercu.value = null), 2500)
}
function garder() { clearTimeout(minuteur); apercu.value = null }
function refaire() { garder(); reprendre() }

function reprendre() {
  const p = photos.value.at(-1)
  if (!p) return
  URL.revokeObjectURL(p.url)
  photos.value = photos.value.slice(0, -1)
  idx.value = etapes.findIndex(e => e.texte === p.etape)
  reprises.value++
  message.value = { texte: `Photo ${p.rang} retirée : reprenez-la.`, classe: 'note' }
}

async function terminer() {
  const k = cle.value
  if (!k) return
  const manquantes = etapes.filter(e => !e.facultatif && !photos.value.some(p => p.etape === e.texte))
  if (manquantes.length && !confirm(`${manquantes.length > 1 ? `Il manque ${manquantes.length} photos demandées` : 'Il manque une photo demandée'} :\n- ${manquantes.map(e => e.texte).join('\n- ')}\n\nTerminer quand même ? Le dossier sera moins solide en cas de litige.`)) return
  const spki = await crypto.subtle.exportKey('spki', k.keys.publicKey)
  const cert: Certificat = {
    application: 'LibelCheck', version: 'prototype-2-pwa',
    avertissement: 'Prototype sans serveur : H0 et les heures viennent du téléphone, rien n\'est horodaté par un tiers.',
    dossier: props.code, plateforme: props.plateforme, role: props.role, debut, fin: new Date().toISOString(), h0, alea,
    ...(props.article && { article: props.article }),
    installation: {
      empreinte: (await sha256Hex(new Blob([spki]))).slice(0, 16),
      cle_publique: await crypto.subtle.exportKey('jwk', k.keys.publicKey),
      cle_ephemere: k.ephemere, stockage_persistant: persistant,
    },
    bornes_ecarts_s: BORNES, reprises: reprises.value,
    conformite: conformite(photos.value, etapes, props.code, BORNES),
    photos: photos.value.map(({ blob: _b, url: _u, ...p }) => p),
    appareil: { navigateur: navigator.userAgent, camera: facing.value === 'user' ? 'avant' : 'arrière' },
  }
  emit('fin', { cert, fichiers: photos.value.map(({ blob, url }) => ({ blob, url })) })
}
</script>

<template>
  <section class="prise">
    <h2>Dossier <span class="code">{{ nomDossier(code, plateforme) }}</span> · {{ role }}</h2>
    <p v-if="manuscrit && role === 'vendeur'" class="code-ecrit">Écrivez ce code au feutre, en gros, sur la fermeture du colis : <b class="code">{{ nomDossier(code, plateforme) }}</b></p>
    <p v-if="erreurCam" class="warn" role="alert">{{ erreurCam }}</p>
    <p id="step" class="consigne" aria-live="polite">{{ consigne }}</p>
    <div id="stage" :class="{ clic }">
      <video id="preview" ref="video" playsinline muted autoplay aria-label="Aperçu de la caméra" :class="{ mirror: facing === 'user' }"></video>
      <div v-if="apercu" class="apercu">
        <img :src="apercu" alt="La photo qui vient d'être prise">
        <div class="choix">
          <button type="button" class="alt" @click="refaire">Refaire</button>
          <button type="button" @click="garder">Garder</button>
        </div>
      </div>
    </div>
    <p :class="message.texte ? ['bandeau', message.classe] : ''" aria-live="polite">{{ message.texte }}</p>
    <p class="note">
      <template v-if="depuis !== null"><span :class="{ warn: depuis > BORNES.max }">Depuis la photo précédente : {{ depuis }} s.</span> </template>
      Prenez les photos dans l'ordre, sans traîner : au-delà de {{ BORNES.max }} s entre deux photos, le dossier perd en conformité.
    </p>
    <div class="thumbs">
      <img v-for="p in photos" :key="p.rang" :src="p.url" :alt="`Photo ${p.rang} : ${p.etape}`">
    </div>

    <!-- Barre collée en bas : le déclencheur reste sous le pouce, même sur un petit écran. -->
    <div class="barre">
      <button v-if="etape" type="button" class="declencheur" :disabled="occupe || !cle" @click="prendre">Prendre la photo</button>
      <button v-else type="button" class="declencheur" :disabled="!cle" @click="terminer">Terminer et créer le certificat</button>
      <div class="secondaires">
        <button v-if="etape?.facultatif" type="button" class="alt" @click="idx++">Passer</button>
        <button v-if="photos.length" type="button" class="alt" aria-label="Reprendre la photo précédente" @click="reprendre">↺ Reprendre</button>
        <button v-if="etape" type="button" class="alt" :disabled="!cle" @click="terminer">Terminer</button>
        <button type="button" class="alt" aria-label="Changer de caméra" @click="basculer">⇄ Caméra</button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.consigne{font-size:19px;font-weight:700;color:var(--navy);margin:.4em 0}
.code-ecrit{background:#FEF3C7;border-radius:12px;padding:10px 14px}
.code-ecrit .code{font-size:22px;white-space:nowrap}
#stage{position:relative}
.apercu{position:absolute;inset:12px;display:flex;flex-direction:column;gap:10px;align-items:center;justify-content:center;background:rgba(11,25,44,.92);border-radius:12px;padding:12px}
.apercu img{max-width:100%;max-height:calc(100% - 70px);object-fit:contain;border-radius:8px;border:3px solid var(--green)}
.choix{display:flex;gap:10px}
.choix button{min-width:120px}
.bandeau{font-size:18px;padding:10px 14px;border-radius:12px;margin:10px 0}
.bandeau.ok{background:#D1FAE5}
.bandeau.warn{background:#FEF3C7}
.bandeau.note{background:var(--slate);color:var(--ink)}
.barre{position:sticky;bottom:0;z-index:2;background:#fff;border-top:1px solid var(--rule);margin:12px -16px 0;padding:10px 16px calc(10px + env(safe-area-inset-bottom))}
.declencheur{width:100%;min-height:64px;font-size:20px}
.secondaires{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.secondaires button{min-height:44px;padding:8px 12px;font-size:15px}
</style>
