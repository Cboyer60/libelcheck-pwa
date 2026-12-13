<script setup lang="ts">
import { computed, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { codeFromText, newCode, nomDossier, plateformeDuTexte, PLATEFORMES, type Article, type Plateforme, type Role } from '../lib/preuve'
import { CATEGORIES, devinerCategorie, formatPoids, GROUPES, poidsAttendu } from '../lib/poids'
import Capture from '../components/Capture.vue'
import ScannerQR from '../components/ScannerQR.vue'
import SurTelephone from '../components/SurTelephone.vue'
import { surOrdinateur } from '../lib/installation'
import type { ResultatCapture } from '../lib/navigateur'
import Resultat from '../components/Resultat.vue'
import { enregistrer } from '../lib/galerie'

const route = useRoute(), router = useRouter()
const code = computed(() => codeFromText(route.params.code))
// ?m=1 : code tapé ou créé ici, donc écrit à la main sur le colis (pas de QR à lire sur les photos).
const manuscrit = computed(() => route.query.m === '1')
// ?r=vendeur ou ?r=acheteur : choix fait sur l'accueil (« Je vends » / « Je reçois »), gardé jusqu'au dossier.
const roleDemande = (): Role | null => (route.query.r === 'vendeur' || route.query.r === 'acheteur' ? route.query.r : null)
const ordinateur = surOrdinateur()
const saisie = ref(''), erreur = ref(false)
// « Je reçois » depuis l'accueil : le scanner s'ouvre tout de suite, la saisie reste en secours.
const scanner = ref(!code.value && roleDemande() === 'acheteur')
const plateforme = ref<Plateforme | null>(null)
const role = ref<Role | null>(roleDemande())
const resultat = shallowRef<ResultatCapture | null>(null)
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
}

// Autre dossier : on repart de zéro (synchrone, pour que ouvrir() puisse ensuite poser la plateforme tapée)
watch(code, () => { plateforme.value = null; role.value = roleDemande(); resultat.value = null; article.value = null; intitule.value = ''; categorie.value = ''; nombre.value = 1; devinee.value = choixManuel.value = false }, { flush: 'sync' })

async function ouvrir() {
  const c = codeFromText(saisie.value)
  erreur.value = !c
  if (!c) return
  await router.replace({ path: '/d/' + c, query: { ...route.query, m: '1' } })
  plateforme.value = plateformeDuTexte(saisie.value)
}
// QR lu dans l'application : code imprimé, donc pas de mode « code écrit ».
const scanne = (c: string) => { scanner.value = false; router.replace({ path: '/d/' + c, query: { ...route.query, m: undefined } }) }
const creerCode = () => router.push({ path: '/d/' + newCode(), query: { ...route.query, m: '1' } })
// Refaire : même rôle, même article ; le dossier déjà pris reste dans « Mes dossiers ».
function recommencer() { if (confirm('Refaire toutes les photos ? Le dossier déjà pris reste dans « Mes dossiers ».')) resultat.value = null }
// Rangée dans la galerie dès la fin : un onglet fermé ne perd plus la prise. Un échec ne bloque pas le résultat.
function fin(r: ResultatCapture) {
  resultat.value = r
  sauvegarde.value = null
  enregistrer(r.cert, r.fichiers.map(f => f.blob)).then(() => (sauvegarde.value = 'ok'), () => (sauvegarde.value = 'echec'))
}
</script>

<template>
  <SurTelephone v-if="ordinateur" />
  <section v-else-if="!code">
    <h1>{{ roleDemande() === 'acheteur' ? 'Je reçois un colis' : roleDemande() === 'vendeur' ? "J'envoie un colis" : 'Photographier un colis' }}</h1>
    <p v-if="roleDemande() === 'acheteur'">Scannez le QR LibelCheck collé sur le colis, ou tapez le code écrit dessus.</p>
    <p v-else>Scannez le QR LibelCheck que vous allez coller sur la fermeture, ou tapez son code.</p>
    <ScannerQR v-if="scanner" :titre="roleDemande() === 'acheteur' ? 'Je reçois un colis' : 'Scanner le QR du colis'" @code="scanne" @fermer="scanner = false" />
    <div class="big"><button type="button" @click="scanner = true">Scanner le QR du colis</button></div>
    <form class="row" @submit.prevent="ouvrir">
      <label for="code">Code du colis</label>
      <input id="code" v-model="saisie" type="text" maxlength="10" autocomplete="off" autocapitalize="characters" spellcheck="false">
      <button>Ouvrir</button>
    </form>
    <p v-if="erreur" class="warn" role="alert">Code invalide : 6 caractères (ex. K7MX4P ou VIN-K7MX4P), sans 0, O, 1, I ni L.</p>
    <div v-if="roleDemande() !== 'acheteur'" class="sans-qr">
      <p><b>Vous envoyez un colis sans QR imprimé ?</b> Créez un code : vous l'écrirez au feutre, en gros, sur la fermeture du colis. L'acheteur le tapera ici à la réception.</p>
      <button type="button" class="alt" @click="creerCode">Créer un code</button>
    </div>
  </section>

  <section v-else-if="!plateforme">
    <h1>Dossier <span class="code">{{ code }}</span></h1>
    <div v-if="!roleDemande()" class="protege">
      <p><b>Ce colis est protégé par LibelCheck.</b></p>
      <p><b>Vous le recevez ?</b> Photographiez son ouverture : 1 minute, gratuit, sans compte. Vos photos vous protègent si le colis est vide ou l'article différent.</p>
      <p><b>Vous l'envoyez ?</b> Photographiez l'emballage pour vous protéger d'un faux litige.</p>
    </div>
    <p>Pour commencer : sur quelle plateforme a eu lieu la vente ?</p>
    <div class="big">
      <button v-for="id in (Object.keys(PLATEFORMES) as Plateforme[])" :key="id" type="button" @click="plateforme = id">{{ PLATEFORMES[id].nom }}</button>
    </div>
  </section>

  <section v-else-if="!role">
    <h1>Dossier <span class="code">{{ nomDossier(code, plateforme) }}</span></h1>
    <button type="button" class="lien" @click="plateforme = null">‹ Changer de plateforme</button>
    <p>Qui êtes-vous ?</p>
    <div class="big">
      <button type="button" class="choix" @click="role = 'acheteur'"><b>Je reçois ce colis</b><small>Je photographie l'ouverture</small></button>
      <button type="button" class="choix alt" @click="role = 'vendeur'"><b>J'emballe ce colis</b><small>Je photographie l'emballage</small></button>
    </div>
    <p class="note">L'acheteur ne paie rien et n'a pas besoin de compte. Ses photos le protègent contre un colis vide ou un mauvais article.</p>
  </section>

  <section v-else-if="role === 'vendeur' && !article">
    <h1>Ce que vous envoyez</h1>
    <button type="button" class="lien" @click="roleDemande() ? (plateforme = null) : (role = null)">‹ Retour</button>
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

  <Capture v-else-if="!resultat" :code="code" :plateforme="plateforme" :role="role" :article="article ?? undefined" :manuscrit="manuscrit" @fin="fin" />
  <Resultat v-else :resultat="resultat" :sauvegarde="sauvegarde" @recommencer="recommencer" />
</template>

<style scoped>
.article{display:grid;gap:6px;max-width:480px}
.article .note{margin:0}
.sans-qr{margin-top:20px;background:#fff;border:1px solid var(--rule);border-radius:18px;padding:16px}
.choix{flex-direction:column;align-items:flex-start;gap:0;text-align:left;padding:14px 18px}
.choix b{font-size:19px}
.choix small{font-size:14px;font-weight:500}
.sans-qr p{margin:0 0 10px}
.protege{background:#fff;border:1px solid var(--rule);border-radius:18px;padding:12px 16px;margin:12px 0 16px}
.protege p{margin:.3em 0}
.article label{font-weight:700;color:var(--navy);margin-top:8px}
.article input,.article select{font:17px system-ui,sans-serif;letter-spacing:normal;text-transform:none;width:auto;padding:12px;border:2px solid var(--rule);border-radius:10px;background:#fff;color:var(--ink)}
.article input:focus,.article select:focus{outline:3px solid var(--coral);outline-offset:1px}
.article #nombre{max-width:120px}
.article button{margin-top:12px}
</style>
