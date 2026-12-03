import 'server-only';

// Lot G (Jean-Guy, 03/12) — l'interrupteur de la version de l'API : `STREAM_ESTATE_VERSION`, « v1 »
// par défaut ; seule la valeur exacte « v2 » allume la V2. La production reste en V1 jusqu'au
// « oui » de Jean-Guy.
export type StreamEstateVersion = 'v1' | 'v2';

export function streamEstateVersion(): StreamEstateVersion {
  return process.env.STREAM_ESTATE_VERSION?.trim() === 'v2' ? 'v2' : 'v1';
}

// ESSAI STREAM ESTATE — la clé ne quitte jamais le serveur. Absente → l'essai n'existe pas
// (ni bouton, ni appel). Lot G — la clé de la version choisie : la V1 et la V2 ont chacune la leur.
export function streamEstateApiKey(): string | null {
  const raw =
    streamEstateVersion() === 'v2'
      ? process.env.STREAM_ESTATE_V2_API_KEY
      : process.env.STREAM_ESTATE_API_KEY;
  const key = raw?.trim();
  return key ? key : null;
}
