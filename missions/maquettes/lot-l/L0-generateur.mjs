// Lot L, L0 (demande de Jean-Guy du 09/12) — « Pilotage », pour les comptes opérateur seuls : des
// compteurs par agence et au total, par mois, sans aucun nom de client ; l'agence de démonstration,
// les dossiers d'exemple et l'agence des tests ne comptent jamais ; un export en CSV. Dessinée dans
// le style des maquettes des lots C, E et K. Les agences autres que Start Academy et tous les
// chiffres sont inventés, pour montrer la forme.
//
//   node missions/maquettes/lot-l/L0-generateur.mjs --png
//
// Écrit L0-pilotage.html et .png à côté de ce fichier.

import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const FONTS = pathToFileURL(join(here, '../../../src/features/branding/fonts')).href;

const note = (html) => `<div class="note">${html}</div>`;
const AGENCIES = ['Start Academy', 'Agence du Port', 'Immobilier des Collines'];

// Une ligne : le libellé, son aide, puis le total et une valeur par agence. « < 3 » : la valeur
// n'est pas montrée, trop peu de dossiers pour qu'un prix ou un délai ne désigne pas un dossier.
const row = (label, help, values, opts = {}) => `
  <tr class="${opts.sub ? 'sub' : ''} ${opts.new ? 'new' : ''}">
    <th scope="row">${label}${help ? `<span class="help">${help}</span>` : ''}</th>
    ${values
      .map(
        (value, index) =>
          `<td class="${index === 0 ? 'total' : ''} ${value === '< 3' ? 'hidden' : ''}">${value}</td>`,
      )
      .join('')}
  </tr>`;

const table = (title, kicker, rows) => `
  <section class="card block">
    <div class="bhead"><h2>${title}</h2><span class="kicker">${kicker}</span></div>
    <div class="scroll">
      <table>
        <thead><tr><th></th><th class="total">Total</th>${AGENCIES.map((name) => `<th>${name}</th>`).join('')}</tr></thead>
        <tbody>${rows.join('')}</tbody>
      </table>
    </div>
  </section>`;

const seller = table('Vendeur', 'Daté du jour de chaque fait', [
  row('Dossiers vendeur créés', '', ['14', '6', '5', '3']),
  row('Live lancés', 'devant le vendeur, hors présentation seule', ['9', '4', '3', '2']),
  row('Rendez-vous conclus', 'une issue notée', ['8', '4', '3', '1']),
  row('Mandats signés', '', ['5', '3', '2', '0']),
  row('dont exclusifs', '', ['60 %', '67 %', '50 %', '—'], { sub: true }),
  row('Prix du vendeur au départ', 'médiane, rendez-vous conclus du mois', ['612 000 €', '598 000 €', '< 3', '—']),
  row('Prix après le marché', 'médiane, rendez-vous conclus du mois', ['585 000 €', '575 000 €', '< 3', '—']),
  row('Prix du mandat', 'médiane, à la signature, mandats signés du mois', ['579 000 €', '569 000 €', '< 3', '—']),
  row('Prix de vente', 'médiane, actes du mois', ['< 3', '< 3', '—', '—']),
  row('Du départ au mandat', 'moyenne, dossier par dossier, mandats signés du mois', ['−5,4 %', '−4,8 %', '< 3', '—'], { new: true }),
  row('Prix du mandat face au conseiller', 'écart moyen à son analyse de valeur', ['+3,1 %', '+2,2 %', '< 3', '—']),
  row('Délai mandat → compromis', 'médiane, compromis notés du mois', ['< 3', '< 3', '—', '—']),
]);

const buyer = table('Acquéreur', 'Daté du jour de chaque fait', [
  row('Fiches acquéreur créées', '', ['31', '14', '11', '6']),
  row('Biens envoyés', 'présentés, lien partagé ou proposés', ['86', '41', '30', '15']),
  row('Réponses', 'un bien, une réponse', ['52', '25', '19', '8']),
  row('Visites demandées', '', ['19', '9', '7', '3']),
  row('Visites faites', '', ['12', '6', '4', '2']),
  row('Bons de visite signés', '', ['7', '4', '3', '0']),
  row('Offres', 'signées dans ACM ou notées déjà faites', ['3', '2', '1', '0']),
  row('Offres acceptées', '', ['2', '1', '1', '0']),
  row('Délai fiche → première visite', 'médiane, premières visites du mois', ['18 j', '15 j', '22 j', '< 3']),
]);

const reasons = `
  <section class="card block">
    <div class="bhead"><h2>Raisons de refus</h2><span class="kicker">« Pas pour moi », en présentation, sur le lien et après la visite</span></div>
    <div class="scroll">
      <table>
        <thead><tr><th></th><th class="total">Total</th>${AGENCIES.map((name) => `<th>${name}</th>`).join('')}</tr></thead>
        <tbody>
          ${row('Le prix', '', ['14', '7', '5', '2'])}
          ${row('La surface', '', ['9', '4', '3', '2'])}
          ${row('Le quartier', '', ['7', '3', '3', '1'])}
          ${row('L’extérieur', '', ['4', '2', '1', '1'])}
          ${row('Le parking', '', ['3', '1', '2', '0'])}
          ${row('Les travaux', '', ['2', '1', '1', '0'])}
          ${row('La luminosité', 'après la visite', ['2', '1', '1', '0'])}
          ${row('Le bruit', 'après la visite', ['1', '0', '1', '0'])}
          ${row('Les photos', 'sur le lien ou en présentation', ['1', '0', '1', '0'])}
          ${row('Autre', '', ['3', '2', '0', '1'])}
        </tbody>
      </table>
    </div>
  </section>`;

const prospecting = table('Prospection', 'Concurrents et biens démarchés, toutes origines', [
  row('Concurrents démarchés', 'courrier remis ou confrère contacté', ['23', '12', '8', '3']),
  row('Rendez-vous obtenus', '', ['6', '3', '2', '1']),
  row('Mandats rentrés', 'déclarés', ['2', '1', '1', '0']),
  row('Collaborations obtenues', '', ['3', '2', '1', '0']),
  row('Collaborations refusées', '', ['1', '1', '0', '0']),
]);

const platform = table('Plateforme', 'Les coûts : recherche, veille des acquéreurs, IA', [
  row('Comptes actifs sur 30 jours', 'aujourd’hui : une connexion dans les 30 derniers jours', ['9 sur 13', '4 sur 5', '3 sur 5', '2 sur 3']),
  row('Coût du mois', 'recherche + veille + IA', ['38,40 €', '19,60 €', '12,30 €', '6,50 €']),
  row('Coût par mandat signé', '', ['7,68 €', '6,53 €', '6,15 €', '—']),
  row('Part du forfait consommée', 'recherche et veille · IA, plafonds d’aujourd’hui', ['—', '41 % · 12 %', '28 % · 0 %', '22 % · 5 %']),
]);

const pageDesktop = `
<div class="page desk">
  <div class="phead">
    <div>
      <h1 class="title">Pilotage</h1>
      <p class="subtitle">Des compteurs par agence et au total, pour les opérateurs. Jamais un nom de client ni un dossier. Ne comptent jamais : l’agence de démonstration, les dossiers d’exemple, l’agence des tests.</p>
    </div>
    <span class="bfill">Exporter en CSV</span>
  </div>
  <div class="month">
    <span class="arrow">‹</span>
    <span class="select">Décembre 2026 · en cours, au 9 ▾</span>
    <span class="arrow">›</span>
    <span class="hint">Un mois civil, à l’heure de Paris.</span>
  </div>
  ${seller}
  ${buyer}
  ${reasons}
  ${prospecting}
  ${platform}
  <p class="foot">« &lt; 3 » : moins de trois dossiers dans le mois, le prix ou le délai n’est pas montré, pour qu’il ne désigne pas un dossier. « — » : rien à compter.</p>
</div>`;

const pagePhone = `
<div class="page phone">
  <h1 class="title sm">Pilotage</h1>
  <div class="month"><span class="arrow">‹</span><span class="select">Déc. 2026 ▾</span><span class="arrow">›</span></div>
  <section class="card block">
    <div class="bhead"><h2>Vendeur</h2></div>
    <div class="scroll narrow">
      <table>
        <thead><tr><th></th><th class="total">Total</th><th>Start Academy</th></tr></thead>
        <tbody>
          ${row('Dossiers vendeur créés', '', ['14', '6'])}
          ${row('Live lancés', '', ['9', '4'])}
          ${row('Mandats signés', '', ['5', '3'])}
        </tbody>
      </table>
    </div>
    <span class="hint">Le tableau glisse de côté ; la colonne des libellés reste.</span>
  </section>
  <span class="bline wide">Exporter en CSV</span>
</div>`;

const csv = `<pre class="csv">mois;agence;dossiers_vendeur;live_lances;rdv_conclus;mandats_signes;part_exclusifs;prix_depart_median;…
2026-12;Total;14;9;8;5;60;612000;…
2026-12;Start Academy;6;4;4;3;67;598000;…
2026-12;Agence du Port;5;3;3;2;50;;…
2026-12;Immobilier des Collines;3;2;1;0;;;…
2026-11;Total;21;15;13;7;57;588000;…
…</pre>`;

const menu = `
<div class="card menu">
  <div class="mrow"><span>Mon profil</span></div>
  <div class="mrow"><span>Administration</span></div>
  <div class="mrow"><span>Aide</span></div>
  <div class="mrow new"><span>Pilotage</span></div>
  <div class="mrow"><span>Erreurs</span><span class="pill">2</span></div>
  <div class="mrow"><span>Sombre / Clair</span></div>
  <div class="mrow"><span>Déconnexion</span></div>
</div>`;

const css = `
@font-face{font-family:Rajdhani;font-weight:700;src:url(${FONTS}/rajdhani/rajdhani-latin-700.woff2)}
@font-face{font-family:Montserrat;font-weight:100 900;src:url(${FONTS}/montserrat/montserrat-latin.woff2)}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Montserrat,Arial,sans-serif;color:#18181b;background:#d4d4d8;padding:28px;display:flex;flex-direction:column;gap:22px}
h1{font-size:24px}.sub{font-size:14px;color:#3f3f46;max-width:1500px;line-height:1.5}
.part{font-family:Rajdhani;font-size:26px;color:#003a57;border-top:2px solid #a1a1aa;padding-top:14px}
.layout{display:flex;gap:22px;align-items:flex-start}.col{display:flex;flex-direction:column;gap:6px}.ftitle{font-size:13px;font-weight:700;color:#3f3f46}
.notes{width:400px;flex:none;display:flex;flex-direction:column;gap:10px}
.note{background:#fef6c7;border:1px solid #e8cf5a;border-radius:10px;padding:11px 13px;font-size:12.5px;line-height:1.5;color:#3d3200}
.page{background:#f2f4f8;border-radius:18px;padding:22px;display:flex;flex-direction:column;gap:16px}
.page.desk{width:1040px}.page.phone{width:390px;padding:16px}
.card{background:#fff;border:1px solid #e4e4e7;border-radius:18px;box-shadow:0 1px 3px rgba(0,0,0,.05)}
.phead{display:flex;justify-content:space-between;align-items:flex-start;gap:20px}
.title{font-family:Rajdhani;font-size:34px;color:#18181b}.title.sm{font-size:28px}
.subtitle{font-size:13.5px;color:#52525b;line-height:1.5;max-width:720px;margin-top:4px}
.month{display:flex;align-items:center;gap:10px}.arrow{font-size:20px;font-weight:700;color:#00527a;border:1px solid #d4d4d8;border-radius:10px;padding:4px 12px;background:#fff}
.select{border:1px solid #d4d4d8;border-radius:10px;padding:9px 14px;background:#fff;font-weight:600;font-size:14px}
.hint{font-size:12px;color:#71717a;line-height:1.5}
.block{padding:16px 18px;display:flex;flex-direction:column;gap:10px}
.bhead{display:flex;align-items:baseline;gap:12px}.bhead h2{font-family:Rajdhani;font-size:22px;color:#003a57}
.kicker{font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:#71717a}
.scroll{overflow:hidden}.scroll.narrow table{min-width:0}
table{border-collapse:collapse;width:100%;font-size:13.5px}
thead th{font-size:12px;font-weight:700;color:#52525b;text-align:right;padding:6px 10px;border-bottom:1px solid #e4e4e7;white-space:nowrap}
thead th:first-child{text-align:left}
tbody th{text-align:left;font-weight:600;color:#27272a;padding:7px 10px 7px 0;width:300px}
tbody th .help{display:block;font-size:11.5px;font-weight:400;color:#71717a}
tbody td{text-align:right;padding:7px 10px;font-variant-numeric:tabular-nums;white-space:nowrap;color:#27272a}
td.total,th.total{font-weight:700;background:#f8fafc}
td.hidden{color:#a1a1aa;font-size:12px}
tr.sub th{padding-left:16px;font-weight:500;color:#52525b}
tbody tr+tr th,tbody tr+tr td{border-top:1px solid #f4f4f5}
.new{outline:3px solid #f59e0b;outline-offset:-2px}
.foot{font-size:12px;color:#52525b;line-height:1.5}
.bfill{background:#00527a;color:#fff;font-weight:700;font-size:15px;border-radius:12px;padding:13px 22px;white-space:nowrap;text-align:center}
.bline{background:#fff;color:#18181b;border:1px solid #d4d4d8;font-size:13.5px;font-weight:600;border-radius:12px;padding:10px 16px;white-space:nowrap;text-align:center}.bline.wide{display:block}
.csv{background:#18181b;color:#e4e4e7;border-radius:12px;padding:14px 16px;font-size:12.5px;line-height:1.6;width:620px;white-space:pre}
.menu{width:240px;padding:6px 0}.mrow{display:flex;justify-content:space-between;padding:9px 16px;font-size:14px;font-weight:500;color:#27272a}
.mrow.new{outline-offset:-3px;border-radius:6px}.pill{background:#fee2e2;color:#991b1b;border-radius:999px;font-size:11px;font-weight:700;padding:2px 8px}
`;

const html = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${css}</style></head><body>
<h1>Lot L — Pilotage, pour les opérateurs : la maquette (L0)</h1>
<p class="sub">Une page nouvelle, <b>/pilotage</b>, que seuls les comptes opérateur ouvrent (introuvable pour tout autre compte, comme « Erreurs »). Pour un mois choisi : une section par espace, une ligne par compteur, la colonne « Total » puis une colonne par agence. Rien qui désigne un client ni un dossier : la base ne rend à la page que des nombres déjà comptés. Le cadre orange marque une ligne que la demande ne cite pas, proposée. Les agences autres que Start Academy et tous les chiffres sont inventés.</p>

<div class="part">1 · La page, sur ordinateur</div>
<div class="layout">
  <div class="col"><div class="ftitle">/pilotage · un mois, toutes les agences</div>${pageDesktop}</div>
  <div class="notes">
    ${note('<b>Un mois civil</b>, à l’heure de Paris ; à l’ouverture, le mois en cours (« au 9 »). Les flèches passent au mois d’avant ou d’après ; la liste remonte au premier mois où une agence existait.')}
    ${note('<b>Chaque fait se range au mois où il a eu lieu</b> : un dossier au jour de sa création, un Live au jour où il a commencé, un mandat au jour de sa signature, une vente au jour de l’acte, une visite au jour où elle est faite. Une ligne ne suit donc pas un même groupe de dossiers d’un bout à l’autre.')}
    ${note('<b>Les prix</b> : la médiane, pour qu’une villa ne tire pas tout ; « Du départ au mandat » (proposée) dit le chemin du prix, dossier par dossier, ce que des médianes de biens différents ne disent pas.')}
    ${note('<b>« &lt; 3 »</b> : sous trois dossiers dans le mois, un prix, un écart ou un délai n’est pas montré pour une agence (choix par défaut, question 1) ; le total le compte.')}
    ${note('<b>Ne comptent jamais</b> : l’agence de démonstration, l’agence des tests (reconnue à son nom, « TEST AUTOMATIQUE… », comme le nettoyage des tests), les dossiers d’exemple, et les dossiers et fiches archivés, comme sur le tableau du manager. Archiver plus tard un dossier fait donc baisser le chiffre d’un mois passé.')}
    ${note('<b>Les comptes actifs</b> sont l’état du jour : la base ne garde pas l’historique des connexions. La ligne ne se remplit que pour le mois en cours (« — » sur un mois passé). De même, la part du forfait se lit sur les plafonds d’aujourd’hui.')}
    ${note('<b>Raisons de refus</b> : les « Pas pour moi » de l’acquéreur (présentation, lien) et, après une visite « Pas pour moi », ce qui l’a gêné. Une raison que personne n’a donnée dans le mois n’a pas de ligne. Un bien que le conseiller a écarté pour lui n’est pas un refus de l’acquéreur : il n’y est pas.')}
    ${note('<b>Prospection</b> : un bien compte une fois, même retenu dans deux mandats ou démarché à la fois pour un vendeur et pour un acquéreur.')}
    ${note('<b>Le seul bouton plein</b> est « Exporter en CSV » : il n’y a rien d’autre à faire sur la page (M146).')}
  </div>
</div>

<div class="part">2 · Le menu du compte, l’export, le téléphone</div>
<div class="layout">
  <div class="col"><div class="ftitle">Menu du compte d’un opérateur</div>${menu}</div>
  <div class="col"><div class="ftitle">Le fichier CSV · tous les mois, toutes les agences</div>${csv}</div>
  <div class="col"><div class="ftitle">Sur téléphone</div>${pagePhone}</div>
  <div class="notes">
    ${note('<b>« Pilotage »</b> rejoint « Erreurs » dans le menu du compte, pour les opérateurs seulement ; aucun autre compte ne voit l’entrée.')}
    ${note('<b>Sur tablette</b>, la page de l’ordinateur ; quand les agences ne tiennent pas, le tableau glisse de côté, la colonne des libellés reste.')}
    ${note('<b>Le CSV</b> : une ligne par mois et par agence (et « Total »), une colonne par compteur, tous les mois ; point-virgule et virgule décimale, comme l’export du comparatif (M110) ; montants en euros entiers, coûts au centime ; une valeur non montrée (« &lt; 3 ») reste vide dans le fichier aussi.')}
  </div>
</div>
</body></html>`;

// Les espaces insécables du français, dans le texte seulement (pas dans le style).
const [head, body] = html.split('<body>');
const typographic = body
  .replace(/ ([:;?!])(?=[\s<])/g, (_, mark) => (mark === ':' ? ' :' : ` ${mark}`))
  .replace(/« /g, '« ')
  .replace(/ »/g, ' »');
const out = join(here, 'L0-pilotage.html');
writeFileSync(out, `${head}<body>${typographic}`);
if (process.argv.includes('--png')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 });
  await page.goto(pathToFileURL(out).href);
  await page.waitForTimeout(500);
  await page.screenshot({ path: out.replace(/\.html$/, '.png'), fullPage: true });
  await browser.close();
}
console.log(out);
