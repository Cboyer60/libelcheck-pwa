<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Icone from '../components/Icone.vue'
import Resultat from '../components/Resultat.vue'
import { lister, supprimer, type DossierEnregistre } from '../lib/galerie'
import type { ResultatCapture } from '../lib/navigateur'
import { codeFromText, nomDossier, NIVEAUX } from '../lib/preuve'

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
// Suppression : on fait taper le code du dossier, pour ne pas effacer le mauvais par erreur.
const confirmation = ref<string | null>(null)
const codeTape = computed(() => !!ouvert.value && codeFromText(confirmation.value) === ouvert.value.resultat.cert.dossier)
watch(ouvert, () => (confirmation.value = null))
async function effacer() {
  const o = ouvert.value
  if (!o || !codeTape.value) return
  await supprimer(o.id)
  confirmation.value = null
  await charger()
  fermer()
}
</script>

<template>
  <template v-if="ouvert">
    <header class="barre noprint">
      <button type="button" class="nu" aria-label="Retour à Mes dossiers" @click="fermer"><Icone nom="retour" :taille="28" /></button>
      <h1>
        <span class="code">{{ nomDossier(ouvert.resultat.cert.dossier, ouvert.resultat.cert.plateforme) }}</span>
        <small>{{ ouvert.resultat.cert.role === 'vendeur' ? 'Vendeur' : 'Acheteur' }} · {{ date(ouvert.resultat.cert.debut) }}</small>
      </h1>
      <span class="nu" aria-hidden="true"></span>
    </header>
    <Resultat :key="ouvert.id" :resultat="ouvert.resultat" galerie />
    <button type="button" class="alt plein-largeur danger noprint" @click="confirmation = ''"><Icone nom="poubelle" /> Supprimer du téléphone</button>

    <div v-if="confirmation !== null" class="voile noprint" @click.self="confirmation = null">
      <form class="feuille" role="dialog" aria-modal="true" aria-labelledby="titre-suppr" @submit.prevent="effacer">
        <h2 id="titre-suppr">Supprimer ce dossier ?</h2>
        <p>Les {{ ouvert.resultat.cert.photos.length }} photos et le certificat seront effacés de ce téléphone. Gardez le PDF si vous risquez un litige.</p>
        <label for="code-suppr">Tapez <b class="code">{{ ouvert.resultat.cert.dossier }}</b> pour confirmer</label>
        <input id="code-suppr" v-model="confirmation" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="10">
        <button class="rouge plein-largeur" :disabled="!codeTape">Supprimer définitivement</button>
        <button type="button" class="lien" @click="confirmation = null">Annuler</button>
      </form>
    </div>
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
.danger{color:#C93C3C;border-color:#C93C3C;margin-top:28px}
.barre{position:sticky;top:0;z-index:5;display:flex;align-items:center;gap:4px;background:var(--slate);margin:-4px calc(-1 * max(16px,env(safe-area-inset-right))) 12px calc(-1 * max(16px,env(safe-area-inset-left)));padding:env(safe-area-inset-top) max(8px,env(safe-area-inset-right)) 8px max(8px,env(safe-area-inset-left));border-bottom:1px solid var(--rule)}
.barre h1{flex:1;margin:0;text-align:center;font-size:18px;line-height:1.2}
.barre small{display:block;font:500 13px system-ui,sans-serif;color:var(--mute);letter-spacing:0}
.nu{background:none;border:0;color:var(--navy);min-width:48px;min-height:48px;padding:0}
.voile{position:fixed;inset:0;z-index:30;background:rgba(11,25,44,.55);display:flex;align-items:flex-end;justify-content:center}
.feuille{width:100%;max-width:640px;background:#fff;border-radius:22px 22px 0 0;padding:20px max(20px,env(safe-area-inset-right)) calc(16px + env(safe-area-inset-bottom)) max(20px,env(safe-area-inset-left));display:grid;gap:10px}
.feuille h2{margin:0}
.feuille p{margin:0}
.feuille label{font-size:15px;color:var(--mute)}
.feuille label .code{color:var(--navy)}
.feuille input{font:600 20px ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;min-height:52px;padding:8px 14px;border:2px solid var(--rule);border-radius:14px;background:#fff;color:var(--navy);width:100%}
.rouge{background:#C93C3C;color:#fff}
.liste .intitule{color:var(--ink);overflow-wrap:anywhere}
</style>
