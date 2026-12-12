# Lot B d'ergonomie (revue UX)

**Pourquoi.** La revue UX a relevé cinq gênes, chacune trop grosse pour le lot A :
- le déclencheur sort de l'écran sur un petit téléphone ;
- la validation des photos arrive trop tard ;
- l'accueil ressemble à un menu de développeur ;
- sans QR imprimé, le parcours ne mène nulle part ;
- rien n'invite à installer l'application.

**Choix retenus** (calls de réalisation, validés par « lance le lot B ») :

1. **Barre de prise fixe.** Les commandes restent collées en bas de l'écran (`position: sticky`).
   - Un grand bouton « Prendre la photo » sur toute la largeur.
   - En dessous, les actions secondaires en plus petit : Passer, Reprendre, Terminer, Caméra.
   - L'aperçu vidéo descend à 50vh.
2. **Aperçu « Garder / Refaire ».** Après chaque prise :
   - la photo s'affiche en grand sur l'aperçu pendant 2,5 s, avec deux boutons, et le téléphone vibre ;
   - sans choix, la photo est gardée ;
   - « Refaire » équivaut à « Reprendre la précédente » ;
   - le message QR s'affiche en bandeau plus lisible.
3. **Code sans QR imprimé.**
   - Sur « Photographier un colis », un bouton « Pas de QR ? Créer un code » génère un code (`newCode`) et ouvre le dossier avec `?m=1`, ce qui veut dire code écrit à la main. Un code tapé à la main ouvre aussi le dossier en `?m=1`.
   - Dans ce cas, l'étape QR devient une étape « code écrit sur la fermeture » sans lecture de QR (`etapesPour(role, manuscrit)`). La conformité ne pénalise donc pas un QR absent.
   - Le texte de l'étape est signé dans la chaîne, ce qui rend la différence visible dans le certificat.
   - Le code à écrire est affiché en grand.
4. **Nouvel accueil.**
   - En tête : un bénéfice en une phrase et l'avertissement « prototype » en bandeau.
   - Trois entrées : Je vends, Je reçois, Je vérifie.
   - En liens secondaires : imprimer des QR et Mes dossiers.
5. **Invitation à installer.** Sur l'accueil seulement, et refermable (mémorisée dans localStorage).
   - Android ou Chrome : un bouton qui appelle `beforeinstallprompt`.
   - iPhone dans Safari : les instructions « Partager → Sur l'écran d'accueil ».
   - Rien si l'application est déjà installée.
   - « Mes dossiers » précise que les dossiers sont liés au navigateur ou à l'application qui les a pris.

**Hors périmètre.** Un scanner de QR intégré à l'application, qui permettrait de rester dans l'application installée sur iPhone. C'est un sujet à part.
