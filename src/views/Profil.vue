<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import Icone from '../components/Icone.vue'
import { lister } from '../lib/galerie'
import { aUneBalance, initiales, prenom } from '../lib/profil'
import { VERSION } from '../lib/version'

const nbDossiers = ref<number | null>(null)
onMounted(() => lister().then(l => (nbDossiers.value = l.length), () => {}))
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
</style>
