/**
 * Start Neuroglancer's chunk worker from inlined code.
 * Usable with or without `new`; returns a Worker.
 * The chunk worker spawns its own async-computation workers (nested),
 * which are terminated along with it.
 */
export function ChunkWorker(): Worker;
