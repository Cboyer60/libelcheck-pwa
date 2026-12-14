<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router'
import Icone from './Icone.vue'
import { pleinEcran } from '../lib/ecran'
import { BORNES, etapesPour } from '../lib/etapes'
import { aUneBalance } from '../lib/profil'
import { conformite, enteteHash, linkHash, nomDossier, randomHex, sha256Hex, signLink, type Article, type Certificat, type Maillon, type PhotoCertifiee, type Plateforme, type Role } from '../lib/preuve'
import { cleInstallation, lireQR, stockagePersistant, type CleInstallation, type ResultatCapture } from '../lib/navigateur'

const props = defineProps<{ code: string; plateforme: Plateforme; role: Role; article?: Article; manuscrit?: boolean }>()
const emit = defineEmits<{ fin: [ResultatCapture] }>()
const router = useRouter()

type Prise = PhotoCertifiee & { blob: Blob; url: string }
const etapes = etapesPour(props.role, props.manuscrit ?? false, aUneBalance.value)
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
const consigne = computed(() => etape.value?.texte ?? 'Toutes les photos sont prises.')
const fait = (i: number) => photos.value.some(p => p.etape === etapes[i].texte)

async function camera() {
  stream?.getTracks().forEach(t => t.stop())
  erreurCam.value = ''
  if (!window.isSecureContext) return void (erreurCam.value = 'Caméra indisponible : la page doit être ouverte en HTTPS.')
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing.value, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
  } catch (e) {
    erreurCam.value = `Caméra inaccessible (${(e as Error).name}). Autorisez la caméra pour ce site dans les réglages du navigateur, puis touchez « Réessayer ».`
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
const quitter = () => !photos.value.length || confirm(`Quitter maintenant ? ${photosPrises(photos.value.length)}`)
// Update : le retour du téléphone revient à l'étape d'avant, dans la même page Dossier.
onBeforeRouteLeave(quitter)
onBeforeRouteUpdate(quitter)

onMounted(async () => {
  pleinEcran.value = true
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
  pleinEcran.value = false
  clearInterval(tick); clearInterval(minuteur); stream?.getTracks().forEach(t => t.stop()); verrou?.release()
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
    else if (e.qr) msgs.push(p.qr ? 'QR du dossier lu ✓' : 'QR non lu : rapprochez-vous, évitez les reflets du scotch, puis « Refaire ».')
    const ecart = prev ? Math.round((chrono_ms - prev.chrono_ms) / 1000) : null
    if (ecart !== null && ecart < BORNES.min) msgs.push(`Photo prise ${ecart} s après la précédente (minimum ${BORNES.min} s).`)
    if (ecart !== null && ecart > BORNES.max) msgs.push(`Photo prise ${ecart} s après la précédente (maximum ${BORNES.max} s).`)
    const seulOk = msgs.length === 1 && e.qr && p.qr === props.code
    message.value = { texte: msgs.join(' '), classe: seulOk ? 'ok' : msgs.length ? 'warn' : 'note' }
    montrer(photos.value.at(-1)!)
  } catch {
    message.value = { texte: 'La photo n\'a pas pu être enregistrée, réessayez.', classe: 'warn' }
  } finally {
    occupe.value = false
  }
}

// Aperçu de la photo prise, en grand sur la caméra. Sans alerte, elle est gardée seule au bout de 5 s ;
// avec une alerte (QR non lu, mauvais QR, écart hors bornes), on attend un choix. « revue » : rouverte depuis la vignette.
const ATTENTE = 5
const apercu = shallowRef<{ photo: Prise; revue: boolean; alerte: boolean } | null>(null)
const restant = ref(0)
let minuteur = 0
function montrer(photo: Prise, revue = false) {
  const alerte = !revue && message.value.classe === 'warn'
  apercu.value = { photo, revue, alerte }
  clearInterval(minuteur)
  if (revue || alerte) return
  navigator.vibrate?.(30)
  restant.value = ATTENTE
  minuteur = window.setInterval(() => { if (--restant.value <= 0) garder() }, 1000)
}
function garder() { clearInterval(minuteur); apercu.value = null }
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
    conformite: conformite(photos.value, etapes, props.code, BORNES, { cleEphemere: k.ephemere, persistant }),
    photos: photos.value.map(({ blob: _b, url: _u, ...p }) => p),
    appareil: { navigateur: navigator.userAgent, camera: facing.value === 'user' ? 'avant' : 'arrière' },
  }
  emit('fin', { cert, fichiers: photos.value.map(({ blob, url }) => ({ blob, url })) })
}
</script>

<template>
  <section class="prise">
    <h1 class="sr-only">Photos du dossier {{ nomDossier(code, plateforme) }}, côté {{ role === 'vendeur' ? 'vendeur' : 'acheteur' }}</h1>
    <div class="haut">
      <button type="button" class="nu" aria-label="Quitter le dossier" @click="router.push('/')"><Icone nom="fermer" :taille="26" /></button>
      <span class="code-dossier">{{ nomDossier(code, plateforme) }}</span>
      <span class="compteur">{{ etape ? `Photo ${idx + 1}/${etapes.length}` : 'Terminé' }}</span>
    </div>
    <div class="progression" aria-hidden="true"><i v-for="(e, i) in etapes" :key="e.texte" :class="{ fait: fait(i), courant: i === idx }"></i></div>
    <div class="consigne">
      <p id="step" aria-live="polite">{{ consigne }}<small v-if="etape?.aide">{{ etape.aide }}</small></p>
      <button v-if="etape?.facultatif" type="button" class="passer" :aria-label="`Passer cette photo : ${etape.texte}`" @click="idx++">Passer</button>
    </div>
    <p v-if="manuscrit && role === 'vendeur'" class="code-ecrit">Écrivez au feutre sur la fermeture : <b class="code">{{ nomDossier(code, plateforme) }}</b></p>

    <div class="vue" :class="{ clic }">
      <video ref="video" playsinline muted autoplay aria-label="Aperçu de la caméra" :class="{ mirror: facing === 'user' }"></video>
      <div v-if="erreurCam" class="erreur-cam" role="alert">
        <p>{{ erreurCam }}</p>
        <button type="button" @click="camera">Réessayer</button>
      </div>
      <div class="pastilles">
        <span v-if="message.texte" class="pastille" :class="message.classe" aria-live="polite">{{ message.texte }}</span>
        <span v-if="depuis !== null" class="pastille temps" :class="{ warn: depuis > BORNES.max }">{{ depuis }} s</span>
      </div>
      <p v-if="depuis !== null && depuis > 60" class="rappel">Au-delà de {{ BORNES.max }} s entre deux photos, le dossier perd en conformité.</p>
      <div v-if="apercu" class="apercu" :class="{ alerte: apercu.alerte }">
        <p class="titre-apercu">Photo {{ apercu.photo.rang }}/{{ etapes.length }} · {{ apercu.photo.etape }}</p>
        <img :src="apercu.photo.url" :alt="apercu.revue ? 'La dernière photo prise' : 'La photo qui vient d\'être prise'">
        <span v-if="!apercu.revue && message.texte" class="pastille" :class="message.classe">{{ message.texte }}</span>
        <div class="choix">
          <template v-if="apercu.revue">
            <button type="button" class="sombre" @click="refaire">Refaire</button>
            <button type="button" @click="garder">Fermer</button>
          </template>
          <template v-else-if="apercu.alerte">
            <button type="button" class="sombre" @click="garder">Garder quand même</button>
            <button type="button" @click="refaire">Refaire</button>
          </template>
          <template v-else>
            <button type="button" class="sombre" @click="refaire">Refaire</button>
            <button type="button" class="garder" :aria-label="`Garder (automatique dans ${restant} s)`" @click="garder">
              Garder · {{ restant }}<i :key="apercu.photo.rang" class="jauge" :style="{ animationDuration: `${ATTENTE}s` }"></i>
            </button>
          </template>
        </div>
      </div>
    </div>

    <div class="commandes">
      <button v-if="photos.length" type="button" class="derniere" :aria-label="`Revoir la dernière photo : ${photos.at(-1)!.etape}`" @click="montrer(photos.at(-1)!, true)"><img :src="photos.at(-1)!.url" alt=""></button>
      <span v-else class="derniere vide"></span>
      <button v-if="etape" type="button" class="declencheur" :disabled="occupe || !cle || !!apercu" aria-label="Prendre la photo" @click="prendre"><i></i></button>
      <button v-else type="button" class="terminer" :disabled="!cle" @click="terminer">Créer le certificat</button>
      <button type="button" class="rond" aria-label="Changer de caméra" @click="basculer"><Icone nom="camera" /></button>
    </div>
  </section>
</template>

<style scoped>
.prise{position:fixed;inset:0;z-index:10;background:#000;color:#fff;display:flex;flex-direction:column}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.haut{display:flex;align-items:center;gap:8px;padding:calc(4px + env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) 4px max(12px,env(safe-area-inset-left))}
.nu{background:none;border:0;color:#fff;min-height:44px;padding:0 8px;font-size:15px;font-weight:600}
.haut .nu{min-width:44px;padding:0}
.code-dossier{font:600 14px ui-monospace,monospace;letter-spacing:.1em;color:var(--on-navy)}
.compteur{margin-left:auto;font-size:14px;color:var(--on-navy)}
.progression{display:flex;gap:4px;padding:2px 14px}
.progression i{flex:1;height:4px;border-radius:2px;background:#334155}
.progression i.fait{background:var(--cyan)}
.progression i.courant{background:#fff}
.consigne{margin:10px 14px 0;background:rgba(255,255,255,.12);border-radius:12px;padding:10px 12px;display:flex;align-items:center;gap:10px}
.consigne p{flex:1;margin:0;font-weight:700;font-size:17px;line-height:1.3}
.consigne small{display:block;margin-top:3px;font-weight:400;font-size:13px;opacity:.85}
.passer{flex:none;min-height:36px;padding:4px 14px;border-radius:18px;background:none;border:1.5px solid var(--on-navy);color:#fff;font-size:15px}
.code-ecrit{margin:8px 14px 0;background:#FEF3C7;color:var(--navy);border-radius:12px;padding:8px 12px;font-size:15px}
.code-ecrit .code{font-size:19px;white-space:nowrap}
.vue{flex:1;position:relative;margin-top:10px;overflow:hidden;background:#111;transition:background .15s}
.vue.clic{background:#fff;transition:none}
.vue.clic video{opacity:.2}
.vue video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.vue video.mirror{transform:scaleX(-1)}
.erreur-cam{position:absolute;inset:0;display:grid;place-content:center;gap:12px;padding:24px;text-align:center}
.pastilles{position:absolute;left:12px;right:12px;top:10px;display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
.pastille{background:rgba(0,0,0,.6);border-radius:14px;padding:5px 11px;font-size:14px;font-weight:600}
.pastille.ok{background:var(--green-ink)}
.pastille.warn{background:#B45309}
.pastille.temps{margin-left:auto;flex:none}
.rappel{position:absolute;left:12px;right:12px;bottom:10px;margin:0;background:rgba(0,0,0,.6);border-radius:12px;padding:6px 10px;font-size:13px}
.apercu{position:absolute;inset:0;display:flex;flex-direction:column;gap:10px;align-items:center;justify-content:center;background:rgba(11,25,44,.96);padding:12px 16px}
.titre-apercu{margin:0;font-weight:700;font-size:15px;text-align:center}
.apercu img{max-width:100%;min-height:0;flex:0 1 auto;object-fit:contain;border-radius:12px;border:3px solid var(--green)}
.apercu.alerte img{border-color:#F59E0B}
.apercu .pastille{text-align:center}
.choix{display:flex;gap:10px}
.choix button{min-width:130px}
.garder{position:relative;overflow:hidden}
.jauge{position:absolute;left:0;bottom:0;height:4px;width:100%;background:var(--navy);opacity:.5;transform-origin:left;animation:vider linear forwards}
@keyframes vider{to{transform:scaleX(0)}}
@media (prefers-reduced-motion:reduce){.jauge{animation:none}}
.sombre{background:#1E293B;color:#fff}
.commandes{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px max(20px,env(safe-area-inset-right)) calc(18px + env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left))}
.derniere{flex:none;width:50px;height:50px;min-height:0;padding:0;border-radius:10px;overflow:hidden;background:none;border:2px solid var(--green)}
.derniere img{width:100%;height:100%;object-fit:cover;display:block}
.derniere.vide{border:0}
.declencheur{width:78px;height:78px;border-radius:50%;padding:0;background:none;border:4px solid #fff}
.declencheur i{width:62px;height:62px;border-radius:50%;background:var(--cyan)}
.terminer{min-height:60px}
.rond{flex:none;width:50px;height:50px;min-height:0;border-radius:50%;padding:0;background:#1E293B;color:#fff}
/* Petit écran en hauteur (iPhone SE, Safari avec ses barres) : on rend de la place à la caméra. */
@media (max-height:680px){.consigne{padding:6px 10px}.consigne p{font-size:15px}.code-ecrit{font-size:13px}.declencheur{width:64px;height:64px}.declencheur i{width:50px;height:50px}.titre-apercu{font-size:14px}}
</style>
