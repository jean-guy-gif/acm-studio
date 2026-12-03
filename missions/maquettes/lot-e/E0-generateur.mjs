// Lot E, E0 (demande de Jean-Guy du 03/12) — maquette courte : « Offre faite hors d'ACM », sur la
// fiche d'un acquéreur (le bien, le prix, la date, la réponse du vendeur), pour que sa fiche passe
// « Sous offre » et que le dossier vendeur atteigne « Offre acceptée ». Aucun document produit,
// aucun texte juridique. Dessinée dans le style des maquettes du lot C (même socle, mêmes couleurs) ;
// les noms sont ceux de la démo (M. et Mme Rossi, le mandat de M. et Mme Delmas à Antibes), les prix
// et les dates inventés, plausibles.
//
//   node missions/maquettes/lot-e/E0-generateur.mjs --png
//
// Écrit E0-offre-hors-acm.html et .png à côté de ce fichier.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const FONTS = pathToFileURL(join(here, '../../../src/features/branding/fonts')).href;

const note = (html) => `<div class="note">${html}</div>`;
const check = '<span class="dot ok">✓</span>';
const now = '<span class="dot now"></span>';
const later = '<span class="dot later"></span>';
const stepCard = (state, title, sub) =>
  `<div class="stepc ${state}">${state === 'ok' ? check : state === 'now' ? now : later}<div><b>${title}</b><span>${sub}</span></div></div>`;

// --- La fiche acquéreur, avant : la prochaine étape porte le lien ---------------------------------

const buyerHead = (pill, pillClass) => `
<div class="back">← Acquéreurs</div>
<div class="card who">
  <div class="hrow"><h2>M. et Mme Rossi</h2><span class="pill ${pillClass}">${pill}</span></div>
  <p class="quote">« Un 3 pièces à Antibes, avec un extérieur, jusqu’à 400 000 €. »</p>
  <div class="hrow small"><span class="bline sm">06 39 98 12 40</span><span class="l">E-mail</span><span class="muted">Dernier échange il y a 2 jours</span></div>
</div>`;

const buyerBefore = (size) => `
<div class="page ${size}">
  ${buyerHead('En visite', 'now')}
  <div class="card next">
    <div class="nextt"><span class="kicker">Prochaine étape</span><h3>Préparer son offre d’achat</h3>
      <p>Il envisage une offre sur l’appartement de M. et Mme Delmas, visité le 01/12.</p>
      <span class="l new">Offre faite hors d’ACM ? La noter</span></div>
    <span class="bfill">Préparer l’offre</span>
  </div>
  <div class="card fold"><span>Son suivi</span><span class="muted">Visités 1 · Envoyés en attente 1 · Refusés 0</span></div>
  <div class="card fold"><span>Tout le dossier</span><span class="muted">… autres actions, dont « Offre faite hors d’ACM »</span></div>
</div>`;

// --- La page de l'offre bloquée (lot B, « Avec prêt ») : le même geste -----------------------------

const offerBlocked = `
<div class="page desk narrow">
  <div class="back">← M. et Mme Rossi</div>
  <h2>Offre d’achat</h2>
  <div class="card form">
    <p class="warn">Cet acquéreur finance avec un prêt&nbsp;: l’offre avec prêt n’est pas encore disponible dans ACM. Utilisez le modèle de votre agence.</p>
    <span class="bline new wide">Noter l’offre faite hors d’ACM</span>
    <p class="hint">Une fois l’offre faite avec votre modèle, notez-la ici&nbsp;: sa fiche passe « Sous offre » et le dossier du vendeur avance.</p>
  </div>
</div>`;

// --- La saisie --------------------------------------------------------------------------------

const radio = (on, title, sub) =>
  `<div class="opt ${on ? 'on' : ''}"><span class="radio ${on ? 'on' : ''}"></span><div><b>${title}</b><span>${sub}</span></div></div>`;

const form = (size) => `
<div class="page ${size}">
  <div class="card form">
    <h3>Offre faite hors d’ACM</h3>
    <p class="hint">Aucun document n’est produit&nbsp;: l’offre et la réponse du vendeur restent dans le modèle de votre agence. ACM note les faits, pour suivre la vente.</p>
    <div class="field">Le bien
      ${radio(true, 'Appartement · 3 pièces · 65 m² · Antibes', 'Mandat de M. et Mme Delmas · visité le 01/12')}
      ${radio(false, 'Appartement · 3 pièces · 63 m² · Antibes', 'Concurrent à prospecter · envoyé le 28/11')}
    </div>
    <div class="two">
      <label class="field">Prix de l’offre<span class="input">372 000 €</span></label>
      <label class="field">Date de l’offre<span class="input">03/12/2026</span></label>
    </div>
    <div class="field">Réponse du vendeur
      <div class="chips"><span class="chip on">Acceptée</span><span class="chip">En attente</span><span class="chip">Refusée</span></div>
    </div>
    <label class="field">Acceptée le<span class="input">03/12/2026</span></label>
    <span class="bfill wide">Enregistrer l’offre</span>
    <span class="l center">Annuler</span>
  </div>
</div>`;

// --- Après : la fiche acquéreur et le dossier vendeur -----------------------------------------------

const buyerAfter = (size) => `
<div class="page ${size}">
  ${buyerHead('Offre acceptée le 03/12 · hors d’ACM', 'ok')}
  <div class="card next">
    <div class="nextt"><span class="kicker">Prochaine étape</span><h3>Le compromis</h3>
      <p>Offre faite hors d’ACM, acceptée le 03/12. Le compromis se note sur le dossier de M. et Mme Delmas.</p></div>
    <span class="bfill">Ouvrir le dossier du vendeur</span>
  </div>
  <div class="card sale">
    <span class="kicker">La vente</span>
    <b>Appartement · 3 pièces · 65 m² · Antibes</b>
    <span class="muted">Mandat de M. et Mme Delmas · prix du mandat 385 000 €</span>
    <span>Offre de <b>372 000 €</b>, faite hors d’ACM le 03/12, acceptée le 03/12</span>
    <div class="hrow small"><span class="l">Corriger</span><span class="l">L’offre est tombée</span></div>
  </div>
</div>`;

const sellerAfter = (size) => `
<div class="page ${size}">
  <div class="back">← Vendeurs</div>
  <div class="hrow"><h2>M. et Mme Delmas</h2><span class="grow"></span><span class="pill ok">Offre acceptée</span></div>
  <div class="muted big">Appartement · 3 pièces · 65 m² · Antibes</div>
  <div class="card next">
    <div class="nextt"><span class="kicker">Prochaine étape</span><h3>Noter le compromis</h3>
      <p>L’offre de M. et Mme Rossi est acceptée&nbsp;: notez la date du compromis et celle prévue de l’acte.</p></div>
    <span class="bfill">Noter le compromis</span>
  </div>
  <div class="sectiont">Son mandat</div>
  <div class="life">
    ${stepCard('ok', 'Mandat signé', 'le 12/11 · exclusif')}
    ${stepCard('now', 'Offre acceptée', 'le 03/12 · M. et Mme Rossi · hors d’ACM')}
    ${stepCard('later', 'Sous compromis', 'à venir')}
    ${stepCard('later', 'Vendu par l’agence', 'l’acte et son prix')}
  </div>
  <div class="card mandate">
    <div class="mrow"><span class="mlabel">Offre acceptée</span><span class="mvalue">372 000 € · M. et Mme Rossi · le 03/12<span class="hist">Faite hors d’ACM : aucune offre signée à ouvrir</span></span><span></span></div>
  </div>
</div>`;

const css = `
@font-face{font-family:Rajdhani;font-weight:700;src:url(${FONTS}/rajdhani/rajdhani-latin-700.woff2)}
@font-face{font-family:Montserrat;font-weight:100 900;src:url(${FONTS}/montserrat/montserrat-latin.woff2)}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Montserrat,Arial,sans-serif;color:#18181b;background:#d4d4d8;padding:28px;display:flex;flex-direction:column;gap:22px}
h1{font-size:24px}.sub{font-size:14px;color:#3f3f46;max-width:1500px;line-height:1.5}
.part{font-family:Rajdhani;font-size:26px;color:#003a57;border-top:2px solid #a1a1aa;padding-top:14px}
.layout{display:flex;gap:22px;align-items:flex-start}.col{display:flex;flex-direction:column;gap:6px}.ftitle{font-size:13px;font-weight:700;color:#3f3f46}
.notes{width:380px;flex:none;display:flex;flex-direction:column;gap:10px}
.note{background:#fef6c7;border:1px solid #e8cf5a;border-radius:10px;padding:11px 13px;font-size:12.5px;line-height:1.5;color:#3d3200}
.page{background:#f2f4f8;border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:14px}
.page.desk{width:760px}.page.narrow{width:560px}.page.phone{width:390px;padding:14px}
.card{background:#fff;border:1px solid #e4e4e7;border-radius:18px;box-shadow:0 1px 3px rgba(0,0,0,.05)}
h2{font-family:Rajdhani;font-size:30px;color:#003a57;line-height:1.1}h3{font-family:Rajdhani;font-size:24px;color:#003a57}
.back{font-size:13px;color:#52525b}.hrow{display:flex;flex-wrap:wrap;gap:8px;align-items:center}.hrow.small{gap:12px}.grow{flex:1}
.who{padding:16px 20px;display:flex;flex-direction:column;gap:8px}.quote{font-size:14px;color:#3f3f46}
.muted{font-size:13px;color:#52525b}.muted.big{font-size:14.5px}
.kicker{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#52525b}
.pill{font-size:12px;font-weight:700;border-radius:999px;padding:4px 12px;white-space:nowrap}
.pill.ok{background:#d1fae5;color:#047857}.pill.now{background:#e0f2fe;color:#075985}
.next{padding:20px 24px;display:flex;align-items:center;gap:18px}.nextt{flex:1;display:flex;flex-direction:column;gap:6px}.next p{font-size:13.5px;color:#3f3f46;line-height:1.5}
.bfill{background:#00527a;color:#fff;font-weight:700;font-size:15px;border-radius:12px;padding:13px 22px;white-space:nowrap;text-align:center}
.bline{background:#fff;color:#18181b;border:1px solid #d4d4d8;font-size:13.5px;border-radius:12px;padding:9px 16px;white-space:nowrap;text-align:center}
.sm{font-size:13px;padding:7px 12px}.wide{display:block;width:100%}
.l{font-size:13px;font-weight:600;color:#00527a;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}.center{text-align:center}
.new{outline:3px solid #f59e0b;outline-offset:3px;border-radius:6px}
.fold{padding:14px 18px;font-weight:700;color:#003a57;display:flex;justify-content:space-between;gap:12px}
.warn{background:#fff7ed;border:1px solid #fdba74;border-radius:12px;padding:12px 14px;font-size:13.5px;color:#7c2d12;line-height:1.5}
.form{padding:18px 20px;display:flex;flex-direction:column;gap:12px}
.field{display:flex;flex-direction:column;gap:6px;font-size:12.5px;font-weight:700;color:#3f3f46}
.input{border:1px solid #d4d4d8;border-radius:10px;padding:10px 12px;font-weight:500;font-size:14px;color:#18181b;background:#fff}
.hint{font-size:12px;font-weight:400;color:#71717a;line-height:1.5}
.two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.opt{display:flex;gap:10px;align-items:flex-start;border:1px solid #e4e4e7;border-radius:12px;padding:10px 12px;font-weight:400}
.opt.on{border:2px solid #0284c7;background:#f0f9ff}.opt b{display:block;font-size:13.5px;color:#18181b}.opt span{font-size:12px;color:#52525b}
.radio{width:18px;height:18px;border-radius:999px;border:2px solid #a1a1aa;flex:none;margin-top:2px}.radio.on{border:6px solid #0284c7}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chip{font-size:13.5px;font-weight:600;border:1px solid #d4d4d8;border-radius:999px;padding:9px 16px;background:#fff}.chip.on{background:#00527a;color:#fff;border-color:#00527a}
.sale{padding:16px 20px;display:flex;flex-direction:column;gap:6px;font-size:13.5px}
.sectiont{font-size:16px;font-weight:700;color:#003a57;margin-top:2px}
.life{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
.stepc{background:#fff;border:1px solid #e4e4e7;border-radius:14px;padding:12px 14px;display:flex;gap:10px;align-items:flex-start}
.stepc b{display:block;font-size:14.5px;color:#003a57}.stepc span{font-size:12.5px;color:#52525b}
.stepc.now{border:2px solid #0284c7}.stepc.later b{color:#71717a}
.dot{width:26px;height:26px;border-radius:999px;flex:none;display:flex;align-items:center;justify-content:center;font-size:13px;font-weight:800}
.dot.ok{background:#d1fae5;color:#047857}.dot.now{background:#0284c7;box-shadow:inset 0 0 0 7px #e0f2fe}.dot.later{background:#f4f4f5;border:2px solid #d4d4d8}
.mandate{padding:6px 18px}.mrow{display:grid;grid-template-columns:150px 1fr auto;gap:12px;align-items:baseline;padding:11px 0;font-size:13.5px}
.mlabel{font-weight:700;color:#3f3f46}.mvalue{display:flex;flex-direction:column;gap:2px}.hist{font-size:12px;color:#71717a}
.phone .next{flex-direction:column;align-items:stretch;padding:16px}.phone .bfill{display:block}.phone .two{grid-template-columns:1fr}
`;

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${css}</style></head><body>
<h1>Lot E — « Offre faite hors d’ACM » : la maquette courte (E0)</h1>
<p class="sub">Aujourd’hui, une offre faite avec le modèle de l’agence (un acquéreur qui finance avec un prêt, lot B) n’existe pas dans ACM : sa fiche ne passe jamais « Sous offre » et le dossier du vendeur reste à « Mandat signé ». Après : un geste sur la fiche de l’acquéreur — le bien, le prix, la date, la réponse du vendeur —, sans document ni texte juridique. Le cadre orange marque ce qui est nouveau. Exemple de la démo : M. et Mme Rossi, l’appartement de M. et Mme Delmas à Antibes ; prix et dates inventés.</p>

<div class="part">1 · Où le geste commence</div>
<div class="layout">
  <div class="col"><div class="ftitle">Fiche acquéreur · ordinateur — la prochaine étape « Préparer son offre d’achat »</div>${buyerBefore('desk')}</div>
  <div class="col"><div class="ftitle">La page de l’offre, bloquée « Avec prêt » (lot B)</div>${offerBlocked}</div>
  <div class="notes">
    ${note('<b>Trois portes, un seul geste</b> : un lien sous la prochaine étape « Préparer son offre d’achat » (« Offre faite hors d’ACM ? La noter »), un bouton en contour sur la page de l’offre bloquée « Avec prêt », et une ligne dans « Tout le dossier → Autres actions ». Le seul bouton plein reste celui de la prochaine étape (M146).')}
  </div>
</div>

<div class="part">2 · La saisie, sur place</div>
<div class="layout">
  <div class="col"><div class="ftitle">Ordinateur (le pli s’ouvre sous la prochaine étape)</div>${form('narrow')}</div>
  <div class="col"><div class="ftitle">Téléphone, au pouce</div>${form('phone')}</div>
  <div class="notes">
    ${note('<b>Le bien</b> se choisit parmi les siens : ceux de « Son suivi » (visités d’abord, puis envoyés), mandats de l’agence comme concurrents ou annonces du marché. Pas de bien tapé à la main : une offre porte sur un bien qu’il a vu avec vous.')}
    ${note('<b>La réponse du vendeur</b> : Acceptée (et sa date), En attente, Refusée. « En attente » se change plus tard sur la ligne de l’offre (« Le vendeur a accepté », « Le vendeur a refusé »).')}
    ${note('<b>Rien n’est produit</b> : ni offre, ni lien, ni signature ; le prix et les dates sont des faits que le conseiller note, relus au serveur (prix positif, date d’aujourd’hui ou passée, acceptation après l’offre).')}
  </div>
</div>

<div class="part">3 · Après « Enregistrer l’offre », acceptée</div>
<div class="layout">
  <div class="col"><div class="ftitle">La fiche de l’acquéreur</div>${buyerAfter('desk')}</div>
  <div class="col"><div class="ftitle">Le dossier du vendeur (lot C, « Son mandat »)</div>${sellerAfter('desk')}</div>
  <div class="notes">
    ${note('<b>L’acquéreur passe « Sous offre »</b>, depuis « en recherche » ou « en visite », comme avec une offre signée dans ACM (M138) : il sort de « Prêt à visiter », de la veille et des propositions ; « L’offre est tombée » le ramène en visite et le mandat à « Mandat signé ».')}
    ${note('<b>Le mandat passe « Offre acceptée »</b> par la même règle que l’offre signée (M145 A, lot C) : le Point marché s’arrête, « Noter le compromis » devient la prochaine étape, l’acquéreur du compromis est proposé d’office. Seule différence : pas d’offre signée à ouvrir.')}
    ${note('<b>Sur un bien qui n’est pas un mandat de l’agence</b> (un concurrent, une annonce du marché) : la fiche passe « Sous offre », aucun dossier vendeur ne change.')}
  </div>
</div>
</body></html>`;

// Les espaces insécables du français, dans le texte seulement (pas dans le style).
const [head, body] = html.split('<body>');
const typographic = body
  .replace(/ ([:;?!])(?=[\s<])/g, (_, mark) => (mark === ':' ? '\u00a0:' : `\u202f${mark}`))
  .replace(/« /g, '«\u00a0')
  .replace(/ »/g, '\u00a0»');
const out = join(here, 'E0-offre-hors-acm.html');
writeFileSync(out, `${head}<body>${typographic}`);
if (process.argv.includes('--png')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1800, height: 1200 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(out).href);
  await page.waitForTimeout(500);
  await page.screenshot({ path: out.replace(/\.html$/, '.png'), fullPage: true });
  await browser.close();
}
console.log(out);
