<script setup lang="ts">
import { onMounted, ref, shallowRef } from 'vue'
import logo from '../assets/logo-fond-sombre.png'
import Icone from '../components/Icone.vue'
import Installer from '../components/Installer.vue'
import { lister, type DossierEnregistre } from '../lib/galerie'
import { nomDossier, NIVEAUX } from '../lib/preuve'
import { mettreAJour, VERSION, versionPubliee } from '../lib/version'
import { initiales } from '../lib/profil'

// Les 3 derniers dossiers, sans les photos (la liste complète est dans l'onglet Dossiers).
const derniers = shallowRef<DossierEnregistre[]>([])
onMounted(() => lister().then(l => (derniers.value = l.slice(0, 3)), () => {}))
// Le bouton de mise à jour n'apparaît que si une version plus récente est publiée.
const nouvelle = ref<string | null>(null)
onMounted(async () => (nouvelle.value = await versionPubliee()))
// Sans réseau, vider le cache laisserait l'appli sans rien à afficher.
const majMsg = ref('')
function maj() {
  if (!navigator.onLine) return void (majMsg.value = 'Pas de réseau : réessayez une fois connecté.')
  majMsg.value = 'Mise à jour…'
  mettreAJour()
}
const date = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
</script>

<template>
  <div class="hero">
    <div class="tete">
      <RouterLink to="/profil" class="avatar" aria-label="Profil">
        <span v-if="initiales">{{ initiales }}</span>
        <Icone v-else nom="profil" :taille="20" />
      </RouterLink>
      <img :src="logo" alt="LibelCheck" width="533" height="96">
    </div>
    <h1>La preuve de ce qu'il y avait dans le colis</h1>
    <span class="proto">Prototype de test</span>
  </div>

  <nav class="tuiles" aria-label="Que faites-vous ?">
    <RouterLink class="tuile vendre" :to="{ path: '/d', query: { r: 'vendeur' } }">
      <Icone nom="envoyer" :taille="30" />
      <span><b>Je vends</b><small>Photographier mon emballage</small></span>
      <Icone nom="suivant" />
    </RouterLink>
    <RouterLink class="tuile" :to="{ path: '/d', query: { r: 'acheteur' } }">
      <Icone nom="colis" :taille="30" />
      <span><b>Je reçois un colis</b><small>Scanner le QR, photographier l'ouverture</small></span>
      <Icone nom="suivant" />
    </RouterLink>
  </nav>

  <div v-if="nouvelle" class="carte maj" role="status">
    <p><b>Nouvelle version disponible</b> : {{ nouvelle }}. Vous avez la {{ VERSION }}.</p>
    <button type="button" class="plein-largeur" @click="maj">Mettre à jour l'application</button>
    <p class="note" aria-live="polite">{{ majMsg || 'Vos dossiers sont gardés.' }}</p>
  </div>

  <Installer />

  <template v-if="derniers.length">
    <h2>Derniers dossiers</h2>
    <div class="carte liste-derniers">
      <RouterLink v-for="d in derniers" :key="d.id" class="ligne" :to="{ path: '/dossiers', query: { id: d.id } }">
        <Icone :nom="d.cert.conformite.niveau === 'complet' ? 'ok' : 'attention'" :class="d.cert.conformite.niveau" />
        <span>
          <b><span class="code">{{ nomDossier(d.cert.dossier, d.cert.plateforme) }}</span> · {{ d.cert.role === 'vendeur' ? 'Vendeur' : 'Acheteur' }}</b>
          <small>{{ d.cert.article?.intitule ?? NIVEAUX[d.cert.conformite.niveau] }} · {{ date(d.cert.debut) }}</small>
        </span>
        <Icone nom="suivant" class="fleche" />
      </RouterLink>
    </div>
  </template>

  <h2>Comment ça marche</h2>
  <ol class="carte etapes">
    <li>Le vendeur colle un QR LibelCheck sur la fermeture, ou y écrit un code, puis photographie l'emballage.</li>
    <li>L'acheteur scanne le même QR et photographie l'ouverture.</li>
    <li>Chacun obtient un certificat PDF : les photos, leur heure et leur ordre, signés par son téléphone.</li>
  </ol>
  <p class="note">Prototype : rien n'est envoyé sur un serveur, et le certificat ne vaut pas encore preuve (heures données par le téléphone, sans tiers).</p>

  <p class="note version">LibelCheck {{ VERSION }}</p>
</template>

<style scoped>
.hero{background:var(--navy);color:#fff;margin:0 calc(-1 * max(16px,env(safe-area-inset-right))) 0 calc(-1 * max(16px,env(safe-area-inset-left)));padding:calc(18px + env(safe-area-inset-top)) max(20px,env(safe-area-inset-right)) 24px max(20px,env(safe-area-inset-left));border-radius:0 0 28px 28px}
.hero img{height:30px;width:auto;display:block}
.tete{display:flex;align-items:center;gap:12px}
.avatar{flex:none;width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:var(--navy-2);border:1.5px solid var(--on-navy);color:#fff;font-weight:700;font-size:15px;text-decoration:none}
.hero h1{color:#fff;font-size:26px;margin:18px 0 12px}
.proto{display:inline-block;font-size:12px;font-weight:600;background:rgba(255,255,255,.12);color:var(--on-navy);border-radius:99px;padding:3px 10px}
.tuiles{display:grid;gap:12px;margin-top:18px}
.tuile{display:flex;align-items:center;gap:14px;padding:18px 16px;border-radius:20px;background:#fff;border:1px solid var(--rule);color:var(--navy);text-decoration:none}
.tuile.vendre{background:var(--cyan);border-color:var(--cyan)}
.tuile>svg:first-child{flex:none;color:var(--cyan-ink)}
.tuile.vendre>svg:first-child{color:var(--navy)}
.tuile span{flex:1;display:grid}
.tuile b{font-size:19px;font-weight:800}
.tuile small{font-size:14px;color:var(--mute)}
.tuile.vendre small{color:var(--navy)}
.tuile:active{transform:scale(.98)}
.liste-derniers{display:grid;padding:0}
.ligne{display:flex;gap:12px;align-items:center;padding:12px 14px;border-bottom:1px solid var(--rule);text-decoration:none;color:var(--ink);min-height:56px}
.ligne>span{flex:1;min-width:0}
.ligne svg.fleche{color:#94A3B8}
.ligne:last-child{border-bottom:0}
.ligne b{display:block;font-size:15px}
.ligne small{display:block;font-size:13px;color:var(--mute);overflow-wrap:anywhere}
.ligne svg{flex:none;color:var(--warn)}
.ligne svg.complet{color:var(--green-ink)}
.etapes{margin:0;padding:14px 16px 14px 36px}
.etapes li{margin:.3em 0}
.version{text-align:center;margin-top:20px}
.maj{margin-top:16px;border:2px solid var(--cyan);background:#ECFEFF}
.maj p{margin:0 0 10px}
.maj .note{margin:10px 0 0}
</style>
