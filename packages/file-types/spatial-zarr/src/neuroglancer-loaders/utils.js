/**
 * Fetch the JSON `info` file of a Neuroglancer precomputed source.
 * Failures are non-fatal: the info is only used for auxiliary purposes
 * (e.g., deriving an initial camera position), so we return null.
 * @param {string} url The base URL of the precomputed source.
 * @param {RequestInit|undefined} requestInit
 * @returns {Promise<object|null>}
 */
export async function fetchNeuroglancerInfo(url, requestInit) {
  if (!url) return null;
  try {
    const res = await fetch(`${url.replace(/\/+$/, '')}/info`, requestInit);
    if (!res.ok) return null;
    return await res.json();
  } catch (e) {
    console.warn(`[neuroglancer-loaders] failed to fetch info for ${url}:`, e);
    return null;
  }
}
// Conversion factors from OME-Zarr axis units to nanometers.
const UNIT_TO_NM = {
  angstrom: 0.1,
  nanometer: 1,
  micrometer: 1e3,
  millimeter: 1e6,
  centimeter: 1e7,
  meter: 1e9,
};

/**
 * Summarize the first scale of a Zarr / OME-Zarr volume in the shape of a
 * Neuroglancer precomputed `info` (x, y, z order, resolution in nm), so that
 * it can be used like the info of a precomputed source (e.g., to derive an
 * initial camera position).
 * Supports OME-Zarr v0.5 (Zarr v3, `attributes.ome`), OME-Zarr v0.4
 * (Zarr v2, `multiscales`) and plain arrays without OME metadata
 * (resolution 1, last three dimensions taken as z, y, x).
 * @param {object|null} rootAttrs Attributes of the group (or array) at the URL.
 * @param {number[]|null} shape Shape of the first (highest resolution) array.
 * @returns {object|null} { scales: [{ size, resolution, voxel_offset }] } or null.
 */
export function zarrMetadataToNgInfo(rootAttrs, shape) {
  if (!Array.isArray(shape) || shape.length < 3) return null;
  const multiscale = rootAttrs?.ome?.multiscales?.[0] ?? rootAttrs?.multiscales?.[0];
  const axes = (multiscale?.axes ?? []).map(ax => (typeof ax === 'string' ? { name: ax } : ax));
  const scaleTransform = multiscale?.datasets?.[0]?.coordinateTransformations
    ?.find(t => t.type === 'scale');
  const byAxis = Object.fromEntries(axes.map((ax, i) => [ax.name, {
    size: shape[i],
    resolution: (scaleTransform?.scale?.[i] ?? 1) * (UNIT_TO_NM[ax.unit] ?? 1),
  }]));
  const n = shape.length;
  const xyz = ['x', 'y', 'z'].map((name, i) => byAxis[name] ?? {
    // No OME axes: assume the last three dimensions are z, y, x.
    size: shape[n - 1 - i],
    resolution: 1,
  });
  if (!xyz.every(({ size }) => Number.isFinite(size))) return null;
  return {
    scales: [{
      size: xyz.map(({ size }) => size),
      resolution: xyz.map(({ resolution }) => resolution),
      voxel_offset: [0, 0, 0],
    }],
  };
}

async function fetchJson(url, requestInit) {
  const res = await fetch(url, requestInit);
  return res.ok ? res.json() : null;
}

/**
 * Fetch the metadata of a Zarr / OME-Zarr volume (Zarr v3 or v2) and
 * summarize it with zarrMetadataToNgInfo. Failures are non-fatal (null).
 * @param {string} url The URL of the Zarr group or array.
 * @param {RequestInit|undefined} requestInit
 * @returns {Promise<object|null>}
 */
export async function fetchZarrNgInfo(url, requestInit) {
  if (!url) return null;
  const base = url.replace(/\/$/, '');
  try {
    // Zarr v3: a single zarr.json for both groups and arrays.
    const v3 = await fetchJson(`${base}/zarr.json`, requestInit);
    if (v3) {
      if (v3.node_type === 'array') return zarrMetadataToNgInfo(null, v3.shape);
      const attrs = v3.attributes ?? {};
      const path = (attrs.ome?.multiscales ?? attrs.multiscales)?.[0]?.datasets?.[0]?.path;
      if (path === undefined) return null;
      const array = await fetchJson(`${base}/${path}/zarr.json`, requestInit);
      return zarrMetadataToNgInfo(attrs, array?.shape);
    }
    // Zarr v2: .zarray for arrays, .zattrs for (OME-Zarr v0.4) groups.
    const zarray = await fetchJson(`${base}/.zarray`, requestInit);
    if (zarray) return zarrMetadataToNgInfo(null, zarray.shape);
    const attrs = await fetchJson(`${base}/.zattrs`, requestInit);
    const path = attrs?.multiscales?.[0]?.datasets?.[0]?.path;
    if (path === undefined) return null;
    const array = await fetchJson(`${base}/${path}/.zarray`, requestInit);
    return zarrMetadataToNgInfo(attrs, array?.shape);
  } catch (e) {
    console.warn(`[neuroglancer-loaders] failed to fetch Zarr metadata for ${url}:`, e);
    return null;
  }
}
