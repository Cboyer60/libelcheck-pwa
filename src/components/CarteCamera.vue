<script setup lang="ts">
// Juste avant la caméra : la phrase reste neutre, elle vaut pour le prototype comme pour la version avec serveur.
import Icone from './Icone.vue'
import { cameraExpliquee } from '../lib/navigateur'

defineProps<{ refusee: boolean }>()
const emit = defineEmits<{ continuer: []; annuler: [] }>()
// iPad récent : se présente comme un Mac, mais tactile.
const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
const continuer = () => { cameraExpliquee(); emit('continuer') }
</script>

<template>
  <div class="carte-camera" role="dialog" aria-modal="true" aria-labelledby="titre-camera">
    <span class="icone" aria-hidden="true"><Icone nom="camera" :taille="40" /></span>
    <template v-if="!refusee">
      <h1 id="titre-camera">L'appareil photo</h1>
      <p>LibelCheck utilise l'appareil photo pour lire le QR et photographier le colis.</p>
      <p class="note">Votre téléphone va vous demander l'autorisation : touchez « Autoriser ».</p>
      <button type="button" @click="continuer">Continuer</button>
    </template>
    <template v-else>
      <h1 id="titre-camera">L'appareil photo est bloqué</h1>
      <p>LibelCheck en a besoin pour lire le QR et photographier le colis. Pour le réactiver :</p>
      <ol v-if="ios">
        <li>Ouvrez les <b>Réglages</b> de l'iPhone ou de l'iPad.</li>
        <li>Touchez <b>Apps</b>, puis <b>Safari</b> (selon la version : directement <b>Safari</b>).</li>
        <li>Dans <b>Appareil photo</b>, choisissez <b>Autoriser</b> ou <b>Demander</b>.</li>
      </ol>
      <ol v-else>
        <li>Touchez l'icône à gauche de l'adresse, en haut de Chrome.</li>
        <li>Touchez <b>Autorisations</b>, puis <b>Appareil photo</b>.</li>
        <li>Choisissez <b>Autoriser</b>. Appli installée : appui long sur son icône, <b>Infos sur l'appli</b>, <b>Autorisations</b>.</li>
      </ol>
      <button type="button" @click="emit('continuer')">Réessayer</button>
    </template>
    <button type="button" class="lien" @click="emit('annuler')">Retour</button>
  </div>
</template>

<style scoped>
.carte-camera{position:fixed;inset:0;z-index:20;background:var(--slate);display:flex;flex-direction:column;justify-content:center;gap:4px;overflow:auto;padding:calc(20px + env(safe-area-inset-top)) max(24px,env(safe-area-inset-right)) calc(20px + env(safe-area-inset-bottom)) max(24px,env(safe-area-inset-left))}
.carte-camera > *{width:100%;max-width:480px;margin-left:auto;margin-right:auto}
.icone{display:grid;place-items:center;width:72px;height:72px;border-radius:50%;background:var(--navy);color:var(--cyan);margin-bottom:8px}
h1{margin:8px auto}
ol{padding-left:22px;margin:4px auto 16px}
li{margin:6px 0}
button{margin-top:12px}
.lien{background:none;color:var(--navy);border:0;text-decoration:underline;margin-top:4px}
</style>
