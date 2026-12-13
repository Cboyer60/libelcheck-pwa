<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Icone from '../components/Icone.vue'
import { lister } from '../lib/galerie'
import { infoCle } from '../lib/navigateur'
import { aUneBalance, initiales, prenom } from '../lib/profil'
import { VERSION } from '../lib/version'

const nbDossiers = ref<number | null>(null)
const cle = ref<Awaited<ReturnType<typeof infoCle>> | null>(null)
onMounted(() => {
  lister().then(l => (nbDossiers.value = l.length), () => {})
  infoCle().then(c => (cle.value = c), () => {})
})
const groupes = (h: string) => h.toUpperCase().match(/.{1,4}/g)?.join(' ')
const jour = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { dateStyle: 'long' })
const router = useRouter()
const retour = () => (history.state?.back ? router.back() : router.push('/'))
</script>

<template>
  <div class="titre">
    <button type="button" class="nu" aria-label="Retour" @click="retour"><Icone nom="retour" :taille="28" /></button>
    <h1>Profil</h1>
  </div>
  <div class="carte moi">
    <span class="avatar" aria-hidden="true"><span v-if="initiales">{{ initiales }}</span><Icone v-else nom="profil" :taille="24" /></span>
    <span class="champ">
      <label for="prenom">Prénom ou pseudo</label>
      <input id="prenom" v-model="prenom" type="text" maxlength="40" autocomplete="given-name" placeholder="Facultatif">
    </span>
  </div>
  <p class="note">Vos réglages restent sur ce téléphone. Le prénom sert seulement aux initiales, il n'apparaît dans aucun certificat.</p>

  <h2>Clé de signature de ce téléphone</h2>
  <div v-if="cle" class="carte cle">
    <p class="empreinte"><Icone nom="cle" :taille="24" /> <span class="hash">{{ groupes(cle.empreinte) }}</span></p>
    <p class="note">Empreinte de la clé publique, imprimée sur chaque certificat signé ici. Elle relie vos dossiers à ce téléphone.</p>
    <dl>
      <dt>Type</dt><dd>ECDSA P-256</dd>
      <dt>Clé privée</dt><dd>{{ cle.ephemere ? 'jetable' : 'non exportable' }}</dd>
      <dt>Créée le</dt><dd>{{ cle.cree ? jour(cle.cree) : 'date inconnue' }}</dd>
      <dt>Données protégées</dt><dd :class="cle.protegee ? 'ok' : 'warn'">{{ cle.protegee ? 'oui' : 'non' }}</dd>
    </dl>
    <p v-if="cle.ephemere" class="note">Navigation privée : une nouvelle clé est créée à chaque dossier.</p>
    <p v-else-if="!cle.protegee" class="note">Le navigateur peut effacer la clé et les dossiers s'il manque de place. Installer l'application sur l'écran d'accueil les protège mieux.</p>
  </div>

  <h2>Mon matériel</h2>
  <label class="carte reglage">
    <Icone nom="balance" :taille="26" />
    <span>
      <b>J'ai une balance</b>
      <small>Ajoute la photo du colis pesé, poids lisible, à la fin des photos vendeur.</small>
    </span>
    <input v-model="aUneBalance" type="checkbox" role="switch">
  </label>

  <h2>Ce téléphone</h2>
  <div class="carte">
    <p v-if="nbDossiers !== null">Dossiers rangés : {{ nbDossiers }}</p>
    <p>Version {{ VERSION }}</p>
  </div>
</template>

<style scoped>
h2{font-size:18px;margin:24px 0 8px}
.titre{display:flex;align-items:center;gap:4px;margin-left:-12px}
.titre h1{margin:8px 0}
.nu{background:none;border:0;color:var(--navy);min-width:48px;min-height:48px;padding:0}
.moi{display:flex;align-items:center;gap:14px}
.moi .avatar{flex:none;width:52px;height:52px;border-radius:50%;display:grid;place-items:center;background:var(--navy);color:#fff;font-weight:700;font-size:19px}
.champ{flex:1;display:grid;gap:4px}
.champ label{font-size:14px;color:var(--mute)}
.champ input{min-height:46px;padding:8px 12px;border:2px solid var(--rule);border-radius:12px;font:inherit;color:var(--navy);width:100%}
.reglage{display:flex;align-items:center;gap:12px;cursor:pointer}
.reglage > svg{flex:none;color:var(--cyan-ink)}
.reglage span{flex:1}
.reglage b{display:block;color:var(--navy)}
.reglage small{display:block;font-size:14px;color:var(--mute);line-height:1.35}
/* Interrupteur : une case à cocher native, redessinée. */
input[role=switch]{flex:none;appearance:none;-webkit-appearance:none;margin:0;width:52px;height:32px;border-radius:16px;background:#CBD5E1;position:relative;cursor:pointer;transition:background .15s}
input[role=switch]::after{content:'';position:absolute;left:3px;top:3px;width:26px;height:26px;border-radius:50%;background:#fff;transition:transform .15s}
input[role=switch]:checked{background:var(--cyan)}
input[role=switch]:checked::after{transform:translateX(20px)}
.carte p{margin:4px 0}
.cle .empreinte{display:flex;align-items:center;gap:10px;color:var(--cyan-ink)}
.cle .hash{font:700 18px ui-monospace,monospace;letter-spacing:.06em;color:var(--navy)}
.cle dl{grid-template-columns:auto 1fr;gap:4px 12px;margin:10px 0 0;padding:0;border:0;font-size:15px}
.cle dd{margin-bottom:0}
.cle dt{color:var(--mute)}
.cle dd{margin:0;text-align:right}
.cle dd.ok{color:var(--green-ink)}
.cle dd.warn{color:var(--warn)}
</style>
