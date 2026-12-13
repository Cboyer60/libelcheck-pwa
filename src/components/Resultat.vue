<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import Icone from './Icone.vue'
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

const enCours = ref(false), erreur = ref(''), perimee = ref(false), pdfFait = ref(false)
// Rangement raté et PDF pas encore gardé : quitter perdrait tout.
onBeforeRouteLeave(() => props.sauvegarde !== 'echec' || pdfFait.value || confirm('Ce dossier n\'est pas rangé sur ce téléphone et le PDF n\'a pas été enregistré. Quitter quand même ? Les photos seront perdues.'))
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
      try { await navigator.share({ files: [f], title: f.name }); return void (pdfFait.value = true) } catch (e) {
        if ((e as Error).name === 'AbortError') return // menu fermé par l'utilisateur
        // Autre refus (souvent le geste trop ancien après la création du PDF) : on télécharge, un 2e appui repartagera.
      }
    }
    telecharger(f)
    pdfFait.value = true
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
  return `${p.rang}. ${p.etape}${ecart}${qr}`
}
</script>

<template>
  <section>
    <h1 v-if="!galerie">Dossier <span class="code">{{ nom }}</span></h1>

    <div class="carte verdict">
      <span class="pastille-verdict" :class="cert.conformite.niveau"><Icone :nom="cert.conformite.niveau === 'complet' ? 'ok' : 'attention'" :taille="30" /></span>
      <h2>{{ NIVEAUX[cert.conformite.niveau] }}</h2>
      <p class="note">{{ cert.photos.length }} photo{{ cert.photos.length > 1 ? 's' : '' }} signée{{ cert.photos.length > 1 ? 's' : '' }} · {{ cert.role === 'vendeur' ? 'côté vendeur' : 'côté acheteur' }}</p>
      <ul v-if="cert.conformite.raisons.length" class="raisons"><li v-for="r in cert.conformite.raisons" :key="r">{{ r }}</li></ul>
    </div>

    <p v-if="sauvegarde === 'ok'" class="ok">✓ Rangé dans Mes dossiers sur ce téléphone.</p>
    <p v-else-if="sauvegarde === 'echec'" class="warn" role="alert">Non rangé sur ce téléphone (navigation privée ?) : enregistrez le PDF maintenant.</p>

    <button type="button" class="plein-largeur" :disabled="enCours" @click="envoyerPdf"><Icone nom="partager" /> {{ enCours ? 'Création du PDF…' : partage ? 'Envoyer le certificat PDF' : 'Télécharger le certificat PDF' }}</button>
    <p v-if="erreur" class="warn" role="alert">{{ erreur }}</p>
    <button v-if="perimee" type="button" class="alt plein-largeur" @click="rechargerSur('/dossiers', true)">Recharger et ouvrir Mes dossiers</button>

    <p v-if="article" class="carte article"><Icone nom="balance" /> <span>{{ article }}</span></p>

    <h2>Photos</h2>
    <div class="grille">
      <figure v-for="(p, i) in photos" :key="p.rang">
        <a :href="p.url" :download="p.fichier" :aria-label="`Télécharger la photo ${p.rang} : ${p.etape}`"><img :src="p.url" :alt="p.etape"></a>
        <figcaption>{{ legende(i) }}</figcaption>
      </figure>
    </div>
    <p class="note">Touchez une photo pour l'enregistrer.</p>

    <div class="carte guide">
      <b>En cas de litige</b>
      <ol>
        <li>Gardez ce PDF : il contient les photos, leurs heures et la conformité.</li>
        <li>Joignez-le à votre réclamation, dans le formulaire d'aide de la plateforme ou par e-mail au service client.</li>
        <li>Si seules des images sont acceptées, envoyez les photos : elles restent vérifiables avec ce PDF dans l'onglet « Vérifier ».</li>
      </ol>
    </div>

    <details class="carte">
      <summary>Détails techniques</summary>
      <dl>
        <template v-for="[k, v] in lignes" :key="k">
          <dt>{{ k }}</dt><dd :class="{ hash: k === 'Installation' }">{{ v }}</dd>
        </template>
      </dl>
    </details>

    <div v-if="!galerie" class="fin">
      <RouterLink class="btn plein-largeur" to="/">Terminé</RouterLink>
      <button type="button" class="alt plein-largeur" @click="$emit('recommencer')">Refaire les photos</button>
    </div>
  </section>
</template>

<style scoped>
.verdict{text-align:center;margin-bottom:14px}
.verdict h2{margin:.5em 0 .1em}
.verdict .note{margin:0}
.pastille-verdict{width:58px;height:58px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;background:#FEF3C7;color:var(--warn)}
.pastille-verdict.complet{background:#D1FAE5;color:var(--green-ink)}
.raisons{text-align:left;font-size:15px;margin:10px 0 0;padding-left:1.2em}
.article{display:flex;gap:10px;align-items:flex-start;margin:14px 0 0;font-size:15px}
.article svg{flex:none;color:var(--cyan-ink)}
.grille{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.grille figure{margin:0}
.grille img{width:100%;aspect-ratio:1;object-fit:cover;border-radius:12px;display:block;background:#CBD5E1}
.grille figcaption{font-size:12px;line-height:1.3;color:var(--mute);margin-top:4px;overflow-wrap:anywhere}
.guide{margin:16px 0}
.guide ol{margin:.4em 0 0;padding-left:1.3em}
.guide li{margin:.25em 0}
details{margin:16px 0}
details dl{border:0;padding:0;background:none}
summary{cursor:pointer;font-weight:700;color:var(--navy);min-height:44px;display:flex;align-items:center}
.fin{display:grid;gap:10px;margin-top:20px}
</style>
