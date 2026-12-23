import { viv } from '@vitessce/gl';
import { open as zarrOpen } from 'zarrita';
import { normalizeOmeNgffAttrs, getIntrinsicCoordinateSystem } from '@vitessce/zarr-utils';
import { ZarrNodeNotFoundError } from '@vitessce/error';
import type { NgffMultiscale } from '@vitessce/zarr-utils';
import type { Location, Readable } from 'zarrita';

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

  // Normalize the metadata to the OME-NGFF v0.6 shape
  // (hoisting the `ome` key of v0.5+ to the root).
  rootAttrs = normalizeOmeNgffAttrs(rootAttrs);

  if (!Array.isArray(rootAttrs.multiscales) || rootAttrs.multiscales.length === 0) {
    // TODO: Relax this after https://github.com/vitessce/vitessce/issues/2199
    throw new Error('Expected the Zarr store to contain OME-NGFF multiscales metadata.');
  }
  const [multiscale]: NgffMultiscale[] = rootAttrs.multiscales;
  const paths = multiscale.datasets.map(d => d.path);
  // The arrays have the axes of the intrinsic coordinate system.
  const labels = (getIntrinsicCoordinateSystem(multiscale)?.axes ?? []).map(axis => axis.name);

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
