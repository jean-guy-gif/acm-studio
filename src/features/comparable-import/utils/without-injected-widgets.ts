// Lot « Point marché, trois corrections » (Jean-Guy, 09/12) — l'extension ACM lit la page telle que
// Chrome l'affiche chez le conseiller : une AUTRE extension peut y avoir injecté son propre bloc.
// Castorus (l'historique des prix des annonces) insère dans chaque annonce
// `<div id="castorus-injection-…"><castorus-webcomponent data-json="…">`, dont les données portent
// son tableau d'abonnement : « "prix":"30€/mois" ». Sur trois annonces SeLoger relues les 23/11,
// 25/11 et 02/12, la page du portail ne donnait plus de prix (ni titre, ni prix au m², ni date) et
// le lecteur générique « prix … € » a pris ces 30 € pour le prix du bien (mesuré le 09/12 dans le
// Chrome de Jean-Guy, Castorus installé). Ce que le portail n'a pas écrit lui-même ne se lit
// jamais : le bloc injecté est retiré avant toute lecture. Pur.

// Le composant seul, qui porte les données : son conteneur, laissé vide, ne dit rien. Jamais au-delà
// de la balise fermante du composant, pour ne rien emporter de la page.
const CASTORUS_COMPONENT = /<castorus-webcomponent\b[^>]*>[\s\S]*?<\/castorus-webcomponent>/gi;
const CASTORUS_UNCLOSED_COMPONENT = /<castorus-webcomponent\b[^>]*>/gi;

export function withoutInjectedWidgets(html: string): string {
  if (!/castorus-webcomponent/i.test(html)) {
    return html;
  }
  return html.replace(CASTORUS_COMPONENT, '').replace(CASTORUS_UNCLOSED_COMPONENT, '');
}
