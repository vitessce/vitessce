import type { AsyncReadable } from 'zarrita';

function base64Decode(encoded: string) {
  // We do not want to use Buffer.from(encoded, 'base64') because
  // Buffer is not available in the browser and we do not want
  // to add a dependency on a polyfill if we dont have to.
  // Reference: https://stackoverflow.com/a/41106346
  return Uint8Array.from(atob(encoded), c => c.charCodeAt(0));
}

// This is intended to be used for unit testing purposes.
// It goes along with scripts/directory-to-memory-store.mjs
// mapContents holds [key, base64Value] pairs. The type is string[][]
// so that the JSON fixtures can be passed directly.
export function createStoreFromMapContents(mapContents: string[][]): AsyncReadable {
  const map = new Map(mapContents.map(([key, value]): [string, string] => [key, value]));
  return {
    get: async (key: string) => {
      const encodedVal = map.get(key);
      if (encodedVal) {
        return base64Decode(encodedVal);
      }
      return undefined;
    },
  };
}
