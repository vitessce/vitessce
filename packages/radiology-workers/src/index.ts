import DecodeWorkerConstructor from './decode.worker.js?worker&inline';

// Typed here so that the emitted declarations do not depend on Vite's module types.
export const DecodeWorker: new () => Worker = DecodeWorkerConstructor;
