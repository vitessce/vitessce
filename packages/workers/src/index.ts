import HeatmapWorkerConstructor from './heatmap.worker.js?worker&inline';
import ObsSetsWorkerConstructor from './obs-sets.worker.js?worker&inline';

// Typed here so that the emitted declarations do not depend on Vite's module types.
export const HeatmapWorker: new () => Worker = HeatmapWorkerConstructor;
export const ObsSetsWorker: new () => Worker = ObsSetsWorkerConstructor;
export {
  packStrings, unpackStrings, buildMembershipCsr, buildMembershipFromBuffers,
} from './obs-sets.js';
