// Invitation à installer l'application. Chrome et Android envoient « beforeinstallprompt » tôt, souvent
// avant l'affichage de l'accueil : on l'écoute dès le chargement (importé par main.ts) et on le garde.
import { shallowRef } from 'vue'

interface InvitationInstallation extends Event { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

export const invitation = shallowRef<InvitationInstallation | null>(null)
addEventListener('beforeinstallprompt', e => { e.preventDefault(); invitation.value = e as InvitationInstallation })
addEventListener('appinstalled', () => (invitation.value = null))

export const dejaInstallee = () =>
  matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
