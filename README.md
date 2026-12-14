# LibelCheck

La preuve photo de ce qu'il y avait dans le colis, pour les ventes entre particuliers sur Vinted et Leboncoin.

- **Le vendeur** colle un QR LibelCheck sur la fermeture du colis (ou y écrit un code au feutre), puis photographie l'emballage dans l'ordre demandé : article, calage, colis fermé avec le QR, bordereau, et la balance s'il en a déclaré une dans son profil.
- **L'acheteur** scanne le même QR dans l'application et photographie l'ouverture : colis fermé, colis ouvert, article sorti.
- **Chacun** obtient un certificat PDF : les photos, leur heure et leur ordre, signés par son téléphone. L'onglet « Vérifier » contrôle qu'un certificat n'a pas été retouché.

C'est une application web installable (PWA), sans serveur : tout se passe sur le téléphone. Version en ligne : <https://cboyer60.github.io/libelcheck-pwa/>.

> Prototype de test : le certificat ne vaut pas encore preuve (voir [Limites](#limites-du-prototype)).

## Lancer en local

Node 24 et npm.

```bash
npm install
```

```bash
npm run dev
```

L'appli s'ouvre sur <http://localhost:5180/>. La caméra n'est accessible qu'en HTTPS ou sur `localhost` : pour essayer depuis un téléphone sur le même réseau, passez par un tunnel HTTPS ou par la version publiée. Sur un ordinateur sans écran tactile, la prise de photos est volontairement bloquée (« Continuez sur votre téléphone ») ; pour la débloquer, activez dans les outils de développement du navigateur l'émulation d'un appareil tactile, puis rechargez la page.

## Tests

### Tests unitaires (vitest)

```bash
npm test
```

Ils couvrent la logique sans navigateur, dans `src/lib/*.test.ts` : chaîne de preuve et signature, indice de confiance, codes et plateformes, étapes, catégories et poids, PDF (création puis relecture), galerie IndexedDB (avec `fake-indexeddb`), détection de version et d'appareil.

### Tests de bout en bout (Playwright)

Une seule fois, pour télécharger Chromium et WebKit :

```bash
npx playwright install chromium webkit
```

Puis :

```bash
npm run test:e2e
```

Playwright compile l'appli (`npm run build`), la sert avec `vite preview` sur le port 4173, puis joue les parcours sous quatre profils émulés : **iphone** (moteur WebKit, celui de Safari), **android** (téléphone Pixel 7) et **tablette** (Galaxy Tab S4), tous deux dans Chromium, et **ordinateur** (Chromium sans tactile, pour l'écran bloqué). Les tests sont dans `e2e/` :

| Fichier | Ce qui est vérifié |
| --- | --- |
| `parcours.spec.ts` | accueil ; vendeur (code créé, plateforme, article et catégorie devinée, 4 photos sans balance avec Garder/Refaire, indice de confiance, PDF Ouvrir/Enregistrer) ; acheteur (scanner ouvert seul, QR lu, photos, indice) ; QR imprimé `?c=` ; assistant par étapes (‹ étape précédente, ✕ quitter, onglets masqués), bouton retour du navigateur étape par étape et confirmation avant de quitter la prise ; Mes dossiers (barre « Retour à Mes dossiers ») |
| `apercu.spec.ts` | aperçu après la prise : sans alerte, compte à rebours et photo gardée seule au bout de 5 s ; avec alerte (QR non lu, écart < 3 s), pas de validation automatique ; vignette « Revoir la dernière photo » (Fermer, Refaire) |
| `camera.spec.ts` | carte « L'appareil photo » avant la première caméra : Continuer (plus jamais ensuite), Retour (scanner et étape photos), autorisation refusée (consignes, Réessayer). Les autres fichiers la marquent comme déjà vue via `fausseCamera` |
| `profil.spec.ts` | rond « Profil » de l'accueil (initiales du prénom), retour ; interrupteur balance : 5e photo vendeur avec « Passer » ; suppression d'un dossier en tapant son code ; carte « Clé de signature », même empreinte que sur le certificat |
| `indice.spec.ts` | QR d'un autre dossier : lien avec le colis à 0, indice plafonné à 49 |
| `verifier.spec.ts` | certificat PDF et JSON produits par l'appli : intacts acceptés, modifiés refusés ; indice recalculé, score retouché dans le JSON signalé |
| `application.spec.ts` | bannière « Nouvelle version disponible » selon `version.json` ; manifeste, service worker, accueil rechargé hors ligne |
| `ordinateur.spec.ts` | prise bloquée et installation non proposée sans écran tactile |

La caméra est simulée : un script injecté remplace `getUserMedia` par le flux d'un canvas, qui montre au besoin le QR d'un colis. Sur iPhone, le QR est lu par jsQR comme dans Safari iOS ; sur Android, par `BarcodeDetector`. Le WebKit de Playwright refuse d'enregistrer des images dans IndexedDB, comme Safari en navigation privée : sur iPhone, les tests vérifient donc le message « Non rangé sur ce téléphone » et sautent les deux tests qui relisent la galerie (Mes dossiers, certificat JSON). En cas d'échec, `npx playwright show-trace test-results/…/trace.zip` rejoue le test pas à pas.

Ce que ces tests ne couvrent pas : de vrais téléphones (le profil iphone est le moteur WebKit sur Mac, pas Safari iOS ; android est Chromium de bureau, pas Chrome Android), une vraie caméra (mise au point, reflets, lumière), la galerie sur iPhone, l'installation sur l'écran d'accueil, le menu Partager du téléphone, la mise en veille pendant la prise. Les simulateurs iOS et l'émulateur Android restent nécessaires pour ces points.

## Compiler

```bash
npm run build
```

Vérifie les types (`vue-tsc`), puis produit `dist/` : l'appli, le service worker, le manifeste et `version.json`. `npm run preview` sert ce dossier en local.

## Déploiement

Chaque fusion sur `main` déclenche `.github/workflows/pages.yml` : installation, tests unitaires, compilation, puis publication de `dist/` sur GitHub Pages (réglage du dépôt : Pages, Source = GitHub Actions). Si un test échoue, rien n'est publié.

Chaque pull request lance aussi `.github/workflows/tests.yml` : tests unitaires et tests de bout en bout, sans rien publier. En cas d'échec, les traces Playwright sont jointes à l'exécution.

L'appli utilise des chemins relatifs (`base: './'`) et un routeur par `#` : le même build marche dans le sous-dossier de GitHub Pages comme à la racine d'un domaine, sans réglage serveur. `public/d.html` renvoie vers l'appli les QR imprimés avec l'ancien prototype.

### Publier une nouvelle version

1. Changez `version` dans `package.json` (par exemple `0.7.0` → `0.8.0`).
2. Fusionnez sur `main`.

Le numéro affiché en bas de l'accueil est cette version suivie du commit compilé, par exemple `0.8.0 (884c7a0)`. Le build publie aussi `version.json` avec la même valeur, hors du cache du service worker. Une appli déjà ouverte le relit au démarrage : si le commit publié diffère du sien, l'accueil affiche « Nouvelle version disponible » et un bouton qui vide le cache de LibelCheck puis recharge ; les dossiers sont gardés. Le service worker (`registerType: 'autoUpdate'`) se met aussi à jour tout seul au chargement suivant.

## Architecture

```
src/
  main.ts          routeur (#), réécriture de ?c=CODE en #/d/CODE
  App.vue          onglets Accueil / Dossiers / Vérifier / QR, masqués pendant un dossier
  views/
    Accueil.vue    rond Profil, tuiles Je vends / Je reçois, derniers dossiers, mise à jour
    Dossier.vue    parcours d'un dossier, en assistant « Étape n sur N » : code, vente (?p= plateforme, ?r= rôle), article (?a=1), prise, résultat
    MesDossiers.vue  galerie des dossiers pris sur ce téléphone (?id= pour en ouvrir un), suppression par code tapé
    Profil.vue     prénom (initiales) et « J'ai une balance », gardés sur le téléphone
    Verifier.vue   contrôle d'un certificat PDF ou JSON et des photos jointes
    Planche.vue    planche de 12 QR à imprimer
  components/
    Capture.vue    caméra, étapes, chaîne signée, aperçu Garder (auto 5 s)/Refaire, vignette pour revoir
    ScannerQR.vue  lecture du QR du colis dans l'appli
    CarteCamera.vue  explication avant la première caméra, consignes si elle est bloquée
    Resultat.vue   indice de confiance (jauge, critères), photos, PDF à ouvrir, partager ou enregistrer
    SurTelephone.vue  écran « Continuez sur votre téléphone » (ordinateur)
    Installer.vue  invitation à installer l'appli
  lib/             logique sans interface, testée par vitest
    preuve.ts      codes, plateformes, hash, chaîne, signature, vérification, indice de confiance
    etapes.ts      étapes de prise par rôle, bornes de temps entre photos
    poids.ts       catégories, catégorie devinée d'après l'intitulé, poids attendu du colis
    pdf.ts         création et relecture du certificat PDF (pdf-lib)
    navigateur.ts  clé d'installation (IndexedDB), lecture de QR (BarcodeDetector ou jsQR), état de l'autorisation caméra
    profil.ts      réglages du profil (prénom, balance) gardés dans localStorage
    galerie.ts     dossiers rangés dans IndexedDB ; base.ts ouvre la base
    version.ts     version affichée, version publiée, mise à jour
    installation.ts  ordinateur ou téléphone, appli installée, invitation à installer
e2e/               tests Playwright
docs/superpowers/  notes de conception de chaque évolution (specs/) et plans
```

## Modèle de preuve

Chaque côté (vendeur, acheteur) produit son propre certificat ; les deux se rejoignent par le code du dossier.

1. **Clé d'installation.** Au premier usage, le navigateur crée une paire de clés ECDSA P-256 non extractible, gardée dans IndexedDB : la clé privée ne peut pas sortir du téléphone. Le certificat contient la clé publique.
2. **En-tête signé (H0).** H0 est le SHA-256 d'un aléa, du dossier, de la plateforme, du rôle et de l'article déclaré. Changer l'un d'eux après coup casse la chaîne.
3. **Chaîne de photos.** Chaque maillon est le SHA-256 du maillon précédent, de l'empreinte du JPEG, de l'heure du téléphone, du chrono depuis l'ouverture du dossier, du rang, de l'étape et du QR lu. Chaque maillon est signé. Retirer, modifier ou déplacer une photo casse les maillons suivants.
4. **Indice de confiance.** Sur 100, indicatif, jamais bloquant : photos demandées 30, lien avec le colis (QR) 25, rythme des photos (3 à 90 s) 20, cohérence entre l'horloge du téléphone et le chrono 15, appareil et clé 10. Il est plafonné à 49 si une photo obligatoire manque ou si le QR est celui d'un autre dossier. Confiance élevée à partir de 85, moyenne à partir de 60, faible en dessous. L'indice n'est pas signé : « Vérifier » le recalcule à partir des photos signées.
5. **Certificat PDF.** Les JPEG y sont intégrés octet pour octet et le certificat technique (JSON) y est joint. « Vérifier » recalcule la chaîne, contrôle les signatures et compare les empreintes des photos.

Le détail de chaque choix est dans `docs/superpowers/specs/`.

## Limites du prototype

- **Pas de tiers de confiance.** Les heures viennent du téléphone et l'aléa de H0 est tiré sur place : un utilisateur qui règle l'heure de son téléphone peut antidater un dossier (le chrono limite seulement les incohérences internes). En production, un serveur fournirait l'aléa signé et horodaté au scan du QR.
- **Clé liée au navigateur.** Effacer les données du site, désinstaller l'appli ou passer en navigation privée change la clé. Sur iPhone, Safari et l'appli installée ont des stockages séparés, et Safari peut tout effacer après 7 jours sans visite si le stockage persistant est refusé.
- **Une photo prouve ce qu'elle montre**, pas plus : rien n'empêche de photographier un autre colis que celui expédié. Le QR collé sur la fermeture et le poids attendu limitent ce risque sans l'écarter.
- **Bornes de temps provisoires** (3 à 90 s), à calibrer sur de vrais emballages.
- **Rien n'est envoyé** : chaque côté garde son certificat et le transmet lui-même en cas de litige.
