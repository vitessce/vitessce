/* eslint-disable no-underscore-dangle */
/* eslint-disable camelcase */
import { isEqual } from 'lodash-es';
import { z } from '@vitessce/schemas';
import type { ComparisonMetadataJson } from '@vitessce/types';

import type AnnDataSource from '../AnnDataSource.js';

/**
 * Do two pairs of paths contain the same two elements,
 * potentially swapped in their order?
 * @param pathPairA A pair of paths like
 * [["Disease", "Healthy"], ["Disease", "CKD"]]
 * @param pathPairB A pair of paths like
 * [["Disease", "CKD"], ["Disease", "Healthy"]]
 * @returns Whether the two pairs contain the same two paths.
 * False when pathPairB is missing.
 */
export function isEqualPathPair(
  pathPairA: string[][], pathPairB: string[][] | null | undefined,
): boolean {
  if (!pathPairB) {
    return false;
  }
  return (
    (isEqual(pathPairA[0], pathPairB[0]) && isEqual(pathPairA[1], pathPairB[1]))
    || (isEqual(pathPairA[0], pathPairB[1]) && isEqual(pathPairA[1], pathPairB[0]))
  );
}

function isSetPaths(value: unknown): value is string[][] {
  return Array.isArray(value) && value.every(
    path => Array.isArray(path) && path.every(name => typeof name === 'string'),
  );
}

/**
 * Get the set selections that a view passes to loadMulti.
 * A value that is not a list of set paths counts as missing.
 * @param volcanoOptions The options passed to loadMulti.
 * @returns The sample set and obs set selections.
 */
export function getSetSelections(volcanoOptions: Record<string, unknown> | undefined): {
  sampleSetSelection: string[][] | undefined;
  obsSetSelection: string[][] | undefined;
} {
  const { sampleSetSelection, obsSetSelection } = volcanoOptions ?? {};
  return {
    sampleSetSelection: isSetPaths(sampleSetSelection) ? sampleSetSelection : undefined,
    obsSetSelection: isSetPaths(obsSetSelection) ? obsSetSelection : undefined,
  };
}

const setPathsSchema = z.array(z.array(z.string())).nullish();

// Checks only the fields that Vitessce reads. Other fields are kept.
const comparisonMetadataSchema: z.ZodType<ComparisonMetadataJson> = z.object({
  schema_version: z.enum(['0.0.1', '0.0.2']),
  comparisons: z.record(z.string(), z.object({
    results: z.array(z.object({
      analysis_type: z.string(),
      analysis_params: z.object({
        is_empty: z.boolean().nullish(),
        reference_cell_type: z.string().nullish(),
        covariate_value: z.string().nullish(),
        pertpy_hypergeometric: z.object({
          enrichr_library_name: z.string().nullish(),
        }).loose().nullish(),
      }).loose().nullish(),
      coordination_values: z.object({
        obsSetFilter: setPathsSchema,
        obsSetSelection: setPathsSchema,
        sampleSetFilter: setPathsSchema,
      }).loose(),
      path: z.string(),
    }).loose()),
  }).loose()),
  sample_group_pairs: z.array(
    z.tuple([z.string(), z.tuple([z.string(), z.string()])]),
  ).optional(),
}).loose();

export async function loadComparisonMetadata(
  dataSource: AnnDataSource, metadataPath: string,
): Promise<ComparisonMetadataJson> {
  const metadata: unknown = JSON.parse(await dataSource._loadString(metadataPath));
  const schemaVersion = typeof metadata === 'object' && metadata !== null && 'schema_version' in metadata
    ? metadata.schema_version
    : undefined;
  if (!(schemaVersion === '0.0.1' || schemaVersion === '0.0.2')) {
    throw new Error('Unsupported comparison_metadata schema version.');
  }
  const result = comparisonMetadataSchema.safeParse(metadata);
  if (!result.success) {
    throw new Error(`Invalid comparison_metadata: ${result.error.message}`);
  }
  return result.data;
}
