import { getServerEnv } from '@/lib/env';
import { ForbiddenError } from '@/lib/errors';

/**
 * Memastikan mutasi HTTP berasal dari origin aplikasi yang sah (`SRS-NFR-SEC-002`)
 * untuk mencegah serangan CSRF lintas situs.
 */
export function assertValidOrigin(request: Request): void {
  const secFetchSite = request.headers.get('sec-fetch-site');
  if (secFetchSite && secFetchSite !== 'same-origin' && secFetchSite !== 'none') {
    throw new ForbiddenError('Permintaan lintas situs tidak diizinkan.');
  }

  const originHeader = request.headers.get('origin');
  const refererHeader = request.headers.get('referer');
  const sourceHeader = originHeader ?? refererHeader;

  if (!sourceHeader) {
    return;
  }

  let sourceHost: string;
  try {
    sourceHost = new URL(sourceHeader).host;
  } catch {
    throw new ForbiddenError('Header Origin tidak valid.');
  }

  const allowedHosts = new Set<string>();
  try {
    allowedHosts.add(new URL(getServerEnv().APP_URL).host);
  } catch {
    // Abaikan jika APP_URL tidak terurai
  }
  try {
    allowedHosts.add(new URL(request.url).host);
  } catch {
    // Abaikan jika request.url relatif
  }
  const hostHeader = request.headers.get('host');
  if (hostHeader) {
    allowedHosts.add(hostHeader);
  }

  if (!allowedHosts.has(sourceHost)) {
    throw new ForbiddenError('Origin permintaan tidak cocok dengan domain aplikasi.');
  }
}

