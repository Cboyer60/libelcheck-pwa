// Certificat PDF : lisible par une personne, et vérifiable. Les photos y sont intégrées sans réencodage
// (flux DCTDecode = octets du JPEG d'origine) et le certificat technique y est joint en pièce jointe.
import { decodePDFRawStream, PDFDocument, PDFName, PDFRawStream, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import QRCode from 'qrcode'
import { formatPoids, nomCategorie } from './poids'
import { NIVEAUX, nomDossier, PLATEFORMES, type Certificat } from './preuve'

const NAVY = rgb(11 / 255, 25 / 255, 44 / 255), CYAN = rgb(0, 210 / 255, 196 / 255), GRIS = rgb(0.39, 0.45, 0.55)
const VERT = rgb(4 / 255, 120 / 255, 87 / 255), ORANGE = rgb(180 / 255, 83 / 255, 9 / 255), ROUGE = rgb(201 / 255, 60 / 255, 60 / 255)
const W = 595.28, H = 841.89, M = 40

const date = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
const heure = (iso: string) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })

/** Les polices standard ne codent que WinAnsi : tout autre caractère devient « ? » au lieu de faire échouer le PDF. */
function lisible(font: PDFFont, s: string): string {
  return [...s.replace(/[  ]/g, ' ')].map(c => { try { font.encodeText(c); return c } catch { return '?' } }).join('')
}
function lignes(font: PDFFont, s: string, taille: number, largeur: number): string[] {
  const res: string[] = []
  let l = ''
  for (const mot of lisible(font, s).split(' ')) {
    const essai = l ? l + ' ' + mot : mot
    if (l && font.widthOfTextAtSize(essai, taille) > largeur) { res.push(l); l = mot } else l = essai
  }
  return l ? [...res, l] : res
}

export async function creerPdf(cert: Certificat, photos: Uint8Array[], opts: { url: string; logo?: Uint8Array }): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const nom = nomDossier(cert.dossier, cert.plateforme)
  const titre = cert.role === 'vendeur' ? "Certificat d'emballage" : "Certificat d'ouverture"
  doc.setTitle(`LibelCheck ${nom} : ${titre.toLowerCase()}`)
  doc.setAuthor('LibelCheck')
  doc.setCreator('LibelCheck ' + cert.version)
  const f = await doc.embedFont(StandardFonts.Helvetica), fb = await doc.embedFont(StandardFonts.HelveticaBold)
  const logo = opts.logo && await doc.embedPng(opts.logo)
  const pages: PDFPage[] = []
  let page!: PDFPage, y = 0

  const texte = (s: string, x: number, taille: number, { font = f, color = NAVY, largeur = W - 2 * M - (x - M), interligne = 1.35 } = {}) => {
    for (const l of lignes(font, s, taille, largeur)) { page.drawText(l, { x, y: y - taille, size: taille, font, color }); y -= taille * interligne }
  }
  const nouvellePage = () => {
    page = doc.addPage([W, H]); pages.push(page)
    page.drawRectangle({ x: 0, y: H - 64, width: W, height: 64, color: NAVY })
    if (logo) page.drawImage(logo, { x: M, y: H - 46, width: 28 * logo.width / logo.height, height: 28 })
    else page.drawText('LibelCheck', { x: M, y: H - 40, size: 20, font: fb, color: CYAN })
    page.drawText(titre, { x: W - M - fb.widthOfTextAtSize(titre, 13), y: H - 38, size: 13, font: fb, color: rgb(1, 1, 1) })
    y = H - 64 - 28
  }

  nouvellePage()
  texte(`Dossier ${nom}`, M, 22, { font: fb })
  const vente = cert.plateforme && Object.hasOwn(PLATEFORMES, cert.plateforme) ? `Vente ${PLATEFORMES[cert.plateforme].nom} · ` : ''
  texte(`${vente}Côté ${cert.role} · ${cert.photos.length} photos prises le ${date(cert.debut)}, de ${heure(cert.debut)} à ${heure(cert.fin)}`, M, 11, { color: GRIS })
  y -= 10

  // Bandeau de conformité
  const n = cert.conformite.niveau, couleur = n === 'complet' ? VERT : n === 'partiel' ? ORANGE : ROUGE
  const { score, criteres } = cert.conformite
  // Certificats d'avant l'indice (0.10 et avant) : l'ancienne phrase par niveau.
  const phrase = score !== undefined ? `Indice de confiance : ${score}/100 · ${NIVEAUX[n]}`
    : { complet: 'Conformité complète : toutes les photos demandées, dans les temps', partiel: 'Conformité partielle : une remarque', faible: 'Conformité faible : photo ou QR manquant, ou plusieurs remarques' }[n]
  const detail = criteres ? lignes(f, criteres.map(c => `${c.nom} ${c.points}/${c.max}`).join(' · '), 9, W - 2 * M - 24) : []
  const raisons = cert.conformite.raisons.flatMap(r => lignes(f, '- ' + r, 10, W - 2 * M - 24))
  const h = 34 + detail.length * 12 + raisons.length * 13.5
  page.drawRectangle({ x: M, y: y - h, width: W - 2 * M, height: h, borderColor: couleur, borderWidth: 1.5, color: rgb(1, 1, 1) })
  page.drawRectangle({ x: M, y: y - h, width: 6, height: h, color: couleur })
  y -= 12
  texte(phrase, M + 18, 12, { font: fb, color: couleur })
  for (const d of detail) { page.drawText(d, { x: M + 18, y: y - 9, size: 9, font: f, color: GRIS }); y -= 12 }
  for (const r of raisons) { page.drawText(r, { x: M + 18, y: y - 10, size: 10, font: f, color: NAVY }); y -= 13.5 }
  y -= 22

  // Article déclaré (vendeur) : texte d'abord, cadre ensuite, car sa hauteur dépend du nombre de lignes
  if (cert.article) {
    const a = cert.article, pa = a.poids_attendu_g, haut = y
    y -= 12
    texte('Article déclaré', M + 18, 12, { font: fb })
    texte(`${a.intitule} (${a.nombre} × ${nomCategorie(a.categorie)})`, M + 18, 11)
    if (pa) {
      texte(`Poids attendu du colis : entre ${formatPoids(pa[0])} et ${formatPoids(pa[1])}, emballage compris.`, M + 18, 11, { font: fb })
      texte('Un colis nettement plus léger sur le suivi du transporteur signale un colis vide ou incomplet. Fourchette indicative selon la catégorie, pas une pesée.', M + 18, 9, { color: GRIS })
    } else texte('Pas de poids attendu pour cette catégorie.', M + 18, 9, { color: GRIS })
    y -= 6
    page.drawRectangle({ x: M, y, width: W - 2 * M, height: haut - y, borderColor: NAVY, borderWidth: 1 })
    page.drawRectangle({ x: M, y, width: 6, height: haut - y, color: NAVY })
    y -= 22
  }

  // « Comment vérifier » : mesuré d'abord, pour réserver sa place sous les photos.
  const L = W - 2 * M, Q = 74, LV = L - Q - 14, lienVerif = opts.url + '#/verifier'
  const verif: [string, number][] = [
    [`Scannez le QR ou ouvrez ${lienVerif}, puis déposez-y ce PDF.`, 10],
    [`L'empreinte de chaque photo y est recalculée : une photo retouchée, retirée ou remplacée est signalée. Les photos sont intégrées à ce PDF sans modification, et le certificat technique y est joint.`, 10],
    [`Photos signées par le téléphone ${cert.installation.empreinte}. Heures données par l'horloge du téléphone. LibelCheck atteste des photos prises et de leur ordre ; ce document n'est pas un avis juridique.`, 9],
  ]
  const pied = 6 + 14 + Math.max(Q, 12 * 1.35 + 4 + verif.reduce((s, [t, k]) => s + lignes(f, t, k, LV).length * k * 1.35, 0))

  // Photos : on essaie 1 à 5 colonnes et on garde la grille où les photos sont les plus grandes en tenant sur la page.
  // Les photos de téléphone sont en portrait : une seule rangée les montre souvent mieux que deux.
  const imgs: PDFImage[] = []
  for (const o of photos) imgs.push(await doc.embedJpg(o))
  const legendes = cert.photos.map(p => [`${p.rang}. ${p.etape}`, `${date(p.heure_tel)} à ${heure(p.heure_tel)}${p.qr === cert.dossier ? ' · QR du colis lu' : ''}`])
  const gap = 12
  const grille = (cols: number, zone: number, plafond = 260) => {
    const cw = (L - (cols - 1) * gap) / cols
    const leg = 6 + Math.max(...legendes.map(([a, b]) => lignes(fb, a, 10, cw).length * 13.5 + lignes(f, b, 9, cw).length * 12.15))
    // Case pas plus haute que la photo la plus haute à cette largeur : pas de bande grise inutile.
    const ih = Math.min(plafond, zone / Math.ceil(imgs.length / cols) - leg - 8, Math.max(...imgs.map(im => cw * im.height / im.width)))
    const aire = imgs.reduce((s, im) => s + Math.min(cw / im.width, ih / im.height) ** 2 * im.width * im.height, 0)
    return { cols, cw, ih, ch: ih + leg + 8, aire }
  }
  if (imgs.length) {
    const meilleure = Array.from({ length: Math.min(imgs.length, 5) }, (_, i) => grille(i + 1, y - pied - 40)).reduce((a, b) => (b.aire > a.aire ? b : a))
    // Trop de remarques ou de photos pour une page : deux colonnes et pages suivantes, comme avant.
    const g = meilleure.ih >= 80 ? meilleure : grille(2, Infinity, 170)
    for (let i = 0; i < imgs.length; i++) {
      const col = i % g.cols, img = imgs[i]
      if (col === 0 && y - g.ch < 40) nouvellePage()
      const x = M + col * (g.cw + gap), haut = y
      const k = Math.min(g.cw / img.width, g.ih / img.height)
      page.drawRectangle({ x, y: haut - g.ih, width: g.cw, height: g.ih, color: rgb(0.945, 0.961, 0.976) })
      page.drawImage(img, { x: x + (g.cw - img.width * k) / 2, y: haut - g.ih + (g.ih - img.height * k) / 2, width: img.width * k, height: img.height * k })
      y = haut - g.ih - 6
      texte(legendes[i][0], x, 10, { font: fb, largeur: g.cw })
      texte(legendes[i][1], x, 9, { color: GRIS, largeur: g.cw })
      y = col === g.cols - 1 || i === imgs.length - 1 ? haut - g.ch : haut
    }
  }

  // Comment vérifier
  if (y - pied < 40) nouvellePage()
  y -= 6
  page.drawLine({ start: { x: M, y }, end: { x: W - M, y }, thickness: 0.5, color: GRIS })
  y -= 14
  // QR vers la page Vérifier, en carrés vectoriels (net à l'impression), une barre par suite de modules noirs.
  const qr = QRCode.create(lienVerif, { errorCorrectionLevel: 'M' }).modules, m = Q / qr.size
  for (let r = 0; r < qr.size; r++) for (let c = 0; c < qr.size; c++) {
    if (!qr.get(r, c) || (c && qr.get(r, c - 1))) continue
    let fin = c
    while (fin + 1 < qr.size && qr.get(r, fin + 1)) fin++
    page.drawRectangle({ x: W - M - Q + c * m, y: y - (r + 1) * m, width: (fin - c + 1) * m, height: m, color: NAVY })
  }
  texte('Comment vérifier ce certificat', M, 12, { font: fb, largeur: LV })
  verif.forEach(([t, k], i) => { if (i === 2) y -= 4; texte(t, M, k, { color: k === 9 ? GRIS : NAVY, largeur: LV }) })

  pages.forEach((p, i) => p.drawText(`${nom} · page ${i + 1}/${pages.length}`, { x: M, y: 24, size: 8, font: f, color: GRIS }))
  await doc.attach(new TextEncoder().encode(JSON.stringify(cert, null, 2)), `libelcheck-${nom}-${cert.role}-certificat.json`, {
    mimeType: 'application/json', description: 'Certificat technique LibelCheck',
  })
  return doc.save()
}

/** Le certificat joint et les JPEG intégrés, ou null si ce n'est pas un certificat PDF LibelCheck. */
export async function lirePdf(octets: Uint8Array): Promise<{ cert: Certificat; images: Uint8Array[] } | null> {
  let doc: PDFDocument
  try { doc = await PDFDocument.load(octets, { updateMetadata: false }) } catch { return null }
  let cert: Certificat | null = null
  const images: Uint8Array[] = []
  for (const [, obj] of doc.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue
    const d = obj.dict
    if (d.get(PDFName.of('Type')) === PDFName.of('EmbeddedFile')) {
      try {
        const c = JSON.parse(new TextDecoder().decode(decodePDFRawStream(obj).decode()))
        if (c?.application === 'LibelCheck' && Array.isArray(c.photos)) cert = c
      } catch { /* autre pièce jointe */ }
    } else if (d.get(PDFName.of('Subtype')) === PDFName.of('Image') && d.get(PDFName.of('Filter')) === PDFName.of('DCTDecode')) {
      images.push(obj.contents)
    }
  }
  return cert && { cert, images }
}
