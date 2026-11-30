import AnnDataSource from './AnnDataSource.js';

// If the array path starts with mod/something/rest
// capture mod/something.
const regex = /^mod\/([^/]*)\/(.*)$/;

function getModPrefix(arrPath) {
  if (arrPath) {
    const matches = arrPath.match(regex);
    if (matches && matches.length === 3) {
      return `mod/${matches[1]}/`;
    }
  }
  return '';
}
export function getObsPath(arrPath) {
  return `${getModPrefix(arrPath)}obs`;
}

export function getVarPath(arrPath) {
  return `${getModPrefix(arrPath)}var`;
}

export default class MuDataSource extends AnnDataSource {
  /**
   * The AnnData object for a modality-specific element
   * (e.g., "mod/rna/X") is located at "mod/rna/".
   * @param {string|undefined} path
   * @returns {string}
   */
  // eslint-disable-next-line class-methods-use-this
  getAnnDataPrefix(path) {
    return getModPrefix(path);
  }
}
