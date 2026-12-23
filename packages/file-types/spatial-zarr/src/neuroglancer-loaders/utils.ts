import { isRecord } from '../utils.js';

/**
 * Fetch the JSON `info` file of a Neuroglancer precomputed source.
 * Failures are non-fatal: the info is only used for auxiliary purposes
 * (e.g., deriving an initial camera position), so we return null.
 * @param url The base URL of the precomputed source.
 */
export async function fetchNeuroglancerInfo(
  url: string | undefined, requestInit: RequestInit | undefined,
): Promise<Record<string, unknown> | null> {
  if (!url) return null;
  try {
    const res = await fetch(`${url.replace(/\/+$/, '')}/info`, requestInit);
    if (!res.ok) return null;
    const info: unknown = await res.json();
    return isRecord(info) ? info : null;
  } catch (e) {
    console.warn(`[neuroglancer-loaders] failed to fetch info for ${url}:`, e);
    return null;
  }
}
