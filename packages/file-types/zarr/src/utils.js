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
 * Elements within `raw` (e.g., "raw/X") use "raw/var", since
 * `raw` can contain a different set of features than `X`.
 * `raw` shares the obs of its parent AnnData object
 * (AnnData does not store a "raw/obs"), so "obs" is always used for obs.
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
  if (axis === 'var' && pathWithinAnnData.startsWith('raw/')) {
    return `${normalizedPrefix}raw/var`;
  }
  return `${normalizedPrefix}${axis}`;
}
