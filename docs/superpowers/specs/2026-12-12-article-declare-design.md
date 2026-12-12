# Article déclaré et poids attendu

**Pourquoi.** Contre le « colis reçu vide » et le « colis envoyé vide », le seul chiffre que personne ne contrôle est le poids enregistré par le transporteur. La plateforme le demande en cas de litige. Les vendeurs ne pèseront pas leurs colis, donc le certificat doit dire **quel poids attendre** pour l'article déclaré.

**Objectif.**
- Côté vendeur, une étape « Ce que vous envoyez », placée entre « Qui êtes-vous ? » et les photos. Elle demande l'intitulé (texte libre), la catégorie (dans une liste) et le nombre d'articles (pour les lots).
- Une fourchette de poids attendue, emballage compris, est calculée depuis une table interne et figée dans le certificat.
- Un encadré « Article déclaré » dans le PDF. La page « Vérifier » l'affiche aussi.
- L'en-tête du certificat est signé : dossier, plateforme, côté et article.

**Hors périmètre.**
- La pesée obligatoire (la photo de balance reste facultative).
- Les API produit par code-barres, car la plupart des vêtements d'occasion n'en ont pas.
- La photo « Détail unique ».

**À éviter.**
- Un article déclaré modifiable après coup sans que « Vérifier » le voie.
- Une fourchette présentée comme une mesure.

**Approches envisagées.**
1. Une table de poids par catégorie, écrite par nous. **C'est le choix retenu** : simple et hors ligne.
2. Une API par code-barres, avec une couverture quasi nulle en seconde main.
3. Deviner le poids à partir de l'intitulé, ce qui n'est pas fiable.

**Choix de réalisation.**
- `lib/poids.ts` contient `CATEGORIES` (id → nom et fourchette en grammes, valeurs provisoires) et `EMBALLAGE` (30 à 400 g). On y trouve aussi :
  - `poidsAttendu(categorie, nombre)`, qui renvoie `[min, max]` ou `null` pour « Autre / lot mixte » ;
  - `formatPoids(g)`.
- Le certificat reçoit un champ `article?: { intitule, categorie, nombre, poids_attendu_g }`. La fourchette est figée au moment de la prise, pour que changer la table plus tard ne modifie pas les anciens dossiers.
- En-tête signé : `h0 = sha256(JSON([alea, dossier, plateforme, role, article ?? null]))`, avec `alea` aléatoire stocké dans le certificat. `verifyChain` le recalcule quand `alea` est présent. Les anciens certificats, sans `alea`, sont vérifiés comme avant.

**Plan.**
1. Écrire `poids.ts` et `enteteHash` dans `preuve.ts`, puis les tester.
2. Ajouter l'étape à `Dossier.vue` et passer l'article en prop à `Capture.vue`, qui calcule `h0`.
3. Ajouter l'encadré du PDF et la ligne dans « Vérifier ».
4. Lancer la vérification des types, les tests et le build, puis faire le parcours dans le navigateur.
