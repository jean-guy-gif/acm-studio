// Lot « Quartier » (retours de Jean-Guy du 10/12) — les trois maquettes, avant le code :
//   Q1 · le quartier, première étape de « Votre décision de prix », les ventes cochées une par une ;
//   Q2 · la page « Ventes » de l'Étude de marché, au visuel du Dossier d'adresse ;
//   Q3 · la page « Risques » de l'Étude de marché, au visuel du Dossier d'adresse.
// Le modèle visuel : reference-dossier-adresse.pdf, pages 4, 7, 8 et 9 (jamais commité).
// Les données : la vue « bien-client » d'exemple d'Academia (missions/academia-api-laurent/,
// un appartement de 4 pièces et 80 m² à Cagnes-sur-Mer, 37 ventes reçues) — rien d'inventé côté
// quartier ; le conseiller (« Claire Dumas ») et le prix des concurrents sont des exemples.
//
//   node missions/maquettes/lot-quartier/Q-generateur.mjs --png
//
// Écrit Q1-choix-du-quartier, Q2-etude-ventes, Q3-etude-risques (.html et .png) à côté de ce
// fichier.

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const FONTS = pathToFileURL(join(here, '../../../src/features/branding/fonts')).href;
const view = JSON.parse(
  readFileSync(join(here, '../../academia-api-laurent/exemple-bien-client.json'), 'utf8'),
);
const { ventes, risques } = view.blocs;

// ─── Données ─────────────────────────────────────────────────────────────────────────────────────
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const month = (ym) => `${MONTHS[Number(ym.slice(5, 7)) - 1]} ${ym.slice(0, 4)}`;
const shortMonth = (ym) => `${ym.slice(5, 7)}/${ym.slice(0, 4)}`;
const euro = (n) => `${Math.round(n).toLocaleString('fr-FR').replace(/ /g, ' ')} €`;
// Correctifs 161 — la rue inventée du dossier de démonstration d'Academia ne s'écrit nulle part.
const street = (sale) => (/d[ée]monstration/i.test(sale.rue ?? '') ? null : sale.rue);
const SUBJECT = { rooms: 4, surface: 80 };
const gap = (a, b) => (a == null || b == null ? Infinity : Math.abs(a - b));
const order = ventes.liste
  .map((sale, index) => ({ sale, index }))
  .sort(
    (a, b) =>
      gap(a.sale.pieces, SUBJECT.rooms) - gap(b.sale.pieces, SUBJECT.rooms) ||
      gap(a.sale.surface, SUBJECT.surface) - gap(b.sale.surface, SUBJECT.surface) ||
      b.sale.mois.localeCompare(a.sale.mois) ||
      a.index - b.index,
  );
const proposed = new Set(order.slice(0, 6).map((entry) => entry.index));
// Dans la maquette, le conseiller a décoché une des six et coché une autre : il en montre six.
const untick = order[5].index;
const tick = order[8].index;
const checked = new Set([...proposed].filter((i) => i !== untick).concat([tick]));
const kept = ventes.liste
  .map((sale, index) => ({ sale, index }))
  .filter((entry) => checked.has(entry.index))
  .sort((a, b) => b.sale.mois.localeCompare(a.sale.mois));
const prices = ventes.liste.map((sale) => sale.prix);
const roomsSeen = [...new Set(ventes.liste.map((s) => s.pieces))].sort((a, b) => a - b);
const keptSurfaces = kept.map((k) => k.sale.surface);
const keptRooms = [...new Set(kept.map((k) => k.sale.pieces))].sort((a, b) => a - b);

// ─── Le style ────────────────────────────────────────────────────────────────────────────────────
const note = (html) => `<div class="note">${html}</div>`;
const css = `
@font-face{font-family:Rajdhani;font-weight:700;src:url(${FONTS}/rajdhani/rajdhani-latin-700.woff2)}
@font-face{font-family:Montserrat;font-weight:100 900;src:url(${FONTS}/montserrat/montserrat-latin.woff2)}
*{box-sizing:border-box;margin:0;padding:0}
body{font-family:Montserrat,Arial,sans-serif;color:#18181b;background:#d4d4d8;padding:28px;display:flex;flex-direction:column;gap:22px}
h1{font-size:24px}.sub{font-size:14px;color:#3f3f46;max-width:1500px;line-height:1.5}
.part{font-family:Rajdhani;font-size:26px;color:#003a57;border-top:2px solid #a1a1aa;padding-top:14px}
.layout{display:flex;gap:22px;align-items:flex-start}.col{display:flex;flex-direction:column;gap:6px}.ftitle{font-size:13px;font-weight:700;color:#3f3f46}
.notes{width:420px;flex:none;display:flex;flex-direction:column;gap:10px}
.note{background:#fef6c7;border:1px solid #e8cf5a;border-radius:10px;padding:11px 13px;font-size:12.5px;line-height:1.5;color:#3d3200}
.note.before{background:#f4f4f5;border-color:#d4d4d8;color:#3f3f46}
.page{background:#f2f4f8;border-radius:18px;padding:22px;display:flex;flex-direction:column;gap:16px}
.page.desk{width:1040px}.page.phone{width:390px;padding:14px}
.card{background:#fff;border:1px solid #e4e4e7;border-radius:18px;box-shadow:0 1px 3px rgba(0,0,0,.05);padding:20px 22px;display:flex;flex-direction:column;gap:14px}
.sectionTitle{font-family:Rajdhani;font-size:24px;color:#003a57}
.hint{font-size:12.5px;color:#71717a;line-height:1.5}
.steps{display:flex;gap:10px;align-items:center;font-size:13px;font-weight:600;color:#52525b}
.steps .dot{width:24px;height:24px;border-radius:999px;display:inline-flex;align-items:center;justify-content:center;font-size:12px;font-weight:800;background:#e4e4e7;color:#3f3f46;margin-right:6px}
.steps .on .dot{background:#00527a;color:#fff}.steps .on{color:#00527a}.steps .line{flex:none;width:40px;height:2px;background:#d4d4d8}
.step{border:1px solid #e4e4e7;border-radius:14px;padding:14px 16px;display:flex;flex-direction:column;gap:10px}
.step.cur{border-color:#00527a55;background:#f6fafc}
.stepHead{display:flex;justify-content:space-between;align-items:baseline;gap:12px}
.stepHead b{font-size:15px}.stepHead span{font-size:12px;color:#71717a}
.blk{display:flex;align-items:flex-start;gap:10px;border:1px solid #e4e4e7;border-radius:12px;padding:10px 12px;background:#fff}
.blk.on{border-color:#00527a66;background:#f0f7fb}
.box{width:16px;height:16px;border:1.5px solid #71717a;border-radius:4px;flex:none;margin-top:2px;display:inline-flex;align-items:center;justify-content:center;font-size:11px;color:#fff;background:#fff}
.box.on{background:#00527a;border-color:#00527a}.box.on::after{content:'✓'}
.blk .name{font-weight:700;font-size:13.5px}.blk .head{font-size:12.5px;color:#52525b}
.blk .where{margin-left:auto;flex:none;font-size:11px;background:#e6f0f6;color:#00527a;border-radius:999px;padding:2px 8px}
.sales{width:100%;border-collapse:collapse;font-size:12.5px;margin-top:4px}
.sales th{font-size:11px;font-weight:700;color:#71717a;text-align:left;padding:4px 6px;border-bottom:1px solid #e4e4e7}
.sales td{padding:6px;border-bottom:1px solid #f4f4f5;vertical-align:top}
.sales td.r,.sales th.r{text-align:right;white-space:nowrap}
.sales tr.on td{background:#f0f7fb}.sales .small{display:block;font-size:11px;color:#71717a}
.tag{font-size:10.5px;font-weight:700;color:#00527a;background:#e6f0f6;border-radius:999px;padding:1px 7px;margin-left:6px;white-space:nowrap}
.tag.grey{color:#71717a;background:#f4f4f5}
.pills{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.pill{font-size:12px;font-weight:600;border:1px solid #d4d4d8;border-radius:999px;padding:4px 11px;background:#fff}.pill.on{background:#e6f0f6;border-color:#9cc3d8;color:#00527a}
.link{color:#00527a;font-weight:600;font-size:12.5px;text-decoration:underline}
.count{font-size:13px;font-weight:700;color:#00527a}
.bfill{background:#00527a;color:#fff;font-weight:700;font-size:14px;border-radius:12px;padding:11px 20px;white-space:nowrap;text-align:center;display:inline-block}
.bline{background:#fff;color:#18181b;border:1px solid #d4d4d8;font-size:13px;font-weight:600;border-radius:12px;padding:9px 15px;white-space:nowrap;text-align:center;display:inline-block}
.field{display:flex;flex-direction:column;gap:4px}.field label{font-size:12.5px;font-weight:700}.input{border:1px solid #d4d4d8;border-radius:10px;padding:9px 12px;font-size:14px;background:#fff}.input.area{height:64px;color:#71717a;font-size:13px}
.shown{font-size:11px;color:#71717a}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.state{border:1px dashed #a1a1aa;border-radius:12px;padding:12px 14px;display:flex;flex-direction:column;gap:8px;background:#fff;font-size:13px;line-height:1.5}
.new{outline:3px solid #f59e0b;outline-offset:2px}
.salecard{border:1px solid #e4e4e7;border-radius:12px;padding:9px 10px;display:flex;gap:9px;background:#fff;font-size:12.5px;width:100%}.salecard.on{background:#f0f7fb;border-color:#00527a55}
/* La page A4 de l'Étude, au visuel du Dossier d'adresse. */
.a4{width:794px;height:1123px;background:#fff;position:relative;box-shadow:0 2px 10px rgba(0,0,0,.18);font-family:Montserrat,Arial,sans-serif;color:#12191f;display:flex;flex-direction:column}
.band{background:#e4e8e5;padding:44px 52px 34px;display:flex;flex-direction:column;gap:12px}
.band h2{font-size:31px;line-height:1.12;font-weight:800;letter-spacing:-.01em;max-width:640px}
.band .lead{font-size:14.5px;line-height:1.5;color:#2b333a;max-width:620px}
.big{display:grid;grid-template-columns:repeat(3,1fr);gap:20px;margin-top:10px}
.big b{display:block;font-size:42px;font-weight:800;letter-spacing:-.02em;line-height:1.05}.big span{font-size:12.5px;color:#4b555d;line-height:1.35}
.body{padding:26px 52px 0;display:flex;flex-direction:column;gap:14px;flex:1}
.body h3{font-size:17.5px;font-weight:800;line-height:1.25}
.lt{width:100%;border-collapse:collapse;font-size:12.5px}
.lt th{font-size:11px;font-weight:600;color:#4b555d;text-align:left;padding:0 0 6px;border-bottom:1.5px solid #12191f}
.lt th.r,.lt td.r{text-align:right;white-space:nowrap}
.lt td{padding:9px 8px 9px 0;border-bottom:1px solid #d6dbd8;vertical-align:top}
.lt td .small{display:block;font-size:10.5px;color:#5f6970;margin-top:1px}
.footnote{font-size:10.5px;color:#4b555d;display:flex;gap:6px;align-items:flex-start}.footnote i{color:#e0620e;font-style:normal}
.avis{border-top:1.5px solid #12191f;padding-top:14px;display:flex;gap:16px;align-items:flex-start;margin-top:8px}
.avis .ini{width:42px;height:42px;border-radius:999px;background:#e8d33a;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;flex:none}
.avis small{display:block;font-size:11px;color:#4b555d;margin-bottom:3px}.avis p{font-size:15px;font-weight:700;line-height:1.4}
.src{font-size:10px;color:#4b555d;line-height:1.45;margin-top:6px}
.pfoot{margin:auto 52px 26px;border-top:1px solid #d6dbd8;padding-top:9px;display:flex;justify-content:space-between;font-size:10.5px;color:#4b555d}
.pfoot .logo{display:inline-block;width:12px;height:12px;background:#2f3fd1;border-radius:2px;margin-right:6px;vertical-align:-1px}
.cat{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:6px}
.cat b{display:block;font-size:30px;font-weight:800;line-height:1.05}.cat span{font-size:11.5px;color:#4b555d;line-height:1.35}
.risks{display:grid;grid-template-columns:1fr 1fr;gap:0 26px}
.risk{border-bottom:1px solid #d6dbd8;padding:10px 0 12px;display:flex;flex-direction:column;gap:5px}
.risk h4{font-size:13.5px;font-weight:800}.risk .cap{font-size:12px;color:#2b333a}.risk .scale{font-size:10.5px;color:#5f6970}
.gauge{display:flex;gap:5px;align-items:center}.gauge i{width:34px;height:11px;border-radius:3px;border:1.5px solid #12191f;display:inline-block}.gauge i.f{background:#12191f}.gauge b{font-size:12px;margin-left:6px}
.talk{display:grid;grid-template-columns:repeat(3,1fr);gap:16px}
.talk div{border-top:1px solid #d6dbd8;padding-top:7px}.talk b{display:block;font-size:17px;color:#2f3fd1}.talk h5{font-size:13px;font-weight:800;margin:2px 0 3px}.talk p{font-size:11px;line-height:1.45;color:#2b333a}
`;

const typographic = (html) => {
  const [head, body] = html.split('<body>');
  return `${head}<body>${body
    .replace(/ ([:;?!])(?=[\s<])/g, (_, mark) => (mark === ':' ? ' :' : ` ${mark}`))
    .replace(/« /g, '« ')
    .replace(/ »/g, ' »')}`;
};

// ─── Q1 · l'étape du quartier dans « Votre décision de prix » ────────────────────────────────────
const saleRow = ({ sale, index }) => {
  const on = checked.has(index);
  const was = proposed.has(index);
  return `<tr class="${on ? 'on' : ''}"><td><span class="box ${on ? 'on' : ''}"></span></td>
    <td>${shortMonth(sale.mois)}</td>
    <td>${street(sale) ?? '<span class="small">rue non écrite</span>'}<span class="small">à ${sale.distance} m</span></td>
    <td>${sale.pieces} pièces, ${sale.surface} m²${was ? '<span class="tag">proposée</span>' : ''}</td>
    <td class="r">${euro(sale.prix)}</td>
    <td class="r" style="color:#71717a">${euro(sale.prix / sale.surface)}/m²</td></tr>`;
};
const firstRows = order.slice(0, 12).map(({ index }) => ({ sale: ventes.liste[index], index }));

const decisionCard = `
<div class="card">
  <div>
    <div class="sectionTitle">Votre décision de prix</div>
    <p class="hint">Ce que vous direz au vendeur à la fin du Live&nbsp;: d’abord ce qu’il verra du quartier, puis votre prix.</p>
  </div>
  <div class="steps"><span class="on"><span class="dot">1</span>Le quartier montré au vendeur</span><span class="line"></span><span><span class="dot">2</span>Votre prix</span></div>

  <div class="step cur new">
    <div class="stepHead"><b>1 · Le quartier montré au vendeur</b><span>Dossier d’adresse d’Academia · calculé le 7 octobre 2026</span></div>
    <p class="hint">Cochez ce que le vendeur verra. Chaque bloc coché devient un écran du Live et une page de l’Étude de marché et de la synthèse. Jamais la valeur indicative, jamais le DPE.</p>
    <div class="blk"><span class="box"></span><div><div class="name">Urbanisme</div><div class="head">Rien de relevé sur la parcelle ni à moins de 40 m.</div></div><span class="where">après «&nbsp;Votre valeur perçue&nbsp;»</span></div>
    <div class="blk on"><span class="box on"></span><div><div class="name">Risques</div><div class="head">Séisme et argiles&nbsp;: un niveau moyen.</div></div><span class="where">après «&nbsp;Votre valeur perçue&nbsp;»</span></div>
    <div class="blk"><span class="box"></span><div><div class="name">Population</div><div class="head">1 120 habitants autour de votre bien.</div></div><span class="where">après «&nbsp;Votre valeur perçue&nbsp;»</span></div>
    <div class="blk on"><span class="box on"></span><div><div class="name">Permis de construire</div><div class="head">Deux permis de construire à moins de 300 m.</div></div><span class="where">après «&nbsp;Votre valeur perçue&nbsp;»</span></div>
    <div class="blk on new" style="flex-direction:column;gap:8px">
      <div style="display:flex;gap:10px;width:100%"><span class="box on"></span><div><div class="name">Ventes réelles autour du bien</div><div class="head">${ventes.liste.length} appartements de ${ventes.surfaceMin} à ${ventes.surfaceMax} m² vendus à moins de ${ventes.anneau} m depuis 2021.</div></div><span class="where">à la fin, avec «&nbsp;Analyse des prix&nbsp;»</span></div>
      <div style="width:100%;padding-left:26px;display:flex;flex-direction:column;gap:8px">
        <div class="pills"><span class="count">${checked.size} ventes cochées sur ${ventes.liste.length}</span><span class="pill on">Toutes · ${ventes.liste.length}</span><span class="pill">Cochées · ${checked.size}</span><span class="link">Revenir aux six proposées</span></div>
        <p class="hint">Rangées de la plus ressemblante à votre bien à la moins ressemblante (pièces, puis surface, puis la plus récente). «&nbsp;Proposée&nbsp;» : les six qu’ACM coche d’avance. Le prix au m² est pour vous seul : le vendeur ne le voit jamais.</p>
        <table class="sales"><thead><tr><th></th><th>Mois</th><th>Rue</th><th>Le bien vendu</th><th class="r">Prix</th><th class="r">Au m², pour vous</th></tr></thead>
        <tbody>${firstRows.map(saleRow).join('')}</tbody></table>
        <span class="link">Voir les ${ventes.liste.length - 12} autres ventes</span>
      </div>
    </div>
    <div class="blk" style="opacity:.6"><span class="box" style="border-style:dashed"></span><div><div class="name">Copropriété</div><div class="head">non vérifiée par la source : jamais proposée au vendeur</div></div></div>
    <div class="count">3 écrans ajoutés au Live · environ 4 minutes de plus</div>
    <p class="hint">Ordre au Live : Introduction → Votre bien → Votre valeur perçue → <b>urbanisme, risques, population, permis cochés</b> → les concurrents → … → <b>les ventes cochées</b> → Analyse des prix → Conclusion.</p>
    <div><span class="bline">Enregistrer le choix du quartier</span> <span class="hint" style="margin-left:8px">Choix enregistré il y a 2 minutes</span></div>
  </div>

  <div class="step">
    <div class="stepHead"><b>2 · Votre prix</b><span>Affiché au vendeur à la fin du Live</span></div>
    <div class="grid2">
      <div class="field"><label>Prix des concurrents (calculé, modifiable)</label><div class="input">342 000 €</div><span class="shown">Prix médian au m² × 80 m² · Affiché au vendeur</span></div>
      <div class="field"><label>Votre analyse de valeur</label><div class="input">355 000 €</div><span class="shown">Affiché au vendeur</span></div>
    </div>
    <div class="field"><label>Justification</label><div class="input area">Votre appartement est mieux exposé que la plupart des concurrents…</div><span class="shown">Affiché au vendeur</span></div>
    <div><span class="bfill">Enregistrer la décision</span></div>
  </div>
</div>`;

const states = `
<div class="col" style="gap:10px;width:470px">
  <div class="ftitle">Les autres états de l’étape 1</div>
  <div class="state"><b>Le Dossier d’adresse n’est pas encore créé</b>Le vendeur ne verra rien du quartier tant qu’Academia n’a pas préparé le dossier de cette adresse : 4 chemin des Collettes, 06800 Cagnes-sur-Mer.<div><span class="bline">Créer le Dossier d’adresse</span> <span class="link" style="margin-left:10px">Passer à votre prix</span></div></div>
  <div class="state"><b>Academia prépare le dossier</b>Entre 20 et 60 secondes : la page vérifie seule toutes les 5 secondes, deux minutes au plus, puis «&nbsp;Vérifier maintenant&nbsp;». Vous pouvez fixer votre prix en attendant.</div>
  <div class="state"><b>Sans adresse, ou sans type, pièces ou surface</b>Ajoutez l’adresse du bien (ou son type, ses pièces, sa surface) : le Dossier d’adresse se calcule pour ce bien. <span class="link">Compléter le bien vendeur</span></div>
  <div class="state"><b>Le Live a commencé</b>Le quartier montré au vendeur ne se modifie plus : l’étape se lit grisée, les ventes cochées en tête. Votre prix reste modifiable jusqu’à la conclusion.</div>
  <div class="state"><b>Le bien a changé depuis le choix</b>L’adresse, le type, les pièces ou la surface du bien ont changé : le choix n’est plus montré au vendeur. Cochez de nouveau, puis enregistrez.</div>
</div>`;

const phone = `
<div class="page phone">
  <div class="card" style="padding:14px;gap:10px">
    <div class="sectionTitle" style="font-size:21px">Votre décision de prix</div>
    <div class="steps" style="font-size:12px"><span class="on"><span class="dot">1</span>Le quartier</span><span class="line" style="width:18px"></span><span><span class="dot">2</span>Votre prix</span></div>
    <div class="blk on"><span class="box on"></span><div><div class="name">Risques</div><div class="head">Séisme et argiles : un niveau moyen.</div></div></div>
    <div class="blk on" style="flex-direction:column;gap:6px"><div style="display:flex;gap:10px"><span class="box on"></span><div><div class="name">Ventes réelles</div><div class="head">${checked.size} cochées sur ${ventes.liste.length}</div></div></div>
      ${firstRows
        .slice(0, 4)
        .map(
          ({ sale, index }) =>
            `<div class="salecard ${checked.has(index) ? 'on' : ''}"><span class="box ${checked.has(index) ? 'on' : ''}"></span><div><b>${euro(sale.prix)}</b> · ${shortMonth(sale.mois)}<span class="small" style="display:block;color:#52525b">${sale.pieces} pièces, ${sale.surface} m² · ${street(sale) ?? ''} à ${sale.distance} m</span></div></div>`,
        )
        .join('')}
      <span class="link">Voir les ${ventes.liste.length - 4} autres ventes</span></div>
    <span class="bline">Enregistrer le choix du quartier</span>
    <div class="step" style="padding:10px"><b style="font-size:14px">2 · Votre prix</b><span class="hint">Prix des concurrents, votre analyse, la justification…</span></div>
  </div>
</div>`;

const q1 = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${css}</style></head><body>
<h1>Lot Quartier — Q1 · Le quartier, première étape de «&nbsp;Votre décision de prix&nbsp;»</h1>
<p class="sub">Sur «&nbsp;Avant le rendez-vous&nbsp;», le bloc «&nbsp;Ce que verra le vendeur&nbsp;: le quartier&nbsp;» quitte sa place au-dessus de la décision et devient l’étape 1 de «&nbsp;Votre décision de prix&nbsp;», avant la saisie du prix. Le bloc «&nbsp;Ventes réelles&nbsp;» s’ouvre&nbsp;: toutes les ventes reçues d’Academia, à cocher une par une, les six qu’ACM retient aujourd’hui précochées. Données&nbsp;: la vue «&nbsp;bien-client&nbsp;» d’exemple d’Academia (37 ventes, Cagnes-sur-Mer). Le cadre orange marque ce qui change.</p>

<div class="part">1 · Sur ordinateur et tablette</div>
<div class="layout">
  <div class="col"><div class="ftitle">Avant le rendez-vous · «&nbsp;Votre décision de prix&nbsp;»</div><div class="page desk">${decisionCard}</div></div>
  <div class="notes">
    ${note('<b>Avant</b> : le quartier était un bloc à part, au-dessus de la décision, que rien n’annonçait ; la ligne «&nbsp;Ventes réelles&nbsp;» se cochait en entier, puis ACM retenait seul six ventes pour l’Étude, et le Live les montrait toutes.').replace('class="note"', 'class="note before"')}
    ${note('<b>Une étape, puis l’autre</b> : «&nbsp;1 · Le quartier montré au vendeur&nbsp;», puis «&nbsp;2 · Votre prix&nbsp;». Les deux restent visibles et s’enregistrent chacune par son bouton : le quartier se fige au début du Live, le prix à la conclusion (M159, M111). Le seul bouton plein reste «&nbsp;Enregistrer la décision&nbsp;» (M146).')}
    ${note('<b>Les ventes une par une</b> : toutes celles qu’Academia a rendues (37 ici, 50 au plus), rangées de la plus ressemblante à la moins ressemblante, la règle qui choisit les six d’aujourd’hui (pièces, puis surface, puis la plus récente). Les six sont cochées d’avance et marquées «&nbsp;proposée&nbsp;» ; «&nbsp;Revenir aux six proposées&nbsp;» les recoche. Douze lignes, puis «&nbsp;Voir les 25 autres ventes&nbsp;».')}
    ${note('<b>Le vendeur voit exactement les ventes cochées</b>, au Live, dans l’Étude et dans la synthèse ; le texte suit leur nombre («&nbsp;Les six ventes que j’ai retenues…&nbsp;», «&nbsp;La vente que j’ai retenue&nbsp;»). Le bloc coché sans aucune vente cochée ne s’enregistre pas : «&nbsp;Cochez au moins une vente, ou décochez le bloc&nbsp;».')}
    ${note('<b>Le prix au m²</b>, colonne grise, est pour le conseiller seul, pour choisir : il ne part jamais vers le vendeur (règles des 14 et 17/11). À retirer si vous ne le voulez pas.')}
    ${note('<b>La rue inventée</b> du dossier de démonstration d’Academia ne s’écrit pas : «&nbsp;rue non écrite&nbsp;», la distance seule (Correctifs 161). Une vraie adresse n’a jamais de numéro.')}
  </div>
</div>

<div class="part">2 · Quand le Dossier d’adresse n’est pas prêt · sur téléphone</div>
<div class="layout">
  ${states}
  <div class="col"><div class="ftitle">Sur téléphone</div>${phone}</div>
  <div class="notes">
    ${note('<b>«&nbsp;Créer le Dossier d’adresse&nbsp;»</b>, en contour, fait sur place la demande que fait aujourd’hui la carte «&nbsp;Le bien dans Academia&nbsp;» de Bien vendeur (M157, M161) : même adresse, mêmes messages d’attente, d’échec et de plafond. «&nbsp;Passer à votre prix&nbsp;» : le prix ne l’attend jamais.')}
    ${note('<b>Pour une agence sans l’API d’Academia</b>, l’étape 1 n’apparaît pas : la décision de prix est celle d’aujourd’hui.')}
    ${note('<b>Sur téléphone</b>, une vente est une carte (le prix, le mois, puis les pièces, la surface, la rue et la distance), à cocher d’un toucher.')}
  </div>
</div>
</body></html>`;

// ─── Q2 · la page « Ventes » de l'Étude ──────────────────────────────────────────────────────────
const word = ['zéro', 'une', 'deux', 'trois', 'quatre', 'cinq', 'six', 'sept', 'huit', 'neuf', 'dix'];
const nKept = kept.length;
const pageFoot = (n) =>
  `<div class="pfoot"><span><span class="logo"></span>L’Étude de marché, Cagnes-sur-Mer</span><b>${n} / 7</b></div>`;
const avis = (text) =>
  `<div class="avis"><span class="ini">CD</span><div><small>L’avis de Claire Dumas</small><p>${text}</p></div></div>`;

const salesPage = `
<div class="a4">
  <div class="band">
    <h2>${ventes.liste.length} appartements de ${ventes.surfaceMin} à ${ventes.surfaceMax} m² se sont vendus autour de chez vous depuis 2021</h2>
    <p class="lead">À moins de ${ventes.anneau} m de votre appartement, de ${roomsSeen[0]} à ${roomsSeen[roomsSeen.length - 1]} pièces. Des prix signés chez le notaire, de ${euro(Math.min(...prices))} à ${euro(Math.max(...prices))}.</p>
    <div class="big">
      <div><b>${ventes.liste.length}</b><span>ventes d’appartements de ${ventes.surfaceMin} à ${ventes.surfaceMax} m²</span></div>
      <div><b>${ventes.anneau} m</b><span>autour de chez vous</span></div>
      <div><b>2021</b><span>les ventes sont comptées depuis cette année</span></div>
    </div>
  </div>
  <div class="body">
    <h3>Les ${word[nKept]} ventes que j’ai retenues pour votre appartement</h3>
    <table class="lt"><thead><tr><th>Date</th><th>Rue</th><th>Le bien vendu</th><th class="r">Prix</th></tr></thead><tbody>
    ${kept
      .map(
        ({ sale }) =>
          `<tr><td>${month(sale.mois)}</td><td>${street(sale) ?? ''}<span class="small">à ${sale.distance} m</span></td><td>Appartement de ${sale.surface} m², ${sale.pieces} pièces</td><td class="r">${euro(sale.prix)}</td></tr>`,
      )
      .join('')}
    </tbody></table>
    <p class="footnote"><i>◆</i>Choisies une à une parmi les ${ventes.liste.length} ventes. Des prix de vente réels, pas des prix d’annonce ; une vente ancienne s’est signée aux prix de son année.</p>
    ${avis(`Ces ${word[nKept]} appartements ressemblent au vôtre : ${keptRooms.join(' ou ')} pièces, de ${Math.min(...keptSurfaces)} à ${Math.max(...keptSurfaces)} m². Nous les regardons ensemble, un par un : surface, étage, état, date de la vente.`)}
    <p class="src">Ventes : DVF (DGFiP), ventes de logements anciens, telles qu’au 7 octobre 2026. Actes signés chez le notaire, publiés par l’État, sans nom de vendeur ni d’acheteur.</p>
  </div>
  ${pageFoot(4)}
</div>`;

const q2 = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${css}</style></head><body>
<h1>Lot Quartier — Q2 · L’Étude de marché, la page «&nbsp;Ventes&nbsp;»</h1>
<p class="sub">Au visuel du Dossier d’adresse (modèle, page 4)&nbsp;: le bandeau gris, le grand titre, les grands chiffres, le tableau, «&nbsp;L’avis de…&nbsp;», la source. Une page à elle. Les ventes montrées sont exactement celles cochées dans Q1 (ici six, dont une ajoutée par le conseiller). Données&nbsp;: la vue «&nbsp;bien-client&nbsp;» d’exemple d’Academia.</p>
<div class="layout">
  <div class="col"><div class="ftitle">Page A4, à l’impression comme sur le lien</div>${salesPage}</div>
  <div class="notes">
    ${note('<b>Avant</b> : la page des ventes portait la frise de toutes les ventes (six numérotées) et le tableau des six qu’ACM choisissait seul, «&nbsp;Choisies d’abord sur le nombre de pièces, puis sur la surface&nbsp;».').replace('class="note"', 'class="note before"')}
    ${note('<b>Le grand titre</b> dit toutes les ventes reçues (37), avec leur type et leur fourchette de surface (Correctifs 161) ; <b>le tableau</b> dit les ventes cochées, et son titre suit leur nombre : «&nbsp;Les six ventes que j’ai retenues…&nbsp;», «&nbsp;La vente que j’ai retenue…&nbsp;».')}
    ${note('<b>Ce qui n’y est pas, et n’y sera pas</b> (règles des 14 et 17/11) : le numéro de rue (la rue et la distance seules), le prix au m², une médiane ou une moyenne, le DPE, la valeur indicative.')}
    ${note('<b>La frise des ventes</b> quitte cette page de l’Étude (le modèle n’en a pas, et le graphique attend l’API) ; elle reste au Live, avec les seules ventes cochées. Choix par défaut, à corriger si vous la voulez.')}
    ${note('<b>«&nbsp;L’avis de Claire Dumas&nbsp;»</b>, jamais «&nbsp;votre conseiller&nbsp;» (le modèle l’écrit) : un mot qui dirait son genre (décision du 20/11). L’initiale reprend la forme du modèle, aux couleurs de l’agence à l’impression.')}
    ${note('<b>Une page par bloc coché</b> : les ventes, les permis, les risques, l’urbanisme, la population, la copropriété, chacun sa page, dans cet ordre ; le résumé et «&nbsp;La suite&nbsp;» comptent les pages.')}
  </div>
</div>
</body></html>`;

// ─── Q3 · la page « Risques » de l'Étude ─────────────────────────────────────────────────────────
const gauge = (level, of) =>
  `<span class="gauge">${Array.from({ length: of }, (_, i) => `<i class="${i < level ? 'f' : ''}"></i>`).join('')}<b>${level} sur ${of}</b></span>`;
const catTypes = Object.entries(risques.catastrophesNaturelles.types);
// Les sortes de catastrophe telles que Géorisques les nomme, accordées au nombre.
const CAT_NAMES = {
  'Inondations et/ou Coulées de Boue': ['inondation et coulée de boue', 'inondations et coulées de boue'],
  'Mouvement de Terrain': ['mouvement de terrain', 'mouvements de terrain'],
};
const catName = (name, count) => (CAT_NAMES[name] ?? [name.toLowerCase(), name.toLowerCase()])[count > 1 ? 1 : 0];
const risksPage = `
<div class="a4">
  <div class="band">
    <h2>Quatre risques figureront dans le dossier de votre acheteur</h2>
    <p class="lead">Il les recevra avant de signer, dans l’état des risques. Les voici, tels que les cartes publiques les donnent pour votre adresse et votre commune.</p>
    <div class="cat">
      <div><b>${risques.catastrophesNaturelles.nombre}</b><span>catastrophes naturelles reconnues sur la commune, la dernière le 31 mars 2023</span></div>
      ${catTypes
        .map(
          ([name, count]) =>
            `<div><b>${count}</b><span>${catName(name, count)}</span></div>`,
        )
        .join('')}
    </div>
    <p class="lead" style="font-size:11px;color:#4b555d">Chaque catastrophe est reconnue par arrêté, sur toute la commune : elle ne dit pas ce que votre adresse a connu.</p>
  </div>
  <div class="body">
    <h3>Les risques permanents</h3>
    <div class="risks">
      <div class="risk"><h4>Inondation</h4><div class="cap">commune classée en territoire à risque important</div><div class="scale">Nice Cannes Mandelieu · dans la commune</div></div>
      <div class="risk"><h4>Argiles</h4>${gauge(2, 3)}<div class="cap">exposition moyenne</div><div class="scale">à l’adresse de votre appartement</div></div>
      <div class="risk"><h4>Séisme</h4>${gauge(4, 5)}<div class="cap">zone 4, «&nbsp;moyenne&nbsp;», sur une échelle de 1 à 5</div><div class="scale">dans la commune</div></div>
      <div class="risk"><h4>Radon</h4>${gauge(1, 3)}<div class="cap">catégorie 1, potentiel «&nbsp;faible&nbsp;»</div><div class="scale">dans la commune</div></div>
    </div>
    <h3 style="margin-top:6px">Comment en parler à un acheteur</h3>
    <div class="talk">
      <div><b>1</b><h5>Le dire en premier</h5><p>Un risque annoncé par le vendeur rassure ; découvert chez le notaire, il fait douter de tout le reste.</p></div>
      <div><b>2</b><h5>Montrer ce qui a été vécu</h5><p>Sinistres déclarés ou non, travaux faits : les faits comptent plus que la carte.</p></div>
      <div><b>3</b><h5>Préparer les papiers</h5><p>L’état des risques, les attestations d’assurance et, s’il y en a, les factures de travaux.</p></div>
    </div>
    ${avis('Votre commune est classée en territoire à risque important d’inondation : nous le dirons en premier, et vous me direz ce que vous avez vécu.')}
    <p class="src">Sources : Géorisques (ministère de la Transition écologique), tel qu’au 7 octobre 2026. Ce n’est pas l’état des risques officiel, à produire pour la vente.</p>
  </div>
  ${pageFoot(6)}
</div>`;

const q3 = `<!doctype html><html lang="fr"><head><meta charset="utf-8"><style>${css}</style></head><body>
<h1>Lot Quartier — Q3 · L’Étude de marché, la page «&nbsp;Risques&nbsp;»</h1>
<p class="sub">Au visuel du Dossier d’adresse (modèle, page 8)&nbsp;: le bandeau gris, le grand titre, les catastrophes naturelles en grands chiffres, les risques en jauges («&nbsp;2 sur 3&nbsp;», «&nbsp;4 sur 5&nbsp;»), «&nbsp;Comment en parler à un acheteur&nbsp;», «&nbsp;L’avis de…&nbsp;», la source. Données&nbsp;: la vue «&nbsp;bien-client&nbsp;» d’exemple d’Academia.</p>
<div class="layout">
  <div class="col"><div class="ftitle">Page A4, à l’impression comme sur le lien</div>${risksPage}</div>
  <div class="notes">
    ${note('<b>Avant</b> : les risques partageaient la page «&nbsp;Ce que votre acheteur demandera&nbsp;» avec l’urbanisme, les permis et les habitants, en texte, sans jauges ni dessins à l’impression (M163 A).').replace('class="note"', 'class="note before"')}
    ${note('<b>Le grand titre compte les risques montrés</b> : l’inondation si la commune est classée, les argiles, le séisme et le radon s’ils sont connus. Un risque absent n’a pas de case, jamais «&nbsp;—&nbsp;».')}
    ${note('<b>Chaque fait dit son échelle</b>, comme aujourd’hui (M159) : les argiles à l’adresse du bien ; le séisme, le radon, l’inondation et les catastrophes naturelles dans la commune. C’est pourquoi le titre de la section est «&nbsp;Les risques permanents&nbsp;», et non «&nbsp;à votre adresse&nbsp;» comme dans le modèle.')}
    ${note('<b>Les catastrophes naturelles</b> : le nombre total, la dernière date, et le nombre par sorte (ici 1 inondation et coulée de boue, 1 mouvement de terrain). Le nombre par sorte arrive déjà dans la vue d’Academia, mais ACM ne le garde pas aujourd’hui : il le gardera dans le choix enregistré. Le graphique par année du modèle attend l’API.')}
    ${note('<b>Les jauges</b> se lisent en noir et blanc (cases pleines et vides), aux couleurs de l’agence nulle part : un niveau de risque n’est pas une couleur de marque.')}
  </div>
</div>
</body></html>`;

const outputs = [
  ['Q1-choix-du-quartier.html', q1, 1600],
  ['Q2-etude-ventes.html', q2, 1340],
  ['Q3-etude-risques.html', q3, 1340],
];
for (const [name, html] of outputs) writeFileSync(join(here, name), typographic(html));
if (process.argv.includes('--png')) {
  const { chromium } = await import('playwright');
  const browser = await chromium.launch();
  for (const [name, , width] of outputs) {
    const page = await browser.newPage({ viewport: { width, height: 1200 }, deviceScaleFactor: 1 });
    await page.goto(pathToFileURL(join(here, name)).href);
    await page.waitForTimeout(500);
    await page.screenshot({ path: join(here, name.replace(/\.html$/, '.png')), fullPage: true });
    await page.close();
  }
  await browser.close();
}
console.log(outputs.map(([name]) => name).join('\n'));
