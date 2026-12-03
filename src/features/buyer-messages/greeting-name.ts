// Lot F (Jean-Guy, 03/12) — le nom tel que tapé dans un message, sa première lettre en capitale :
// « Bonjour Deborah, », jamais « Bonjour deborah, ». Rien d'autre ne change (« M. et Mme Lopez »
// reste tel quel). Pour tous les messages préparés : au vendeur et à l'acquéreur. Pur.
export function greetingName(name: string): string {
  const trimmed = name.trim();
  return trimmed.charAt(0).toLocaleUpperCase('fr') + trimmed.slice(1);
}
