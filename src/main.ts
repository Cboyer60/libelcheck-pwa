import { createApp } from 'vue'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import Accueil from './views/Accueil.vue'
import { codeFromText } from './lib/preuve'
import { rechargerSur, versionPerimee } from './lib/version'
import './lib/installation' // écoute l'invitation à installer dès le chargement
import './style.css'

// Le QR imprimé pointe vers « …/?c=CODE » : on réécrit l'URL en « …/#/d/CODE » avant que le routeur ne la lise.
const c = codeFromText(new URLSearchParams(location.search).get('c'))
if (c) history.replaceState(null, '', location.pathname + '#/d/' + c)

const router = createRouter({
  // Historique par « # » : marche sur GitHub Pages sans réglage serveur.
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: Accueil },
    { path: '/planche', component: () => import('./views/Planche.vue') },
    { path: '/d/:code?', component: () => import('./views/Dossier.vue') },
    { path: '/verifier', component: () => import('./views/Verifier.vue') },
    { path: '/dossiers', component: () => import('./views/MesDossiers.vue') },
    { path: '/profil', component: () => import('./views/Profil.vue') },
  ],
  scrollBehavior: () => ({ top: 0 }),
})

// Écran demandé alors qu'une nouvelle version a été publiée : on recharge directement dessus.
router.onError((e, to) => { if (versionPerimee(e)) rechargerSur(to.fullPath) })

createApp(App).use(router).mount('#app')
