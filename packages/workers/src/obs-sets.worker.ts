/* eslint-disable no-restricted-globals */
import { buildMembershipFromBuffers } from './obs-sets.js';

type BuildMembershipParams = Parameters<typeof buildMembershipFromBuffers>[0];

/**
 * Build the observation set membership encoding off the main thread.
 * @param params.obsIndexBuffer Packed observation index.
 * @param params.setObsIdsBuffer Packed concatenated leaf set members.
 * @param params.setSizes Size of each leaf set.
 * @returns [message, transfers]
 */
function buildMembership(
  params: BuildMembershipParams,
): [message: unknown, transfers: Transferable[]] {
  const { offsets, setIds } = buildMembershipFromBuffers(params);
  // Transfer rather than copy: these are the only large values crossing back.
  return [{ offsets, setIds }, [offsets.buffer, setIds.buffer]];
}

/**
 * Worker message passing logic.
 */
if (typeof self !== 'undefined') {
  // The DOM lib types `self` as a Window, but in a worker it is a
  // DedicatedWorkerGlobalScope, whose methods have the same signatures as Worker's.
  const scope = self as unknown as Pick<Worker, 'addEventListener' | 'postMessage'>;
  const nameToFunction = {
    buildMembership,
  };

  scope.addEventListener('message', (event: MessageEvent<[keyof typeof nameToFunction, BuildMembershipParams]>) => {
    if (Array.isArray(event.data)) {
      const [name, args] = event.data;
      try {
        const [message, transfers] = nameToFunction[name](args);
        scope.postMessage(message, transfers);
      } catch (e) {
        // The caller falls back to building on the main thread.
        scope.postMessage({ error: e instanceof Error ? e.message : String(e) });
      }
    }
  });
}
