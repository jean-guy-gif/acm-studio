// Lot K, K0 (demande de Jean-Guy du 07/12) — l'acquéreur propose un jour et une heure : sous les
// cinq créneaux, « Ou proposez un jour et une heure » (trois au plus, facultatif), sur le lien du
// dossier et dans la présentation ; le conseiller les lit sur Visites et dans « Son suivi » ;
// « Confirmer la visite » les reprend ; un message prêt pour le vendeur les reprend. Au passage, la
// barre « Envoyer ma réponse » centrée à la largeur d'un ordinateur. Dessinée dans le style des
// maquettes des lots C et E ; les noms sont ceux de la démo (la famille Moreau, le mandat de M. et
// Mme Lopez à Vence), les dates inventées, plausibles (le 07/12/2026 est un lundi).
//
//   node missions/maquettes/lot-k/K0-generateur.mjs --png
//
// Écrit K0-proposer-un-jour.html et .png à côté de ce fichier.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const FONTS = pathToFileURL(join(here, '../../../src/features/branding/fonts')).href;

const note = (html) => `<div class="note">${html}</div>`;
const chip = (label, on = false) => `<span class="chip ${on ? 'on' : ''}">${label}</span>`;
const slots = (picked) =>
  ['Samedi matin', 'Samedi après-midi', 'Dimanche', 'En semaine en journée', 'En semaine en soirée']
    .map((slot) => chip(slot, picked.includes(slot)))
    .join('');

const proposalRow = (day, hour) => `
  <div class="prow"><span class="input grow">${day}</span><span class="input hour">${hour}</span><span class="x" aria-label="Retirer">×</span></div>`;

// Le bloc nouveau, sous les cinq créneaux.
const proposeBlock = (rows, more = true) => `
  <div class="propose new">
    <p class="ptitle">Ou proposez un jour et une heure</p>
    <p class="hint">Facultatif · jusqu’à trois propositions</p>
    ${rows.map(([day, hour]) => proposalRow(day, hour)).join('')}
    ${more ? '<span class="l">+ Une autre proposition</span>' : ''}
  </div>`;

// --- 1 · Le lien, au téléphone : « Sa réponse » --------------------------------------------------

const linkAnswer = (after) => `
<div class="page phone">
  <div class="kicker">Votre réponse</div>
  <h3>Vous voulez visiter les biens A et B.</h3>
  <p class="body">Quand pouvez-vous visiter&nbsp;?</p>
  <div class="chips">${slots(['Samedi matin', 'En semaine en soirée'])}</div>
  ${after ? proposeBlock([['jeu. 10/12/2026', '18:00'], ['sam. 12/12/2026', '10:30']]) : ''}
  <div class="nextbox"><span class="kicker">Ce que je fais ensuite</span><p class="body">Je contacte les propriétaires de A et B et je vous confirme les visites sous 24 h.</p></div>
  <span class="bfill wide center">Envoyer ma réponse</span>
</div>`;

const linkThanks = `
<div class="page phone">
  <h3>Merci, j’ai bien reçu votre réponse</h3>
  <ul class="recap">
    <li>Bien A&nbsp;: je veux le visiter</li>
    <li>Bien B&nbsp;: je veux le visiter</li>
    <li>Bien C&nbsp;: pas pour moi · Le prix</li>
    <li>Vos créneaux&nbsp;: Samedi matin, En semaine en soirée</li>
    <li class="new">Vos propositions&nbsp;: jeudi 10 décembre à 18 h, samedi 12 décembre à 10 h 30</li>
  </ul>
</div>`;

// --- 2 · La présentation, sur tablette -------------------------------------------------------------

const deckAnswer = `
<div class="page tablet">
  <div class="kicker">Sa réponse</div>
  <h3>Vous voulez visiter le bien A.</h3>
  <p class="body">Quand pouvez-vous visiter&nbsp;?</p>
  <div class="chips">${slots(['Samedi matin'])}</div>
  ${proposeBlock([['jeu. 10/12/2026', '18:00']])}
  <div class="bar"><span class="q">Précédent</span><span class="q">Grille</span><span class="grow"></span><span class="bline">Terminer la présentation</span></div>
</div>`;

// --- 3 · Le lien, à la largeur d'un ordinateur : la barre « Envoyer ma réponse » ----------------

const desktopBar = (centered) => `
<div class="page wide">
  <div class="column"><div class="kicker">Bien A · 1 sur 3</div><div class="photo"></div><p class="body">Maison · 5 pièces · 135 m² · Vence</p></div>
  <div class="fixedbar"><span class="bfill sendbar ${centered ? 'centered' : 'left'}">Envoyer ma réponse</span></div>
</div>`;

// --- 4 · Ce que lit le conseiller : Visites et « Son suivi » ----------------------------------------

const visitCard = (after) => `
<div class="page desk">
  <div class="card visit">
    <div class="hrow"><b>Famille Moreau</b><span class="muted">06 39 98 12 77</span></div>
    <p class="vline"><b>Maison · 5 pièces · 135 m² · Vence</b> · mandat de M. et Mme Lopez · demandée le 07/12 depuis le dossier · ses créneaux&nbsp;: Samedi matin, En semaine en soirée</p>
    ${after ? '<p class="vline prop new">Propose le jeudi 10/12 à 18 h · le samedi 12/12 à 10 h 30</p>' : ''}
    <div class="hrow steps"><span class="step now">Confirmer la visite</span><span class="step later">Bon de visite</span><span class="step later">Visite faite</span></div>
    <div class="hrow"><span class="bline sm">Confirmer la visite</span><span class="l">Proposer une visite au vendeur</span></div>
  </div>
</div>`;

const suiviLine = `
<div class="page narrow">
  <div class="card fold open"><span>Visites à organiser · 1</span><span class="muted">▾</span></div>
  <div class="card visit">
    <p class="vline"><b>Maison · 5 pièces · 135 m² · Vence</b></p>
    <p class="vline muted">Envoyé le 03/12, par le lien · Veut le visiter, le 07/12, par le lien</p>
    <p class="vline">Ses créneaux&nbsp;: Samedi matin, En semaine en soirée</p>
    <p class="vline prop new">Propose le jeudi 10/12 à 18 h · le samedi 12/12 à 10 h 30</p>
    <div class="hrow"><span class="l">Confirmer la visite</span><span class="l">Visite faite</span></div>
  </div>
</div>`;

// --- 5 · « Confirmer la visite », pré-rempli -------------------------------------------------------

const confirmForm = (after) => `
<div class="page narrow">
  <div class="card form">
    <b class="ftt">Confirmer la visite</b>
    ${
      after
        ? `<div class="field new">Ses propositions<div class="chips">${chip('jeudi 10/12 à 18 h', true)}${chip('samedi 12/12 à 10 h 30')}</div><span class="hint">Un toucher remplit le jour et l’heure ; vous pouvez les changer.</span></div>`
        : ''
    }
    <div class="hrow end">
      <label class="field">Jour<span class="input ${after ? 'filled' : ''}">${after ? '10/12/2026' : 'jj/mm/aaaa'}</span></label>
      <label class="field">Heure<span class="input ${after ? 'filled' : ''}">${after ? '18:00' : '--:--'}</span></label>
      <span class="bfill">Préparer le message</span>
    </div>
  </div>
</div>`;

// --- 6 · Le message au vendeur, nouveau ------------------------------------------------------------

const sellerMessage = `
<div class="page narrow">
  <div class="card form new">
    <b class="ftt">Proposer une visite au vendeur</b>
    <p class="msg">Bonjour M. et Mme Lopez,

Un acquéreur souhaite visiter votre maison de Vence. Il propose le jeudi 10 décembre à 18 h, ou le samedi 12 décembre à 10 h 30. Il est aussi disponible le samedi matin et en semaine en soirée.

Ces horaires vous conviennent-ils&nbsp;?

Claire Dumas
Agence Horizon Côte d’Azur</p>
    <div class="hrow"><span class="q">Copier</span><span class="q">SMS</span><span class="q">WhatsApp</span><span class="q">E-mail</span><span class="grow"></span><span class="l">Ouvrir son dossier</span></div>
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
.page{background:#f2f4f8;border-radius:18px;padding:18px;display:flex;flex-direction:column;gap:12px}
.page.desk{width:760px}.page.narrow{width:520px}.page.phone{width:390px;padding:16px;background:#fff;border:1px solid #e4e4e7}
.page.tablet{width:620px;background:#fff;border:1px solid #e4e4e7}
.page.wide{width:800px;background:#fff;border:1px solid #e4e4e7;position:relative;padding:18px 18px 0}
.card{background:#fff;border:1px solid #e4e4e7;border-radius:18px;box-shadow:0 1px 3px rgba(0,0,0,.05)}
h3{font-family:Rajdhani;font-size:24px;color:#18181b;line-height:1.15}
.body{font-size:15px;color:#3f3f46;line-height:1.45}
.kicker{font-size:11px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:#71717a}
.chips{display:flex;flex-wrap:wrap;gap:8px}.chip{font-size:13.5px;font-weight:600;border:1px solid #d4d4d8;border-radius:999px;padding:9px 15px;background:#fff;color:#3f3f46}.chip.on{background:#00527a;color:#fff;border-color:#00527a}
.propose{display:flex;flex-direction:column;gap:8px;padding-top:4px}.ptitle{font-size:15px;font-weight:700;color:#18181b}
.prow{display:flex;gap:8px;align-items:center}.input{border:1px solid #d4d4d8;border-radius:10px;padding:11px 12px;font-weight:500;font-size:14px;color:#18181b;background:#fff;white-space:nowrap}
.input.hour{width:96px}.input.filled{background:#f0f9ff;border-color:#7dd3fc}.x{font-size:20px;color:#71717a;padding:0 6px}
.hint{font-size:12px;font-weight:400;color:#71717a;line-height:1.5}
.grow{flex:1}.hrow{display:flex;flex-wrap:wrap;gap:10px;align-items:center}.hrow.end{align-items:flex-end}
.bfill{background:#00527a;color:#fff;font-weight:700;font-size:15px;border-radius:12px;padding:13px 22px;white-space:nowrap;text-align:center}
.bline{background:#fff;color:#18181b;border:1px solid #d4d4d8;font-size:13.5px;font-weight:600;border-radius:12px;padding:10px 16px;white-space:nowrap;text-align:center}
.sm{font-size:13px;padding:7px 12px}.wide.center,.center{text-align:center}.bfill.wide{display:block}
.q{font-size:13.5px;font-weight:600;color:#52525b;padding:8px 10px}
.l{font-size:13px;font-weight:600;color:#00527a;text-decoration:underline;text-underline-offset:3px;white-space:nowrap}
.new{outline:3px solid #f59e0b;outline-offset:3px;border-radius:8px}
.nextbox{background:#f4f4f5;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:4px}
.recap{list-style:none;display:flex;flex-direction:column;gap:6px;font-size:14px;color:#3f3f46}
.bar{display:flex;gap:8px;align-items:center;border-top:1px solid #e4e4e7;padding-top:12px;margin-top:4px}
.column{width:460px;margin:0 auto;display:flex;flex-direction:column;gap:8px}.photo{height:150px;border-radius:14px;background:linear-gradient(135deg,#cbd5e1,#e2e8f0)}
.fixedbar{border-top:1px solid #e4e4e7;margin:14px -18px 0;padding:12px 18px;background:#fff;border-radius:0 0 18px 18px}
.sendbar{display:block;width:460px}.sendbar.left{margin:0}.sendbar.centered{margin:0 auto}
.visit{padding:14px 18px;display:flex;flex-direction:column;gap:8px}.vline{font-size:13.5px;color:#3f3f46;line-height:1.5}.vline.prop{font-weight:700;color:#075985;padding:2px 4px}
.muted{font-size:13px;color:#52525b}
.steps{gap:6px}.step{font-size:12px;font-weight:600;border-radius:999px;padding:4px 10px}.step.now{background:#e0f2fe;color:#075985}.step.later{background:#f4f4f5;color:#71717a}
.fold{padding:12px 18px;font-weight:700;color:#003a57;display:flex;justify-content:space-between}
.form{padding:16px 18px;display:flex;flex-direction:column;gap:12px}.ftt{font-size:15px;color:#003a57}
.field{display:flex;flex-direction:column;gap:6px;font-size:12.5px;font-weight:700;color:#3f3f46}
.msg{white-space:pre-line;background:#f4f4f5;border-radius:12px;padding:12px 14px;font-size:13.5px;line-height:1.55;color:#27272a}
`;

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${css}</style></head><body>
<h1>Lot K — L’acquéreur propose un jour et une heure : la maquette (K0)</h1>
<p class="sub">Aujourd’hui, l’acquéreur ne peut donner que cinq créneaux larges (« Samedi matin »…). Après : sous ces cinq créneaux, « Ou proposez un jour et une heure », jusqu’à trois propositions, facultatives ; le conseiller les lit telles quelles, « Confirmer la visite » les reprend, et un message prêt pour le vendeur les cite. Le cadre orange marque ce qui est nouveau. Exemple de la démo : la famille Moreau et la maison de M. et Mme Lopez à Vence ; dates inventées (le 10/12/2026 est un jeudi).</p>

<div class="part">1 · Le lien du dossier, au téléphone</div>
<div class="layout">
  <div class="col"><div class="ftitle">Avant · « Votre réponse »</div>${linkAnswer(false)}</div>
  <div class="col"><div class="ftitle">Après · le bloc sous les cinq créneaux</div>${linkAnswer(true)}</div>
  <div class="col"><div class="ftitle">Après l’envoi · la seconde ouverture</div>${linkThanks}</div>
  <div class="notes">
    ${note('<b>Un jour et une heure par ligne</b>, au clavier du téléphone (le calendrier et l’horloge de l’appareil) ; la première ligne est là, vide ; « + Une autre proposition » en ajoute une, trois au plus ; « × » la retire. Rien n’est obligatoire : il peut ne donner que des créneaux, que des propositions, ou rien.')}
    ${note('<b>Seulement s’il veut visiter</b> un bien, comme les créneaux d’aujourd’hui : sans « Je veux le visiter », le bloc ne paraît pas.')}
    ${note('<b>Bornes</b> : à partir d’aujourd’hui et jusqu’à trois mois, à l’heure de Paris ; une ligne avec un jour sans heure (ou l’inverse) n’est pas envoyée et le dit sous la ligne ; deux lignes identiques ne comptent qu’une fois.')}
    ${note('<b>En anglais</b> : « Or suggest a day and time », « Optional · up to three suggestions », « + Another suggestion », « Your suggestions: Thursday 10 December at 6 pm ».')}
  </div>
</div>

<div class="part">2 · La présentation, devant l’acquéreur (tablette)</div>
<div class="layout">
  <div class="col"><div class="ftitle">« Sa réponse » · le même bloc</div>${deckAnswer}</div>
  <div class="notes">
    ${note('<b>Le même bloc</b>, touché par le conseiller pendant le rendez-vous ; ses propositions s’ajoutent à celles qu’il aurait déjà données par le lien, sans doublon, comme les créneaux ; « Terminer la présentation » les fige avec le reste.')}
  </div>
</div>

<div class="part">3 · Au passage : la barre « Envoyer ma réponse », à la largeur d’un ordinateur</div>
<div class="layout">
  <div class="col"><div class="ftitle">Avant · collée à gauche</div>${desktopBar(false)}</div>
  <div class="col"><div class="ftitle">Après · centrée sous la colonne</div>${desktopBar(true)}</div>
</div>

<div class="part">4 · Ce que lit le conseiller</div>
<div class="layout">
  <div class="col"><div class="ftitle">Visites · avant</div>${visitCard(false)}</div>
  <div class="col"><div class="ftitle">Visites · après</div>${visitCard(true)}</div>
</div>
<div class="layout">
  <div class="col"><div class="ftitle">Fiche acquéreur · « Son suivi », la ligne de la visite</div>${suiviLine}</div>
  <div class="notes">
    ${note('<b>Telle quelle</b> : « Propose le jeudi 10/12 à 18 h · le samedi 12/12 à 10 h 30 », dans l’ordre où il les a données ; une proposition passée reste écrite, en gris, jusqu’à la confirmation de la visite.')}
    ${note('<b>Une fois la visite confirmée</b>, la ligne verte « Visite planifiée … » d’aujourd’hui prend la place des propositions.')}
  </div>
</div>

<div class="part">5 · « Confirmer la visite », pré-rempli</div>
<div class="layout">
  <div class="col"><div class="ftitle">Avant · vide</div>${confirmForm(false)}</div>
  <div class="col"><div class="ftitle">Après · sa première proposition à venir</div>${confirmForm(true)}</div>
  <div class="notes">
    ${note('<b>Le jour et l’heure</b> sont remplis avec sa première proposition qui n’est pas passée ; ses autres propositions, en pastilles, les remplacent d’un toucher ; le conseiller peut tout changer à la main. Sans proposition, le formulaire est vide, comme aujourd’hui.')}
  </div>
</div>

<div class="part">6 · Nouveau : le message prêt pour le vendeur</div>
<div class="layout">
  <div class="col"><div class="ftitle">« Proposer une visite au vendeur », sur un mandat de l’agence</div>${sellerMessage}</div>
  <div class="notes">
    ${note('<b>Aujourd’hui, aucun message</b> : « Proposer une visite au vendeur » ouvre seulement son dossier. Après : un message prêt, dans la langue du dossier du vendeur, à ses coordonnées (Copier, SMS, WhatsApp, E-mail) ; l’outil n’envoie rien. « Ouvrir son dossier » reste.')}
    ${note('<b>Ce que dit le message</b> : ses propositions, puis ses créneaux s’il en a donné ; sans l’une ni l’autre, « Quand seriez-vous disponible pour une visite ? ». Jamais le nom de l’acquéreur, son budget ni ses notes (M139).')}
  </div>
</div>
</body></html>`;

// Les espaces insécables du français, dans le texte seulement (pas dans le style).
const [head, body] = html.split('<body>');
const typographic = body
  .replace(/ ([:;?!])(?=[\s<])/g, (_, mark) => (mark === ':' ? ' :' : ` ${mark}`))
  .replace(/« /g, '« ')
  .replace(/ »/g, ' »');
const out = join(here, 'K0-proposer-un-jour.html');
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
