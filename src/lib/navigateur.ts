// Briques qui ont besoin du navigateur : clé d'installation (IndexedDB) et lecture de QR.
import jsQR from 'jsqr'
import { codeFromText, sha256Hex } from './preuve'
import { ouvrirBase, req } from './base'

export interface CleInstallation { keys: CryptoKeyPair; ephemere: boolean }

/**
 * Clé d'installation : la partie privée ne peut pas sortir du navigateur (extractable: false).
 * Elle reste dans IndexedDB d'un dossier à l'autre ; sans IndexedDB (navigation privée), clé jetable.
 */
export async function cleInstallation(): Promise<CleInstallation> {
  const gen = () => crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign', 'verify'])
  try {
    const db = await ouvrirBase()
    let keys = await req<CryptoKeyPair | undefined>(db.transaction('cles').objectStore('cles').get('installation'))
    if (!keys) {
      keys = await gen()
      const t = db.transaction('cles', 'readwrite').objectStore('cles')
      await Promise.all([req(t.put(keys, 'installation')), req(t.put(new Date().toISOString(), 'installation-date'))])
    }
    return { keys, ephemere: false }
  } catch {
    return { keys: await gen(), ephemere: true }
  }
}

/** Pour le profil : empreinte de la clé publique (la même que sur les certificats), date de création si connue (clés depuis la 0.11.0). */
export async function infoCle(): Promise<{ empreinte: string; cree: string | null; ephemere: boolean; protegee: boolean }> {
  const k = await cleInstallation()
  const empreinte = (await sha256Hex(new Blob([await crypto.subtle.exportKey('spki', k.keys.publicKey)]))).slice(0, 16)
  const cree = k.ephemere ? null : await ouvrirBase().then(db => req<string | undefined>(db.transaction('cles').objectStore('cles').get('installation-date'))).catch(() => undefined)
  return { empreinte, cree: cree ?? null, ephemere: k.ephemere, protegee: await navigator.storage?.persisted?.().catch(() => false) ?? false }
}

/** Demande au navigateur de ne pas effacer nos données (Safari efface après 7 jours sans visite). */
export const stockagePersistant = () => navigator.storage?.persist?.().catch(() => false) ?? Promise.resolve(false)

// BarcodeDetector n'est pas encore dans les types DOM de TypeScript.
interface Detecteur { detect(src: CanvasImageSource): Promise<{ rawValue: string }[]> }
declare const BarcodeDetector: { new (o: { formats: string[] }): Detecteur } | undefined
let detector: Detecteur | null = typeof BarcodeDetector === 'function' ? new BarcodeDetector({ formats: ['qr_code'] }) : null

/** Codes LibelCheck lus sur une image (réduite à 1024 px de large pour aller vite). */
export async function lireQR(src: HTMLCanvasElement): Promise<string[]> {
  const w = Math.min(1024, src.width), h = Math.round(src.height * w / src.width)
  const c = document.createElement('canvas')
  c.width = w; c.height = h
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(src, 0, 0, w, h)
  let texts: string[] = []
  try {
    // Certains navigateurs ont BarcodeDetector sans le QR : on bascule alors sur jsQR (cas de Safari iOS).
    if (detector) {
      // detect() peut ne jamais répondre (déclencheur resté bloqué en test) : passé 2 s, on bascule sur jsQR pour de bon.
      const delai = new Promise<null>(ok => setTimeout(() => ok(null), 2000))
      const lus = await Promise.race([detector.detect(c).catch(() => null), delai])
      if (lus) texts = lus.map(b => b.rawValue)
      else detector = null
    }
    if (!detector) { const r = jsQR(ctx.getImageData(0, 0, w, h).data, w, h); if (r) texts = [r.data] }
  } catch { /* image illisible : la photo est gardée sans QR */ }
  return texts.map(codeFromText).filter((c): c is string => !!c)
}

/** Ce que la capture remet à l'écran de résultat : le certificat et les fichiers JPEG. */
export interface ResultatCapture {
  cert: import('./preuve').Certificat
  fichiers: { blob: Blob; url: string }[]
}

// Avant d'ouvrir la caméra : une carte explique pourquoi (une seule fois), ou dit comment la réactiver si elle est refusée.
export type EtatCamera = 'ok' | 'expliquer' | 'refusee'
const CAMERA_EXPLIQUEE = 'libelcheck-camera-expliquee'
export async function etatCamera(): Promise<EtatCamera> {
  // 'camera' manque à Firefox (query rejette) : on s'en remet alors au seul souvenir de la carte.
  const etat = await navigator.permissions?.query({ name: 'camera' as PermissionName }).then(p => p.state, () => null)
  if (etat === 'granted') return 'ok'
  if (etat === 'denied') return 'refusee'
  return localStorage.getItem(CAMERA_EXPLIQUEE) ? 'ok' : 'expliquer'
}
export const cameraExpliquee = () => localStorage.setItem(CAMERA_EXPLIQUEE, '1')
