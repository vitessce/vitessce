import { viv } from '@vitessce/gl';
import { open as zarrOpen } from 'zarrita';
import { flattenOmeAttrs } from '@vitessce/zarr-utils';
import { ZarrNodeNotFoundError } from '@vitessce/error';
import type { Location, Readable } from 'zarrita';

type OmeAxis = string | { name: string; [key: string]: unknown };
type OmeMultiscale = { axes?: OmeAxis[]; datasets: { path: string }[] };

function prevPowerOf2(x: number) {
  return 2 ** Math.floor(Math.log2(x));
}

/*
 * Helper method to determine whether pixel data is interleaved or not.
 * > isInterleaved([1, 24, 24]) === false;
 * > isInterleaved([1, 24, 24, 3]) === true;
 */
function isInterleaved(shape: number[]) {
  const lastDimSize = shape[shape.length - 1];
  return lastDimSize === 3 || lastDimSize === 4;
}

export function guessTileSize(arr: { shape: number[]; chunks: number[] }) {
  const interleaved = isInterleaved(arr.shape);
  const [yChunk, xChunk] = arr.chunks.slice(interleaved ? -3 : -2);
  const size = Math.min(yChunk, xChunk);
  // deck.gl requirement for power-of-two tile size.
  return prevPowerOf2(size);
}

/**
 * Lowercase the axis names of every multiscale, since downstream code
 * (viv selections, transforms, volume planning) expects t, c, z, y, x.
 * Some writers use T, C, Z, Y, X (e.g. Zebrahub ZSNS003). Names that would
 * collide once lowercased are left unchanged.
 * @param rootAttrs Flattened root attributes.
 * @returns Root attributes with lowercased axis names.
 */
export function lowercaseAxisNames<T extends Record<string, unknown>>(rootAttrs: T): T {
  if (!Array.isArray(rootAttrs?.multiscales)) return rootAttrs;
  const multiscales = (rootAttrs.multiscales as OmeMultiscale[]).map((multiscale) => {
    const { axes } = multiscale;
    if (!Array.isArray(axes)) return multiscale;
    const names = axes.map(axis => (typeof axis === 'string' ? axis : axis.name));
    const lowerNames = names.map(name => (typeof name === 'string' ? name.toLowerCase() : name));
    if (new Set(lowerNames).size !== new Set(names).size) return multiscale;
    return {
      ...multiscale,
      axes: axes.map((axis, i) => (typeof axis === 'string'
        ? lowerNames[i] : { ...axis, name: lowerNames[i] })),
    };
  });
  return { ...rootAttrs, multiscales };
}

async function loadMultiscales(root: Location<Readable>) {
  let rootAttrs;
  try {
    rootAttrs = (await zarrOpen(root)).attrs;
  } catch (e) {
    if (e instanceof Error && e.name === 'NodeNotFoundError') {
      throw new ZarrNodeNotFoundError(root.path);
    }
    // Re-throw the error if it is not a NodeNotFoundError.
    throw e;
  }

  // OME-NGFF v0.5 nests OME metadata under an `ome` key.
  // Hoist it to the root so downstream consumers see the flat v0.4 shape.
  rootAttrs = lowercaseAxisNames(flattenOmeAttrs(rootAttrs));

  let paths = ['0'];
  // Default axes used for v0.1 and v0.2.
  let labels = ['t', 'c', 'z', 'y', 'x'];
  if (Array.isArray(rootAttrs.multiscales)) {
    const { datasets, axes } = (rootAttrs.multiscales as OmeMultiscale[])[0];
    paths = datasets.map(d => d.path);
    if (axes) {
      labels = axes.map(axis => (typeof axis === 'string' ? axis : axis.name));
    }
  } else {
    // TODO: Relax this after https://github.com/vitessce/vitessce/issues/2199
    throw new Error('Expected the Zarr store to contain OME-NGFF multiscales metadata.');
  }

  const data = paths
    .map(path => zarrOpen(root.resolve(path), { kind: 'array' }));
  return {
    data: (await Promise.all(data)),
    rootAttrs,
    labels,
  };
}

// Viv's ZarrPixelSource uses Zarrita (since Viv v0.19), so it can read our Zarrita arrays directly.
export const ZarritaPixelSource = viv.ZarrPixelSource;

// We use our own loadOmeZarr function (instead of viv.loadOmeZarr)
// to use our own Zarrita store and OME-NGFF metadata handling.
export async function loadOmeZarr(root: Location<Readable>) {
  const { data, rootAttrs, labels } = await loadMultiscales(root);
  const tileSize = guessTileSize(data[0]);
  // Viv expects the last labels to be y and x, which OME-NGFF requires.
  const vivLabels = labels as ConstructorParameters<typeof ZarritaPixelSource>[1];
  const pyramid = data
    .map(arr => new ZarritaPixelSource(arr, vivLabels, tileSize));
  return {
    data: pyramid,
    metadata: rootAttrs,
  };
}
