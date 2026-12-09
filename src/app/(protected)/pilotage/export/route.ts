import { requireOperator } from '@/features/operations/services/require-operator';
import { getPilotage } from '@/features/pilotage/queries/get-pilotage';
import { buildPilotageCsv } from '@/features/pilotage/services/build-csv';
import { PILOTAGE_FIRST_MONTH, pilotageMonths } from '@/features/pilotage/services/months';

// Lot L — « Exporter en CSV » : tous les mois, toutes les agences, des compteurs seulement. Pour
// les opérateurs seuls (404 pour tout autre compte, avant toute lecture) ; jamais mis en cache,
// jamais indexé.
export async function GET(): Promise<Response> {
  const guard = await requireOperator();
  if (!guard.ok) {
    return new Response('Introuvable', { status: 404 });
  }
  const now = new Date();
  const months = pilotageMonths(now);
  const currentMonth = months[months.length - 1];
  const read = await getPilotage(PILOTAGE_FIRST_MONTH, currentMonth);
  if (!read) {
    return new Response('Les compteurs n’ont pas pu être lus\u00a0: réessayez.', { status: 503 });
  }
  const csv = buildPilotageCsv({ ...read, months, currentMonth });
  // Le jour de Paris (entre minuit et 1 h ou 2 h, UTC dirait la veille).
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(now);
  return new Response(csv, {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="pilotage-acm-studio-${day}.csv"`,
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}
