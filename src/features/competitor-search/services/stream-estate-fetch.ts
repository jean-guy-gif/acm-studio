import 'server-only';

import {
  billedAdverts,
  STREAM_ESTATE_ENDPOINT,
} from '@/features/competitor-search/services/stream-estate';
import type { FetchStreamEstatePage } from '@/features/competitor-search/services/stream-estate-tiers';
import {
  streamEstateVersion,
  type StreamEstateVersion,
} from '@/features/competitor-search/services/stream-estate-config';
import {
  STREAM_ESTATE_V2_ENDPOINT,
  v1ShapeFromV2,
  v2RequestBody,
} from '@/features/competitor-search/services/stream-estate-v2';
import { reportServerError } from '@/lib/app-errors/report-server-error';

export const STREAM_ESTATE_TIMEOUT_MS = 10_000;

// Mission 118 — la lecture d'UNE page de l'API Stream Estate, partagée par la recherche d'un bien
// vendeur (M71) et celle d'un acquéreur : la clé reste au serveur, chaque réponse est comptée
// (`onBilled`, M100), un refus 401/403 est dit comme tel, toute autre erreur entre au journal.
// Un refactoring de `searchStreamEstate` : aucun comportement ne change.
export function liveStreamEstatePage(
  apiKey: string,
  onBilled: (count: number) => void,
  reporter = 'searchStreamEstate',
  version: StreamEstateVersion = streamEstateVersion(),
): FetchStreamEstatePage {
  const v2 = version === 'v2';
  return async (params) => {
    try {
      // Lot G — en V2, la même requête traduite (`POST /properties`, corps JSON), et la réponse
      // remise dans la forme que lit ACM : rien d'autre ne change.
      const body = v2 ? v2RequestBody(params) : null;
      if (body && !body.ok) {
        throw new Error(
          `Stream Estate V2\u00a0: paramètre non traduit (${body.unknown.join(', ')})`,
        );
      }
      const response = await fetch(
        v2 ? STREAM_ESTATE_V2_ENDPOINT : `${STREAM_ESTATE_ENDPOINT}?${params}`,
        v2 && body?.ok
          ? {
              method: 'POST',
              headers: {
                'X-API-KEY': apiKey,
                'Content-Type': 'application/json',
                Accept: 'application/vnd.api+json',
              },
              body: JSON.stringify(body.body),
              signal: AbortSignal.timeout(STREAM_ESTATE_TIMEOUT_MS),
              cache: 'no-store',
            }
          : {
              headers: { 'X-API-KEY': apiKey, Accept: 'application/ld+json' },
              signal: AbortSignal.timeout(STREAM_ESTATE_TIMEOUT_MS),
              cache: 'no-store',
            },
      );
      if (response.status === 401 || response.status === 403) {
        await reportServerError(reporter, new Error(`refus de l’API (${response.status})`));
        return { ok: false, refused: true };
      }
      if (!response.ok) {
        // En V2, l'erreur que l'API explique (son code et son titre JSON:API) va au journal.
        const detail = v2 ? (await response.text().catch(() => '')).slice(0, 200) : '';
        throw new Error(
          `Stream Estate ${v2 ? 'V2 ' : ''}${response.status}${detail ? ` ${detail}` : ''}`,
        );
      }
      const raw: unknown = await response.json();
      const json = v2 ? v1ShapeFromV2(raw) : raw;
      // En V2 seulement : la V1 garde exactement son chemin d'avant le lot G.
      if (v2 && json == null) throw new Error('Stream Estate V2\u00a0: réponse illisible');
      onBilled(billedAdverts(json));
      return { ok: true, json };
    } catch (error) {
      await reportServerError(reporter, error);
      return { ok: false, refused: false };
    }
  };
}
