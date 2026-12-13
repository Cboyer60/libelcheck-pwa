<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Resultat from '../components/Resultat.vue'
import { lister, supprimer, type DossierEnregistre } from '../lib/galerie'
import type { ResultatCapture } from '../lib/navigateur'
import { nomDossier, NIVEAUX } from '../lib/preuve'

const dossiers = shallowRef<DossierEnregistre[] | null>(null)
const vignettes = new Map<string, string>()
const erreur = ref(false)
const ouvert = shallowRef<{ id: string; resultat: ResultatCapture } | null>(null)
const route = useRoute(), router = useRouter()

const date = (iso: string) => new Date(iso).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })

function liberer() { vignettes.forEach(u => URL.revokeObjectURL(u)); vignettes.clear() }
async function charger() {
  liberer()
  try {
    const liste = await lister()
    for (const d of liste) if (d.photos[0]) vignettes.set(d.id, URL.createObjectURL(d.photos[0]))
    dossiers.value = liste
  } catch {
    erreur.value = true
    dossiers.value = []
  }
}
onBeforeUnmount(liberer)

// Dossier ouvert = ?id= dans l'adresse : le retour du téléphone revient à la liste.
// Resultat libère lui-même les URL des photos quand il disparaît.
function afficher() {
  const d = dossiers.value?.find(d => d.id === route.query.id)
  ouvert.value = d ? { id: d.id, resultat: { cert: d.cert, fichiers: d.photos.map(blob => ({ blob, url: URL.createObjectURL(blob) })) } } : null
  scrollTo(0, 0)
}
onMounted(() => charger().then(afficher))
watch(() => route.query.id, afficher)
const ouvrir = (d: DossierEnregistre) => router.push({ query: { id: d.id } })
// Lien ouvert directement sur un dossier : pas d'historique, on revient à la liste.
// Retour à la liste : on recule seulement si on vient d'elle (sinon, depuis l'accueil, on y retournerait).
const fermer = () => (history.state?.back === '/dossiers' ? router.back() : router.replace({ query: {} }))
async function effacer() {
  const o = ouvert.value
  if (!o || !confirm(`Supprimer le dossier ${nomDossier(o.resultat.cert.dossier, o.resultat.cert.plateforme)} de ce téléphone ? Les photos seront perdues si vous n'avez pas gardé le PDF.`)) return
  await supprimer(o.id)
  await charger()
  fermer()
}
</script>

<template>
  <template v-if="ouvert">
    <button type="button" class="lien" @click="fermer">‹ Mes dossiers</button>
    <Resultat :key="ouvert.id" :resultat="ouvert.resultat" galerie />
    <p class="supprimer"><button type="button" class="lien danger" @click="effacer">Supprimer ce dossier du téléphone</button></p>
  </template>

  <template v-else>
    <h1>Mes dossiers</h1>
    <p>Les photos prises avec LibelCheck sur ce téléphone, rangées automatiquement. Touchez un dossier pour retélécharger son certificat PDF ou ses photos.</p>
    <p class="note">Elles restent dans l'application, pas dans votre pellicule. Vider les données du navigateur ou désinstaller l'application les efface : gardez le PDF des dossiers importants. Sur iPhone, les dossiers pris dans Safari et ceux pris dans l'application installée sont rangés séparément.</p>

    <p v-if="erreur" class="warn" role="alert">La galerie n'est pas disponible dans ce navigateur (navigation privée ?).</p>
    <p v-else-if="dossiers && !dossiers.length" class="note">Aucun dossier pour l'instant : ils apparaîtront ici après vos premières photos, depuis l'accueil.</p>

    <ul v-if="dossiers?.length" class="liste">
      <li v-for="d in dossiers" :key="d.id">
        <button type="button" @click="ouvrir(d)">
          <img v-if="vignettes.has(d.id)" :src="vignettes.get(d.id)" alt="">
          <span>
            <b><span class="code">{{ nomDossier(d.cert.dossier, d.cert.plateforme) }}</span> · {{ d.cert.role === 'vendeur' ? 'Vendeur' : 'Acheteur' }}</b>
            <small v-if="d.cert.article" class="intitule">{{ d.cert.article.intitule }}</small>
            <small>{{ date(d.cert.debut) }} · {{ d.cert.photos.length }} photo{{ d.cert.photos.length > 1 ? 's' : '' }}</small>
            <small class="niveau" :class="d.cert.conformite.niveau">{{ NIVEAUX[d.cert.conformite.niveau] }}</small>
          </span>
        </button>
      </li>
    </ul>
  </template>
</template>

<style scoped>
.liste{list-style:none;padding:0;display:grid;gap:10px;margin:20px 0}
.liste button{width:100%;display:flex;gap:14px;align-items:center;justify-content:flex-start;text-align:left;padding:10px;background:#fff;border:1px solid var(--rule);border-radius:18px;color:var(--ink);font-weight:400}
.liste img{flex:none;width:72px;height:72px;object-fit:cover;border-radius:12px;background:var(--slate)}
.liste b{display:block;color:var(--navy)}
.liste small{display:block;font-size:14px;color:var(--mute)}
.niveau.complet{color:var(--green-ink)}
.niveau.partiel,.niveau.faible{color:var(--warn)}
.danger{color:#C93C3C}
.supprimer{margin-top:28px;padding-top:12px;border-top:1px solid var(--rule)}
.liste .intitule{color:var(--ink);overflow-wrap:anywhere}
</style>
