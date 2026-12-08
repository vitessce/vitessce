import AnnDataSource from './AnnDataSource.js';
import { getDataFramePath } from './utils.js';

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
  return getDataFramePath(arrPath, 'obs', getModPrefix(arrPath));
}

export function getVarPath(arrPath) {
  return getDataFramePath(arrPath, 'var', getModPrefix(arrPath));
}

export default class MuDataSource extends AnnDataSource {
  // eslint-disable-next-line class-methods-use-this
  getObsPath(path) {
    return getObsPath(path);
  }

  // eslint-disable-next-line class-methods-use-this
  getVarPath(path) {
    return getVarPath(path);
  }
}
