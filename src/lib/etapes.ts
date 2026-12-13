import type { Bornes, Etape, Role } from './preuve'

// Ordre calé sur ce que Vinted demande en litige ; Leboncoin demande les mêmes éléments.
export const ETAPES: Record<Role, Etape[]> = {
  vendeur: [
    { texte: "L'article, bien éclairé" },
    { texte: "L'intérieur du colis avec le calage" },
    { texte: 'Le colis fermé, QR LibelCheck collé sur la fermeture', qr: true },
    { texte: "Le bordereau d'envoi" },
    { texte: 'Le colis sur la balance, poids lisible', facultatif: true, balance: true },
  ],
  acheteur: [
    { texte: 'Le colis fermé, QR LibelCheck intact', qr: true },
    { texte: 'Le colis ouvert, calage visible' },
    { texte: "L'article sorti du colis" },
  ],
}

// Sans QR imprimé, le code est écrit au feutre sur la fermeture : l'étape le dit, et la lecture du QR n'est plus attendue.
// Le texte de l'étape est signé dans la chaîne : le certificat montre que le colis portait un code écrit.
const CODE_ECRIT: Record<Role, string> = {
  vendeur: 'Le colis fermé, code du colis écrit sur la fermeture',
  acheteur: 'Le colis fermé, code écrit sur la fermeture intact',
}
// La photo sur la balance n'est proposée qu'à qui a déclaré une balance dans son profil.
export const etapesPour = (role: Role, manuscrit: boolean, balance = false): Etape[] =>
  ETAPES[role].filter(e => balance || !e.balance).map(e => (manuscrit && e.qr ? { texte: CODE_ECRIT[role] } : e))

// shortcut: bornes provisoires, à calibrer en chronométrant de vrais emballages (tâche t15 du dossier).
export const BORNES: Bornes = { min: 3, max: 90 }
