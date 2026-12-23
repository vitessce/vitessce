/* eslint-disable no-restricted-globals */
import { decodeFrame } from './decoders.js';
import type { FrameShape } from './decoders.js';

type DecodeMessage = { transferSyntax: string; bytes: Uint8Array; shape: FrameShape };

/**
 * Decode one frame per message: { transferSyntax, bytes, shape }.
 * Replies with { buffer } (transferred) or { error }.
 */
if (typeof self !== 'undefined') {
  // The DOM lib types `self` as a Window, but in a worker it is a
  // DedicatedWorkerGlobalScope, whose methods have the same signatures as Worker's.
  const scope = self as unknown as Pick<Worker, 'addEventListener' | 'postMessage'>;
  scope.addEventListener('message', async (event: MessageEvent<DecodeMessage>) => {
    const { transferSyntax, bytes, shape } = event.data;
    try {
      const buffer = await decodeFrame(transferSyntax, bytes, shape);
      scope.postMessage({ buffer }, [buffer]);
    } catch (e) {
      scope.postMessage({ error: e instanceof Error ? e.message : String(e) });
    }
  });
}
