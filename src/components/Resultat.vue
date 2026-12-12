<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import logoUrl from '../assets/logo-fond-sombre.png'
import { ETAPES } from '../lib/etapes'
import type { ResultatCapture } from '../lib/navigateur'
import { formatPoids, nomCategorie } from '../lib/poids'
import { nomDossier, NIVEAUX } from '../lib/preuve'
import { rechargerSur, versionPerimee } from '../lib/version'

// sauvegarde : état du rangement dans « Mes dossiers » juste après la prise ; galerie : dossier rouvert depuis la galerie.
const props = defineProps<{ resultat: ResultatCapture; sauvegarde?: 'ok' | 'echec' | null; galerie?: boolean }>()
defineEmits<{ recommencer: [] }>()

const cert = computed(() => props.resultat.cert)
const nom = computed(() => nomDossier(cert.value.dossier, cert.value.plateforme))
const photos = computed(() => cert.value.photos.map((p, i) => ({ ...p, url: props.resultat.fichiers[i].url })))
onBeforeUnmount(() => props.resultat.fichiers.forEach(f => URL.revokeObjectURL(f.url)))

const enCours = ref(false), erreur = ref(''), perimee = ref(false)
const pdfPret = shallowRef<File | null>(null)
// Sur téléphone, le menu Partager évite le PDF perdu dans une vue sans retour (PWA installée sur iPhone).
const partage = typeof navigator.canShare === 'function' && matchMedia('(pointer: coarse)').matches

async function obtenirPdf(): Promise<File> {
  if (pdfPret.value) return pdfPret.value
  const { creerPdf } = await import('../lib/pdf') // pdf-lib pèse lourd : chargé seulement au clic
  const [photos, logo] = await Promise.all([
    Promise.all(props.resultat.fichiers.map(async f => new Uint8Array(await f.blob.arrayBuffer()))),
    fetch(logoUrl).then(r => r.arrayBuffer()).then(b => new Uint8Array(b)).catch(() => undefined),
  ])
  const pdf = await creerPdf(cert.value, photos, { url: new URL('./', location.href.split('#')[0]).href, logo })
  return (pdfPret.value = new File([pdf as BlobPart], `libelcheck-${nom.value}-${cert.value.role}-certificat.pdf`, { type: 'application/pdf' }))
}
function telecharger(f: File) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(f)
  a.download = f.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 60_000)
}
async function envoyerPdf() {
  enCours.value = true; erreur.value = ''
  try {
    const f = await obtenirPdf()
    if (partage && navigator.canShare({ files: [f] })) {
      try { return void await navigator.share({ files: [f], title: f.name }) } catch (e) {
        if ((e as Error).name === 'AbortError') return // menu fermé par l'utilisateur
        // Autre refus (souvent le geste trop ancien après la création du PDF) : on télécharge, un 2e appui repartagera.
      }
    }
    telecharger(f)
  } catch (e) {
    // Le dossier est déjà rangé dans « Mes dossiers » : recharger ne perd rien.
    if ((perimee.value = versionPerimee(e))) erreur.value = 'LibelCheck vient d\'être mis à jour. Rechargez pour créer le PDF : votre dossier est gardé dans « Mes dossiers ».'
    else erreur.value = 'Le PDF n\'a pas pu être créé : ' + (e as Error).message
  } finally {
    enCours.value = false
  }
}

const article = computed(() => {
  const a = cert.value.article, pa = a?.poids_attendu_g
  return a && `${a.intitule} (${a.nombre} × ${nomCategorie(a.categorie)})` + (pa ? ` · colis attendu entre ${formatPoids(pa[0])} et ${formatPoids(pa[1])}` : '')
})

const lignes = computed(() => {
  const c = cert.value, ph = c.photos, total = ph.reduce((s, p) => s + p.taille, 0)
  return [
    ['Photos', `${ph.length}, dont ${c.reprises} reprise${c.reprises > 1 ? 's' : ''}`],
    ['Taille', `${(total / 1e6).toLocaleString('fr-FR', { maximumFractionDigits: 2 })} Mo en tout, ${ph.length ? Math.round(total / ph.length / 1e3) : 0} Ko par photo`],
    ['Résolution', ph[0]?.resolution ?? '–'],
    ['Envoi estimé en 4G', `≈ ${Math.ceil(total * 8 / 5e6)} s à 5 Mbit/s montants`],
    ['Durée', ph.length > 1 ? `${Math.round((ph.at(-1)!.chrono_ms - ph[0].chrono_ms) / 1000)} s de la première à la dernière photo` : '–'],
    ['Installation', c.installation.empreinte + (c.installation.cle_ephemere ? ' (clé jetable : IndexedDB indisponible)' : '')],
    ['Stockage persistant', c.installation.stockage_persistant ? 'accordé' : 'refusé : Safari peut effacer la clé après 7 jours sans visite'],
  ]
})

function legende(i: number) {
  const p = photos.value[i], prev = photos.value[i - 1]
  const ecart = prev ? ` · +${Math.round((p.chrono_ms - prev.chrono_ms) / 1000)} s` : ''
  const avecQr = ETAPES[cert.value.role].find(e => e.texte === p.etape)?.qr
  const qr = avecQr ? (p.qr === cert.value.dossier ? ' · QR ✓' : ' · QR non lu') : ''
  return `${p.rang}. ${p.etape}${ecart}${qr} · ${Math.round(p.taille / 1e3)} Ko `
}
</script>

<template>
  <section>
    <h2>Dossier <span class="code">{{ nom }}</span> · résultat</h2>
    <p v-if="sauvegarde === 'ok'" class="ok">✓ Rangé dans <RouterLink to="/dossiers">Mes dossiers</RouterLink> sur ce téléphone.</p>
    <p v-else-if="sauvegarde === 'echec'" class="warn" role="alert">Non rangé sur ce téléphone (navigation privée ?) : enregistrez le PDF maintenant.</p>

    <div class="row">
      <button type="button" :disabled="enCours" @click="envoyerPdf">{{ enCours ? 'Création du PDF…' : partage ? 'Partager ou enregistrer le certificat (PDF)' : 'Télécharger le certificat (PDF)' }}</button>
    </div>
    <p v-if="erreur" class="warn" role="alert">{{ erreur }}</p>
    <button v-if="perimee" type="button" class="alt" @click="rechargerSur('/dossiers', true)">Recharger et ouvrir Mes dossiers</button>
    <div class="guide">
      <b>En cas de litige</b>
      <ol>
        <li>Gardez ce PDF : il contient les photos, leurs heures et la conformité.</li>
        <li>Joignez-le à votre réclamation, dans le formulaire d'aide de la plateforme ou par e-mail au service client.</li>
        <li>Si seules des images sont acceptées, envoyez les photos ci-dessous : elles restent vérifiables avec ce PDF sur la page « Vérifier ».</li>
      </ol>
    </div>

    <p :class="cert.conformite.niveau === 'complet' ? 'ok' : 'warn'">{{ NIVEAUX[cert.conformite.niveau] }}</p>
    <ul v-if="cert.conformite.raisons.length"><li v-for="r in cert.conformite.raisons" :key="r">{{ r }}</li></ul>
    <p v-if="article"><b>Article déclaré :</b> {{ article }}</p>

    <h2>Photos</h2>
    <div class="imgs">
      <figure v-for="(p, i) in photos" :key="p.rang">
        <img :src="p.url" :alt="p.etape">
        <figcaption>{{ legende(i) }}<a :href="p.url" :download="p.fichier" :aria-label="`Télécharger la photo ${p.rang}`">télécharger</a></figcaption>
      </figure>
    </div>

    <details>
      <summary>Détails techniques</summary>
      <dl>
        <template v-for="[k, v] in lignes" :key="k">
          <dt>{{ k }}</dt><dd :class="{ hash: k === 'Installation' }">{{ v }}</dd>
        </template>
      </dl>
    </details>
    <p class="note">Prototype : rien n'a été envoyé sur un serveur.</p>
    <div class="row">
      <button v-if="!galerie" type="button" class="alt" @click="$emit('recommencer')">Refaire les photos</button>
      <RouterLink class="btn alt" to="/verifier">Vérifier un fichier</RouterLink>
    </div>
  </section>
</template>

<style scoped>
.guide{background:var(--slate);border-radius:12px;padding:12px 16px;margin:12px 0 18px}
.guide ol{margin:.4em 0 0;padding-left:1.3em}
.guide li{margin:.25em 0}
details{margin:18px 0 8px}
summary{cursor:pointer;font-weight:700;color:var(--navy);min-height:44px;display:flex;align-items:center}
</style>
