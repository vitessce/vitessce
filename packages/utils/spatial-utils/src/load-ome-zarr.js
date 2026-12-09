import { viv } from '@vitessce/gl';
import { open as zarrOpen, withMaybeConsolidatedMetadata, Location } from 'zarrita';
import { createZarrArrayAdapter, flattenOmeAttrs } from '@vitessce/zarr-utils';
import { ZarrNodeNotFoundError } from '@vitessce/error';

function prevPowerOf2(x) {
  return 2 ** Math.floor(Math.log2(x));
}

/*
 * Helper method to determine whether pixel data is interleaved or not.
 * > isInterleaved([1, 24, 24]) === false;
 * > isInterleaved([1, 24, 24, 3]) === true;
 */
function isInterleaved(shape) {
  const lastDimSize = shape[shape.length - 1];
  return lastDimSize === 3 || lastDimSize === 4;
}

export function guessTileSize(arr) {
  const interleaved = isInterleaved(arr.shape);
  const [yChunk, xChunk] = arr.chunks.slice(interleaved ? -3 : -2);
  const size = Math.min(yChunk, xChunk);
  // deck.gl requirement for power-of-two tile size.
  return prevPowerOf2(size);
}

function isAxis(axisOrLabel) {
  return typeof axisOrLabel[0] !== 'string';
}

/**
 * Lowercase the axis names of every multiscale, since downstream code
 * (viv selections, transforms, volume planning) expects t, c, z, y, x.
 * Some writers use T, C, Z, Y, X (e.g. Zebrahub ZSNS003). Names that would
 * collide once lowercased are left unchanged.
 * @param {object} rootAttrs Flattened root attributes.
 * @returns {object} Root attributes with lowercased axis names.
 */
export function lowercaseAxisNames(rootAttrs) {
  if (!Array.isArray(rootAttrs?.multiscales)) return rootAttrs;
  const multiscales = rootAttrs.multiscales.map((multiscale) => {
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

async function openMultiscales(root, openNode, groupOptions) {
  let rootAttrs;
  try {
    rootAttrs = (await openNode(root, groupOptions)).attrs;
  } catch (e) {
    if (e.name === 'NodeNotFoundError') {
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
  if ('multiscales' in rootAttrs) {
    const { multiscales } = rootAttrs;
    const { datasets, axes } = multiscales[0];
    paths = datasets.map(d => d.path);
    if (axes) {
      if (isAxis(axes)) {
        labels = axes.map(axis => axis.name);
      } else {
        labels = axes;
      }
    }
  } else {
    // TODO: Relax this after https://github.com/vitessce/vitessce/issues/2199
    throw new Error('Expected the Zarr store to contain OME-NGFF multiscales metadata.');
  }

  const data = paths
    .map(path => openNode(root.resolve(path), { kind: 'array' }));
  return {
    data: (await Promise.all(data)),
    rootAttrs,
    labels,
  };
}

async function loadMultiscales(root) {
  // Zarr v3 stores written with consolidated metadata (e.g., by zarr-python 3
  // or SpatialData) hold the metadata of every node in the root zarr.json,
  // so the image group and its resolution levels can be opened from it
  // without one request per node.
  let consolidatedRoot = null;
  try {
    const store = await withMaybeConsolidatedMetadata(root.store, { format: 'v3' });
    if (store !== root.store) {
      consolidatedRoot = new Location(store, root.path);
    }
  } catch {
    // The root zarr.json could not be read (e.g., a server that answers
    // a missing key with an error other than 404), so open the image without it.
  }
  if (consolidatedRoot) {
    try {
      return await openMultiscales(consolidatedRoot, zarrOpen.v3, { kind: 'group' });
    } catch {
      // The consolidated metadata does not hold this image
      // (e.g., a Zarr v2 element under a consolidated root),
      // so open it without the consolidated metadata.
    }
  }
  return openMultiscales(root, zarrOpen);
}

export class ZarritaPixelSource extends viv.ZarrPixelSource {
  constructor(arr, labels, tileSize) {
    super(arr, labels, tileSize);
    // We prevent reading chunks directly, since Zarrita does not
    // handle x/y chunk differences the same as zarr.js.
    // TODO: fix this once fixed in either zarrita getChunk or
    // in createZarrArrayAdapter.
    // Reference: https://github.com/hms-dbmi/vizarr/pull/172#issuecomment-1714497516
    // eslint-disable-next-line no-underscore-dangle
    this._readChunks = false;
  }
}


// We use our own loadOmeZarr function (instead of viv.loadOmeZarr)
// to bypass usage of zarr.js which is used in Viv's version.
export async function loadOmeZarr(root) {
  const { data, rootAttrs, labels } = await loadMultiscales(root);
  const tileSize = guessTileSize(data[0]);
  const pyramid = data
    .map(arr => new ZarritaPixelSource(
      createZarrArrayAdapter(arr),
      labels,
      tileSize,
    ));
  return {
    data: pyramid,
    metadata: rootAttrs,
  };
}
