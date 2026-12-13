# Allure d'application

**Pourquoi.** L'utilisateur trouvait que la PWA « ressemble trop à un site web ». Il a validé une maquette de 4 écrans le 2026-12-13.

**Choix retenus**

- **Cadre.**
  - Fond ardoise et cartes blanches arrondies.
  - Barre d'onglets fixe en bas : Accueil, Dossiers, Vérifier, QR.
  - Un retour « ‹ » en haut, et le titre en grand dans la page.
  - Les deux barres disparaissent quand la caméra est en plein écran (`pleinEcran`).
- **Accueil.**
  - En-tête marine avec le logo, la phrase et la pastille « Prototype ».
  - Deux tuiles : Je vends (cyan), Je reçois (blanche).
  - Les 3 derniers dossiers.
  - « Comment ça marche » plus bas.
- **Scan.** En plein écran avec un viseur cyan et un seul bouton de secours, « Taper le code écrit ».
  - Il s'ouvre tout seul pour « Je reçois ».
- **Prise.** En plein écran, façon appareil photo :
  - en haut, ✕, le code, « Photo n/N » et une barre de progression ;
  - la consigne dans un cadre ;
  - des pastilles sur l'image : QR lu, temps écoulé ;
  - un rond de déclenchement au centre, la dernière photo à gauche, le bouton caméra à droite ;
  - le rappel des 90 s apparaît seulement au-delà de 60 s.
- **Résultat.**
  - Une carte avec le verdict.
  - Un grand bouton d'envoi du PDF.
  - Les photos en grille de 3 et le poids dans une carte.
  - Un bouton « Terminé ».

**Corrections de la revue UX intégrées**
- « Réessayer » quand la caméra est refusée.
- Le texte acheteur et vendeur n'est montré que si le rôle n'est pas déjà connu.
- Le rôle acheteur est mis en avant quand on arrive par un QR.
- « Retour » et « Refaire » ne reposent plus une question déjà répondue.
- Une confirmation avant de quitter, si le dossier n'est pas rangé et que le PDF n'a pas été gardé.
- « Plus tard » revient au bout de 7 jours.
- Plus de flash au toucher ni de rebond de page.

**Reporté**
- Les étapes du dossier dans l'adresse, pour que le retour du téléphone revienne à l'étape précédente.
- Les transitions animées entre écrans.
