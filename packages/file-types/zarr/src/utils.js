// @ts-check
import { log } from '@vitessce/globals';
/**
 * Returns the directory part of a path,
 * (before the last '/' character).
 * @param {string} path
 * @returns {string}
 */
export function dirname(path) {
  const arr = path.split('/');
  arr.pop();
  return arr.join('/');
}

/**
 * Returns the last part of a path,
 * (after the last '/' character).
 * @param {string} path
 * @returns {string}
 */
export function basename(path) {
  const arr = path.split('/');
  const result = arr.at(-1);
  if (!result) {
    log.error('basename of path is empty', path);
    return '';
  }
  return result;
}

/**
 * Get the path to the obs or var dataframe which corresponds to
 * an element of an AnnData object.
 * Elements within `raw` (e.g., "raw/X") use "raw/obs" and "raw/var",
 * since `raw` can contain a different set of observations or features than `X`.
 * Callers are expected to fall back to the root dataframe
 * (see getNonRawDataFramePath) when the dataframe within `raw` does not exist.
 * @param {string|null|undefined} arrPath The path to an element,
 * like "obsm/X_umap", "raw/X", or "mod/rna/raw/X".
 * @param {'obs'|'var'} axis
 * @param {string} prefix The location of the AnnData object within
 * the store, either empty or with a trailing slash (e.g., "mod/rna/").
 * @returns {string} The path to the dataframe, like "var" or "mod/rna/raw/var".
 */
export function getDataFramePath(arrPath, axis, prefix = '') {
  const normalizedPrefix = prefix.replace(/^\/+/, '');
  const pathWithinAnnData = (arrPath ?? '')
    .replace(/^\/+/, '')
    .substring(normalizedPrefix.length);
  if (pathWithinAnnData.startsWith('raw/')) {
    return `${normalizedPrefix}raw/${axis}`;
  }
  return `${normalizedPrefix}${axis}`;
}

/**
 * For a dataframe within `raw`, like "raw/obs" or "mod/rna/raw/var",
 * get the path to the corresponding dataframe of the parent AnnData object,
 * like "obs" or "mod/rna/var".
 * @param {string} dfPath The path to a dataframe.
 * @returns {string|null} The path to the root dataframe,
 * or null if dfPath is not within `raw`.
 */
export function getNonRawDataFramePath(dfPath) {
  const match = dfPath.match(/^(\/*(?:.*\/)?)raw\/(obs|var)$/);
  return match ? `${match[1]}${match[2]}` : null;
}

/**
 * Whether an error indicates that a zarr node does not exist.
 * Depending on the zarrita version, the error may be named
 * NotFoundError or NodeNotFoundError, and ZarrDataSource.getJson
 * may have re-thrown it as a ZarrNodeNotFoundError.
 * @param {any} e
 * @returns {boolean}
 */
export function isNodeNotFoundError(e) {
  return ['NotFoundError', 'NodeNotFoundError', 'ZarrNodeNotFoundError'].includes(e?.name);
}
