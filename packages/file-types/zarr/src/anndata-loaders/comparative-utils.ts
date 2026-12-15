/* eslint-disable no-underscore-dangle */
/* eslint-disable camelcase */
import { isEqual } from 'lodash-es';

/** @import AnnDataSource from '../AnnDataSource.js' */

/**
 * Do two pairs of paths contain the same two elements,
 * potentially swapped in their order?
 * @param pathPairA A pair of paths like
 * [["Disease", "Healthy"], ["Disease", "CKD"]]
 * @param pathPairB A pair of paths like
 * [["Disease", "CKD"], ["Disease", "Healthy"]]
 * @returns Whether the two pairs contain the same two paths.
 */
export function isEqualPathPair(pathPairA: [string[], string[]], pathPairB: [string[], string[]]): boolean {
  return (
    (isEqual(pathPairA[0], pathPairB[0]) && isEqual(pathPairA[1], pathPairB[1]))
    || (isEqual(pathPairA[0], pathPairB[1]) && isEqual(pathPairA[1], pathPairB[0]))
  );
}

export async function loadComparisonMetadata(dataSource: AnnDataSource, metadataPath: string): Promise<unknown> {
  // eslint-disable-next-line no-underscore-dangle
  const metadata = JSON.parse(await dataSource._loadString(metadataPath));
  if (!(metadata.schema_version === '0.0.1' || metadata.schema_version === '0.0.2')) {
    throw new Error('Unsupported comparison_metadata schema version.');
  }
  return metadata;
}
