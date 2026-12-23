import type { AbstractImageWrapper } from './imaging.js';
import type { SetsTree } from './sets.js';

/** Values per dimension, such as embedding or location coordinates. */
export type MatrixResult = {
  /** One array of values per dimension (e.g., typed arrays). */
  data: (ArrayLike<number> & Iterable<number>)[];
  shape: number[];
};

export type ObsFeatureMatrixData = {
  obsIndex: string[];
  featureIndex: string[];
  /** Row-major values, with one row per observation. */
  obsFeatureMatrix: { data: ArrayLike<number> & Iterable<number> };
};

export type ObsFeatureMatrixAttrs = {
  obsIndex: string[];
  featureIndex: string[];
};

export type ObsEmbeddingData = {
  obsIndex: string[];
  obsEmbedding: MatrixResult;
};

export type ObsLocationsData = {
  obsIndex: string[];
  obsLocations: MatrixResult;
};

export type ObsPointsData = {
  obsIndex: string[];
  obsPoints: MatrixResult;
};

export type ObsSpotsData = {
  obsIndex: string[];
  obsSpots: MatrixResult;
};

export type FeatureLabelsData = {
  featureIndex: string[];
  featureLabels: string[];
  featureLabelsMap: Map<string, string>;
};

/** A path to a set in a hierarchy, like ["Cell Type", "T cell"]. */
type SetPath = string[];

/** One analysis result listed in comparison metadata. */
export type ComparisonResult = {
  analysis_type: string;
  // Metadata written from Python may contain null for a missing value.
  analysis_params?: {
    is_empty?: boolean | null;
    reference_cell_type?: string | null;
    covariate_value?: string | null;
    pertpy_hypergeometric?: { enrichr_library_name?: string | null } | null;
  } | null;
  coordination_values: {
    obsSetFilter?: SetPath[] | null;
    obsSetSelection?: SetPath[] | null;
    sampleSetFilter?: SetPath[] | null;
  };
  /** Path to the dataframe that holds the result. */
  path: string;
};

/** Comparison metadata, such as /uns/comparison_metadata in an AnnData store. */
export type ComparisonMetadataJson = {
  schema_version: '0.0.1' | '0.0.2';
  comparisons: Record<string, { results: ComparisonResult[] }>;
  /** Pairs like ["Disease", ["Healthy", "CKD"]]. */
  sample_group_pairs?: [string, [string, string]][];
};

export type ComparisonMetadata = {
  comparisonMetadata: ComparisonMetadataJson;
};

/** The dataframe of one comparison result, with the metadata of that result. */
export type ComparisonDataFrame<DataFrame> = {
  df: DataFrame;
  metadata: ComparisonResult;
};

export type FeatureStatsData = {
  featureStats: ComparisonDataFrame<{
    // Not "featureIndex", since feature values may repeat.
    featureId: string[];
    featureFoldChange: Float64Array;
    featureSignificance: Float64Array;
  }>[];
};

export type FeatureSetStatsData = {
  featureSetStats: ComparisonDataFrame<{
    featureSetName: string[];
    featureSetTerm: string[];
    featureSetSignificance: Float64Array;
  }>[];
};

export type ObsSetStatsData = {
  obsSetStats: ComparisonDataFrame<{
    obsSetId: string[];
    obsSetFoldChange: Float64Array;
    interceptExpectedSample: Float64Array;
    effectExpectedSample: Float64Array;
    /** Boolean or 0/1 values, as stored. */
    isCredibleEffect: unknown[];
  }>[];
};

export type ObsLabelsData = {
  obsIndex: string[];
  obsLabels: string[];
  obsLabelsMap: Map<string, string>;
};

// A Map-like lookup from observation ID to the set paths containing it. Loaders
// return a lazy implementation that only materializes the underlying Map on first
// lookup, so this is narrowed to the members consumers actually use rather than
// being typed as a full Map.
export type ObsSetsMembership = {
  get: (obsId: string) => string[][] | undefined;
  has: (obsId: string) => boolean;
  readonly size: number;
};

/**
 * Raw categorical columns backing a single-level obs sets hierarchy, positional
 * along `obsIndex`. Produced by loaders that can read codes directly (e.g.
 * AnnData categorical columns), so that views can build positional color
 * encodings without walking the sets tree. Consumers must confirm alignment by
 * comparing this `obsIndex` (by reference) with their own observation index.
 */
export type ObsSetsColumns = {
  obsIndex: string[];
  columns: {
    /** The hierarchy (level-zero node) name. */
    name: string;
    /** The hierarchy's path in the tree, e.g. ['Cell Type Annotations']. */
    path: string[];
    /** Category code per observation; negative means missing. */
    codes: ArrayLike<number>;
    /** Category names indexed by code. */
    categories: string[];
  }[];
};

export type ObsSetsData = {
  obsIndex: string[];
  obsSets: SetsTree;
  obsSetsMembership: ObsSetsMembership;
  obsSetsColumns?: ObsSetsColumns;
};

export type SampleSetsData = {
  sampleIndex: string[];
  sampleSets: SetsTree;
  sampleSetsMembership: ObsSetsMembership;
};

/** Keys are obs IDs and values are the IDs of the samples that contain them. */
export type SampleEdgesData = {
  sampleEdges: Map<string, string>;
};

// Imaging
export type ObsSegmentationsPolygons = {
  obsSegmentations: { data: number[][][], shape: number[] };
  obsSegmentationsType: 'polygon';
};

export type ObsSegmentationsBitmask = {
  obsSegmentations: {
    instance: AbstractImageWrapper;
    image?: unknown;
    metadata?: unknown;
  };
  obsSegmentationsType: 'bitmask';
};

export type ObsSegmentationsMesh = {
  obsSegmentations: {
    scene: unknown; // TODO: add type
    /** The options of the file definition. */
    sceneOptions?: unknown;
  };
  obsSegmentationsType: 'mesh';
};

export type ObsSegmentationsData = (
  ObsSegmentationsPolygons
  | ObsSegmentationsBitmask
  | ObsSegmentationsMesh
);

export type ImageData = {
  image: {
    instance: AbstractImageWrapper;
    image?: unknown;
    metadata?: unknown;
  };
  featureIndex: string[];
};

/*
export interface LoaderResult<DataType> {
  data: DataType;
  url?: string | { url: string, name: string}[];
  coordinationValues?: { [key: string]: any };
}
*/

export type LoaderParams = {
  type: string,
  fileType: string,
  url?: string,
  requestInit?: RequestInit,
  options?: unknown,
  coordinationValues?: Record<string, unknown>,
};

/*
export abstract class Loader<DataType> {
  fileType: string;

  type: string;

  url?: string;

  requestInit?: RequestInit;

  options?: any;

  coordinationValues?: { [key: string]: any };

  constructor({
    type, fileType,
    url, requestInit,
    options, coordinationValues,
  }: LoaderParams) {
    this.fileType = fileType;
    this.type = type;
    this.url = url;
    this.requestInit = requestInit;
    this.options = options;
    this.coordinationValues = coordinationValues;
  }

  abstract load(): Promise<LoaderResult<DataType>>;
}

export abstract class TwoStepLoader<DataType, DataSourceType> extends Loader<DataType> {
  dataSource: DataSourceType;

  constructor(dataSource: DataSourceType, params: LoaderParams) {
    super(params);
    this.dataSource = dataSource;
  }
}

export abstract class ObsFeatureMatrixLoader extends Loader<ObsFeatureMatrixData> {
  abstract loadAttrs?(): Promise<LoaderResult<ObsFeatureMatrixAttrs>>;
}
*/
