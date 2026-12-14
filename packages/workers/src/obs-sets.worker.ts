/* eslint-disable no-restricted-globals */
import { buildMembershipFromBuffers } from './obs-sets.js';

/**
 * Build the observation set membership encoding off the main thread.
 * @param params.obsIndexBuffer Packed observation index.
 * @param params.setObsIdsBuffer Packed concatenated leaf set members.
 * @param params.setSizes Size of each leaf set.
 * @returns [message, transfers]
 */
function buildMembership(params: { obsIndexBuffer: ArrayBuffer; setObsIdsBuffer: ArrayBuffer; setSizes: Uint32Array; }): unknown[] {
  const { offsets, setIds } = buildMembershipFromBuffers(params);
  // Transfer rather than copy: these are the only large values crossing back.
  return [{ offsets, setIds }, [offsets.buffer, setIds.buffer]];
}

/**
 * Worker message passing logic.
 */
if (typeof self !== 'undefined') {
  const nameToFunction = {
    buildMembership,
  };

  self.addEventListener('message', (event) => {
    if (Array.isArray(event.data)) {
      const [name, args] = event.data;
      try {
        const [message, transfers] = nameToFunction[name](args);
        self.postMessage(message, transfers);
      } catch (e) {
        // The caller falls back to building on the main thread.
        self.postMessage({ error: e.message });
      }
    }
  });
}
