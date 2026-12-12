<script setup lang="ts">
import Installer from '../components/Installer.vue'
</script>

<template>
  <p class="proto">Prototype de test : rien n'est envoyé sur un serveur, et le certificat ne vaut pas encore preuve (heures données par le téléphone, sans tiers).</p>
  <h1>La preuve de ce qu'il y avait dans le colis</h1>
  <p class="lead">Colis vide, article échangé, « pas reçu comme ça » : photographiez l'emballage avant l'envoi et l'ouverture à la réception. En cas de litige, vous avez un certificat PDF à joindre, avec des photos impossibles à retoucher sans que ça se voie.</p>
  <Installer />
  <nav class="cards">
    <RouterLink :to="{ path: '/d', query: { r: 'vendeur' } }"><b>Je vends</b><span>Photographier l'emballage de mon colis, avec ou sans QR imprimé</span></RouterLink>
    <RouterLink :to="{ path: '/d', query: { r: 'acheteur' } }"><b>Je reçois un colis</b><span>Scanner le QR du colis, ou taper le code écrit dessus, puis photographier l'ouverture</span></RouterLink>
    <RouterLink to="/verifier"><b>Je vérifie un dossier</b><span>Pour l'acheteur ou la plateforme : contrôler un certificat PDF</span></RouterLink>
  </nav>
  <h2>Comment ça marche</h2>
  <ol class="etapes">
    <li>Le vendeur colle un QR LibelCheck sur la fermeture, ou y écrit un code, puis photographie l'emballage.</li>
    <li>L'acheteur scanne le même QR, ou tape le code, et photographie l'ouverture.</li>
    <li>Chacun obtient un certificat PDF : les photos, leur heure et leur ordre, signés par son téléphone.</li>
  </ol>
  <p class="liens"><RouterLink to="/planche">Imprimer une planche de QR</RouterLink> · <RouterLink to="/dossiers">Mes dossiers</RouterLink></p>
</template>

<style scoped>
.proto{background:#FEF3C7;color:var(--warn);font-size:14px;font-weight:600;border-radius:10px;padding:8px 12px;margin:0 0 12px}
.lead{font-size:18px}
.etapes{padding-left:1.3em}
.etapes li{margin:.4em 0}
.liens a{display:inline-flex;align-items:center;min-height:44px;font-weight:600}
</style>
