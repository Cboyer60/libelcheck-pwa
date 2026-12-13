<script setup lang="ts">
// Les photos se prennent au téléphone : sur ordinateur, on donne un QR qui rouvre ce même écran sur le téléphone.
import { onMounted, ref } from 'vue'

const svg = ref('')
onMounted(async () => {
  const QRCode = (await import('qrcode')).default
  svg.value = await QRCode.toString(location.href, { type: 'svg', errorCorrectionLevel: 'M', margin: 2 })
})
</script>

<template>
  <section class="sur-telephone">
    <h1>Continuez sur votre téléphone</h1>
    <p>Les photos du colis se prennent avec l'appareil photo du téléphone, pas avec l'ordinateur. Scannez ce QR avec votre téléphone : il ouvre cet écran.</p>
    <!-- SVG produit par la bibliothèque qrcode à partir de l'adresse de la page : pas de contenu externe -->
    <span v-if="svg" class="qr" v-html="svg" role="img" aria-label="QR pour ouvrir cet écran sur le téléphone"></span>
    <p class="note">Sur ordinateur, vous pouvez toujours <RouterLink to="/verifier">vérifier un dossier</RouterLink>, <RouterLink to="/planche">imprimer une planche de QR</RouterLink> ou consulter <RouterLink to="/dossiers">Mes dossiers</RouterLink>.</p>
  </section>
</template>

<style scoped>
.sur-telephone{text-align:center;max-width:520px;margin:0 auto}
.qr{display:block;width:220px;margin:20px auto}
.qr :deep(svg){width:100%;height:auto}
</style>
