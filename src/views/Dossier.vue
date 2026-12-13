<script setup lang="ts">
import { computed, onBeforeUnmount, ref, shallowRef, watch, watchEffect } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { codeFromText, newCode, nomDossier, plateformeDuTexte, PLATEFORMES, type Article, type Plateforme, type Role } from '../lib/preuve'
import { CATEGORIES, devinerCategorie, formatPoids, GROUPES, poidsAttendu } from '../lib/poids'
import Capture from '../components/Capture.vue'
import ScannerQR from '../components/ScannerQR.vue'
import SurTelephone from '../components/SurTelephone.vue'
import { surOrdinateur } from '../lib/installation'
import { etatCamera, type EtatCamera, type ResultatCapture } from '../lib/navigateur'
import CarteCamera from '../components/CarteCamera.vue'
import Resultat from '../components/Resultat.vue'
import { enregistrer } from '../lib/galerie'
import Icone from '../components/Icone.vue'
import { assistant } from '../lib/ecran'

const route = useRoute(), router = useRouter()
const code = computed(() => codeFromText(route.params.code))
// ?m=1 : code tapé ou créé ici, donc écrit à la main sur le colis (pas de QR à lire sur les photos).
const manuscrit = computed(() => route.query.m === '1')
// Chaque étape est dans l'adresse (?p= plateforme, ?r= rôle, ?a=1 article déclaré) : le bouton retour
// du téléphone revient à l'étape précédente au lieu de quitter le dossier. ?r= peut venir de l'accueil.
const plateforme = computed<Plateforme | null>(() => {
  const p = route.query.p
  return typeof p === 'string' && Object.hasOwn(PLATEFORMES, p) ? (p as Plateforme) : null
})
const role = computed<Role | null>(() => (route.query.r === 'vendeur' || route.query.r === 'acheteur' ? route.query.r : null))
const avancer = (q: Record<string, string>) => router.push({ query: { ...route.query, ...q } })
const ordinateur = surOrdinateur()
const saisie = ref(''), erreur = ref(false)
// « Je reçois » depuis l'accueil : le scanner s'ouvre tout de suite, la saisie reste en secours.
const scanner = ref(!code.value && role.value === 'acheteur')
const resultat = shallowRef<ResultatCapture | null>(null)
// null tant que le navigateur n'a pas répondu : ni carte ni caméra pendant ce court instant.
const camera = ref<EtatCamera | null>(null)
etatCamera().then(e => (camera.value = e))
const sauvegarde = ref<'ok' | 'echec' | null>(null)
const article = shallowRef<Article | null>(null)
const intitule = ref(''), categorie = ref(''), nombre = ref(1)
const attendu = computed(() => categorie.value && poidsAttendu(categorie.value, nombre.value))
const parGroupe = GROUPES.map(g => [g, Object.entries(CATEGORIES).filter(([, c]) => c.groupe === g)] as const)

// La catégorie suit l'intitulé tant que le vendeur ne l'a pas choisie lui-même.
const devinee = ref(false), choixManuel = ref(false)
watch(intitule, v => {
  if (choixManuel.value) return
  const d = devinerCategorie(v)
  if (d) { categorie.value = d; devinee.value = true } else if (devinee.value) { categorie.value = ''; devinee.value = false }
})
function choisirCategorie() { choixManuel.value = true; devinee.value = false }

function declarer() {
  const n = Math.min(50, Math.max(1, Math.round(nombre.value) || 1))
  article.value = { intitule: intitule.value.trim(), categorie: categorie.value, nombre: n, poids_attendu_g: poidsAttendu(categorie.value, n) }
  avancer({ a: '1' })
}
// Après un rechargement, ?a=1 sans article en mémoire : le formulaire réapparaît.
const articleValide = computed(() => route.query.a === '1' && !!article.value)

// Autre dossier : on repart de zéro.
watch(code, () => { article.value = null; intitule.value = ''; categorie.value = ''; nombre.value = 1; devinee.value = choixManuel.value = false })
// Retour du téléphone depuis le résultat : on revient à l'étape d'avant (le dossier reste dans « Mes dossiers »).
watch(() => route.fullPath, () => { resultat.value = null })

async function ouvrir() {
  const c = codeFromText(saisie.value)
  erreur.value = !c
  if (!c) return
  router.push({ path: '/d/' + c, query: { ...route.query, m: '1', p: plateformeDuTexte(saisie.value) ?? undefined } })
}
// QR lu dans l'application : code imprimé, donc pas de mode « code écrit ».
const scanne = (c: string) => { scanner.value = false; router.push({ path: '/d/' + c, query: { ...route.query, m: undefined } }) }
const creerCode = () => router.push({ path: '/d/' + newCode(), query: { ...route.query, m: '1' } })
// Refaire : même rôle, même article ; le dossier déjà pris reste dans « Mes dossiers ».
function recommencer() { if (confirm('Refaire toutes les photos ? Le dossier déjà pris reste dans « Mes dossiers ».')) resultat.value = null }
// Rangée dans la galerie dès la fin : un onglet fermé ne perd plus la prise. Un échec ne bloque pas le résultat.
// Assistant par étapes : code, vente (plateforme puis rôle), article pour le vendeur, photos.
// La prise et le résultat ont leur propre écran ; l'assistant n'en montre que les étapes d'avant.
const etape = computed(() => {
  if (!code.value) return 1
  if (!plateforme.value || !role.value) return 2
  if (role.value === 'vendeur' && !articleValide.value) return 3
  return 0
})
const total = computed(() => (role.value === 'acheteur' ? 3 : 4))
watchEffect(() => (assistant.value = !ordinateur && etape.value > 0))
onBeforeUnmount(() => (assistant.value = false))
// ‹ : l'étape d'avant (lien ouvert directement : l'accueil) ; ✕ : on quitte le dossier.
const precedent = () => (history.state?.back ? router.back() : router.push('/'))

function fin(r: ResultatCapture) {
  resultat.value = r
  sauvegarde.value = null
  enregistrer(r.cert, r.fichiers.map(f => f.blob)).then(() => (sauvegarde.value = 'ok'), () => (sauvegarde.value = 'echec'))
}
</script>

<template>
  <header v-if="assistant" class="assistant noprint">
    <div class="barre">
      <button type="button" class="nu" aria-label="Étape précédente" @click="precedent"><Icone nom="retour" :taille="28" /></button>
      <span>Étape {{ etape }} sur {{ total }}</span>
      <button type="button" class="nu" aria-label="Quitter le dossier" @click="router.push('/')"><Icone nom="fermer" :taille="24" /></button>
    </div>
    <div class="progression" aria-hidden="true"><i v-for="n in total" :key="n" :class="{ fait: n < etape, courant: n === etape }"></i></div>
  </header>
  <SurTelephone v-if="ordinateur" />
  <section v-else-if="!code">
    <h1>{{ role === 'acheteur' ? 'Je reçois un colis' : role === 'vendeur' ? "J'envoie un colis" : 'Photographier un colis' }}</h1>
    <p v-if="role === 'acheteur'">Scannez le QR LibelCheck collé sur le colis, ou tapez le code écrit dessus.</p>
    <p v-else>Scannez le QR LibelCheck que vous allez coller sur la fermeture, ou tapez son code.</p>
    <CarteCamera v-if="scanner && camera && camera !== 'ok'" :refusee="camera === 'refusee'" @continuer="camera = 'ok'" @annuler="scanner = false" />
    <ScannerQR v-else-if="scanner && camera === 'ok'" :titre="role === 'acheteur' ? 'Je reçois un colis' : 'Scanner le QR du colis'" @code="scanne" @fermer="scanner = false" />
    <div class="big"><button type="button" @click="scanner = true">Scanner le QR du colis</button></div>
    <form class="saisie-code" @submit.prevent="ouvrir">
      <label for="code">Code du colis</label>
      <input id="code" v-model="saisie" type="text" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false">
      <button>Ouvrir</button>
    </form>
    <p v-if="erreur" class="warn" role="alert">Code invalide : 6 caractères (ex. K7MX4P ou VIN-K7MX4P), sans 0, O, 1, I ni L.</p>
    <div v-if="role !== 'acheteur'" class="sans-qr">
      <p><b>Vous envoyez un colis sans QR imprimé ?</b> Créez un code : vous l'écrirez au feutre, en gros, sur la fermeture du colis. L'acheteur le tapera ici à la réception.</p>
      <button type="button" class="alt" @click="creerCode">Créer un code</button>
    </div>
  </section>

  <section v-else-if="!plateforme">
    <h1>Où a eu lieu la vente ?</h1>
    <p class="note">Dossier <span class="code">{{ code }}</span></p>
    <div v-if="!role" class="protege">
      <p><b>Ce colis est protégé par LibelCheck.</b></p>
      <p><b>Vous le recevez ?</b> Photographiez son ouverture : 1 minute, gratuit, sans compte. Vos photos vous protègent si le colis est vide ou l'article différent.</p>
      <p><b>Vous l'envoyez ?</b> Photographiez l'emballage pour vous protéger d'un faux litige.</p>
    </div>
    <div class="big">
      <button v-for="id in (Object.keys(PLATEFORMES) as Plateforme[])" :key="id" type="button" @click="avancer({ p: id })">{{ PLATEFORMES[id].nom }}</button>
    </div>
  </section>

  <section v-else-if="!role">
    <h1>Qui êtes-vous ?</h1>
    <p class="note">Dossier <span class="code">{{ nomDossier(code, plateforme) }}</span></p>
    <div class="big">
      <button type="button" class="choix" @click="avancer({ r: 'acheteur' })"><b>Je reçois ce colis</b><small>Je photographie l'ouverture</small></button>
      <button type="button" class="choix alt" @click="avancer({ r: 'vendeur' })"><b>J'emballe ce colis</b><small>Je photographie l'emballage</small></button>
    </div>
    <p class="note">L'acheteur ne paie rien et n'a pas besoin de compte. Ses photos le protègent contre un colis vide ou un mauvais article.</p>
  </section>

  <section v-else-if="role === 'vendeur' && !articleValide">
    <h1>Ce que vous envoyez</h1>
    <p class="note">Dossier <span class="code">{{ nomDossier(code, plateforme) }}</span></p>
    <p>Ces informations figurent sur le certificat. En cas de litige, la plateforme peut comparer le poids attendu à celui enregistré par le transporteur.</p>
    <form class="article" @submit.prevent="declarer">
      <label for="intitule">Intitulé de l'annonce</label>
      <input id="intitule" v-model="intitule" type="text" maxlength="120" required placeholder="Ex. Jean Levi's 501 taille 32">
      <label for="categorie">Catégorie</label>
      <select id="categorie" v-model="categorie" required aria-describedby="devinee" @change="choisirCategorie">
        <option value="" disabled>Choisir…</option>
        <optgroup v-for="[g, cats] in parGroupe" :key="g" :label="g">
          <option v-for="[id, c] in cats" :key="id" :value="id">{{ c.nom }}</option>
        </optgroup>
      </select>
      <p v-if="devinee" id="devinee" class="note">Devinée d'après l'intitulé : changez-la si elle ne convient pas.</p>
      <label for="nombre">Nombre d'articles</label>
      <input id="nombre" v-model.number="nombre" type="number" min="1" max="50" required inputmode="numeric">
      <p v-if="attendu" class="note" aria-live="polite">Poids attendu du colis : entre {{ formatPoids(attendu[0]) }} et {{ formatPoids(attendu[1]) }}, emballage compris.</p>
      <p v-else-if="categorie" class="note" aria-live="polite">Pas de poids attendu pour cette catégorie.</p>
      <button>Continuer vers les photos</button>
    </form>
  </section>

  <template v-else-if="!resultat && camera !== 'ok'">
    <CarteCamera v-if="camera" :refusee="camera === 'refusee'" @continuer="camera = 'ok'" @annuler="precedent" />
  </template>
  <Capture v-else-if="!resultat" :code="code" :plateforme="plateforme" :role="role" :article="article ?? undefined" :manuscrit="manuscrit" @fin="fin" />
  <Resultat v-else :resultat="resultat" :sauvegarde="sauvegarde" @recommencer="recommencer" />
</template>

<style scoped>
.article{display:grid;gap:6px;max-width:480px}
.article .note{margin:0}
.assistant{position:sticky;top:0;z-index:5;background:var(--slate);margin:-4px calc(-1 * max(16px,env(safe-area-inset-right))) 8px calc(-1 * max(16px,env(safe-area-inset-left)));padding:env(safe-area-inset-top) max(8px,env(safe-area-inset-right)) 10px max(8px,env(safe-area-inset-left));margin-bottom:18px}
/* Plein écran (scanner) : l'écran perd son padding, les marges négatives feraient déborder de 16 px. */
.ecran.plein .assistant{margin-left:0;margin-right:0}
.assistant .barre{display:flex;align-items:center;justify-content:space-between}
.assistant .barre span{font-size:14px;font-weight:600;color:var(--mute)}
.nu{background:none;border:0;color:var(--navy);min-width:48px;min-height:48px;padding:0}
.progression{display:flex;gap:4px;padding:0 8px}
.progression i{flex:1;height:4px;border-radius:2px;background:#CBD5E1}
.progression i.fait{background:var(--cyan)}
.progression i.courant{background:var(--navy)}
.saisie-code{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px 10px;align-items:center;margin:16px 0}
.saisie-code label{grid-column:1/-1;font-weight:700;color:var(--navy)}
.sans-qr{margin-top:20px;background:#fff;border:1px solid var(--rule);border-radius:18px;padding:16px}
.choix{flex-direction:column;align-items:flex-start;gap:0;text-align:left;padding:14px 18px}
.choix b{font-size:19px}
.choix small{font-size:14px;font-weight:500}
.sans-qr p{margin:0 0 10px}
.sans-qr button{width:100%}
.protege{background:#fff;border:1px solid var(--rule);border-radius:18px;padding:12px 16px;margin:12px 0 16px}
.protege p{margin:.3em 0}
.article label{font-weight:700;color:var(--navy);margin-top:8px}
.article input,.article select{font:17px system-ui,sans-serif;letter-spacing:normal;text-transform:none;width:auto;padding:12px;border:2px solid var(--rule);border-radius:10px;background:#fff;color:var(--ink)}
.article input:focus,.article select:focus{outline:3px solid var(--coral);outline-offset:1px}
.article #nombre{max-width:120px}
.article button{margin-top:12px}
</style>
