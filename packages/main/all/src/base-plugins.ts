/* eslint-disable max-len */
import type { ComponentType } from 'react';
import {
  FileType,
  DataType,
  ViewType,
  AsyncFunctionType,
  COMPONENT_COORDINATION_TYPES,
  ALT_ZARR_STORE_TYPES,
} from '@vitessce/constants-internal';
import {
  PluginFileType,
  PluginJointFileType,
  PluginViewType,
  PluginCoordinationType,
  PluginAsyncFunction,
} from '@vitessce/plugins';
import type {
  DataLoaderClass,
  DataSourceClass,
} from '@vitessce/plugins';
import {
  z,
  obsEmbeddingCsvSchema,
  obsSetsCsvSchema,
  obsSpotsCsvSchema,
  obsPointsCsvSchema,
  obsLocationsCsvSchema,
  obsLabelsCsvSchema,
  obsColorsCsvSchema,
  featureLabelsCsvSchema,
  sampleSetsCsvSchema,
  obsSetsAnndataSchema,
  sampleSetsAnndataSchema,
  obsEmbeddingAnndataSchema,
  obsSpotsAnndataSchema,
  obsPointsAnndataSchema,
  obsLocationsAnndataSchema,
  obsLabelsAnndataSchema,
  obsFeatureMatrixAnndataSchema,
  obsFeatureColumnsAnndataSchema,
  obsSegmentationsAnndataSchema,
  featureLabelsAnndataSchema,
  sampleEdgesAnndataSchema,
  comparisonMetadataAnndataSchema,
  featureStatsAnndataSchema,
  featureSetStatsAnndataSchema,
  obsSetStatsAnndataSchema,
  rasterJsonSchema,
  anndataZarrSchema,
  anndataH5adSchema,
  spatialdataZarrSchema,
  anndataCellsZarrSchema,
  anndataCellSetsZarrSchema,
  anndataExpressionMatrixZarrSchema,
  cellsJsonSchema,
  imageOmeZarrSchema,
  imageOmeTiffSchema,
  imageDicomSeriesSchema,
  imageRadiologySchema,
  imageSpatialdataSchema,
  obsSegmentationsOmeTiffSchema,
  obsSegmentationsOmeZarrSchema,
  obsSegmentationsSpatialdataSchema,
  obsFeatureMatrixSpatialdataSchema,
  obsSpotsSpatialdataSchema,
  obsPointsSpatialdataSchema,
  obsSetsSpatialdataSchema,
  obsEmbeddingSpatialdataSchema,
  meshGlbSchema,
  ngPrecomputedMeshSchema,
  ngPointAnnotationSchema,
  ngLocationsAnnotationSchema,
  baseCoordinationTypeDefs,
} from '@vitessce/schemas';

// Register view type plugins
import { DescriptionSubscriber } from '@vitessce/description';
import { ObsSetsManagerSubscriber } from '@vitessce/obs-sets-manager';
import {
  EmbeddingScatterplotSubscriber,
  DualEmbeddingScatterplotSubscriber,
} from '@vitessce/scatterplot-embedding';
import { GatingSubscriber } from '@vitessce/scatterplot-gating';
import { SpatialSubscriber } from '@vitessce/spatial';
import { SpatialBetaSubscriber } from '@vitessce/spatial-beta';
import { HeatmapSubscriber } from '@vitessce/heatmap';
import { FeatureListSubscriber } from '@vitessce/feature-list';
import { LayerControllerSubscriber } from '@vitessce/layer-controller';
import { LayerControllerBetaSubscriber } from '@vitessce/layer-controller-beta';
import { LinkControllerSubscriber } from '@vitessce/link-controller';
import { AnnotationControllerSubscriber } from '@vitessce/annotation-controller';
import { StatusSubscriber } from '@vitessce/status';
import { HiGlassSubscriber, GenomicProfilesSubscriber } from '@vitessce/genomic-profiles';
import { NeuroglancerSubscriber } from '@vitessce/neuroglancer';
import {
  CellSetExpressionPlotSubscriber,
  CellSetSizesPlotSubscriber,
  ExpressionHistogramSubscriber,
  DotPlotSubscriber,
  FeatureBarPlotSubscriber,
  TreemapSubscriber,
  VolcanoPlotSubscriber,
  FeatureStatsTableSubscriber,
  CellSetCompositionBarPlotSubscriber,
  FeatureSetEnrichmentBarPlotSubscriber,
  SingleCellSetSelectorSubscriber,
} from '@vitessce/statistical-plots';

// Register file type plugins
import {
  // CSV
  CsvSource,
  ObsSetsCsvLoader,
  ObsEmbeddingCsvLoader,
  ObsSpotsCsvLoader,
  ObsPointsCsvLoader,
  ObsLocationsCsvLoader,
  ObsLabelsCsvLoader,
  ObsColorsCsvLoader,
  ObsFeatureMatrixCsvLoader,
  FeatureLabelsCsvLoader,
  SampleSetsCsvLoader,
} from '@vitessce/csv';
import {
  // JSON
  JsonSource,
  NeighborhoodsJsonLoader,
  ObsSegmentationsJsonLoader,
  ObsSetsJsonLoader,
  AnnotationStoryJsonLoader,
  // Legacy
  RasterJsonAsImageLoader,
  RasterJsonAsObsSegmentationsLoader,
  ClustersJsonAsObsFeatureMatrixLoader,
  GenesJsonAsObsFeatureMatrixLoader,
  CellsJsonAsObsLabelsLoader,
  CellsJsonAsObsEmbeddingLoader,
  CellsJsonAsObsLocationsLoader,
  CellsJsonAsObsSegmentationsLoader,
  MoleculesJsonAsObsLocationsLoader,
  MoleculesJsonAsObsLabelsLoader,
} from '@vitessce/json';
import {
  // AnnData
  AnnDataSource,
  ObsFeatureMatrixAnndataLoader,
  ObsFeatureColumnsAnndataLoader,
  ObsEmbeddingAnndataLoader,
  ObsSpotsAnndataLoader,
  ObsPointsAnndataLoader,
  ObsLocationsAnndataLoader,
  ObsSegmentationsAnndataLoader,
  ObsSetsAnndataLoader,
  ObsLabelsAnndataLoader,
  FeatureLabelsAnndataLoader,
  SampleEdgesAnndataLoader,
  SampleSetsAnndataLoader,
  ComparisonMetadataAnndataLoader,
  FeatureStatsAnndataLoader,
  FeatureSetStatsAnndataLoader,
  ObsSetStatsAnndataLoader,
  // MuData
  MuDataSource,
  // Legacy
  ZarrDataSource,
  MatrixZarrAsObsFeatureMatrixLoader,
  GenomicProfilesZarrLoader,
} from '@vitessce/zarr';

import {
  // OME
  OmeZarrLoader,
  OmeZarrAsObsSegmentationsLoader,
  // SpatialData
  SpatialDataTableSource,
  SpatialDataShapesSource,
  SpatialDataPointsSource,
  SpatialDataImageLoader,
  SpatialDataLabelsLoader,
  SpatialDataObsSpotsLoader,
  SpatialDataObsPointsLoader,
  SpatialDataObsSegmentationsLoader,
  SpatialDataObsSetsLoader,
  SpatialDataObsEmbeddingLoader,
  SpatialDataFeatureLabelsLoader,
  // NG precomputed
  NgPassthroughSource,
  NgPrecomputedMeshLoader,
  NgAnnotationPointsLoader,
  NgAnnotationLocationsLoader,
} from '@vitessce/spatial-zarr';

import {
  OmeTiffAsObsSegmentationsLoader,
  OmeTiffLoader,
  OmeTiffSource,
} from '@vitessce/ome-tiff';
import {
  NiftiLoader,
  DicomLoader,
  DicomSeriesLoader,
  DicomSeriesZipLoader,
  DicomWebLoader,
  RadiologySource,
} from '@vitessce/radiology';
import {
  GlbSource,
  GlbLoader,
} from '@vitessce/glb';

// Joint file types
import {
  BiomarkerSelectSubscriber,
  BiomarkerSelectAltSubscriber,
  ComparativeHeadingSubscriber,
  SampleSetPairManagerSubscriber,
  autocompleteFeature,
  transformFeature,
  getAlternativeTerms,
  getTermMapping,
} from '@vitessce/biomarker-select';
import {
  expandAnndataZarr,
  expandSpatialdataZarr,
} from './joint-file-types.js';
import {
  expandAnndataCellSetsZarr,
  expandAnndataCellsZarr,
  expandAnndataExpressionMatrixZarr,
  expandCellSetsJson,
  expandCellsJson,
  expandClustersJson,
  expandExpressionMatrixZarr,
  expandGenesJson,
  expandMoleculesJson,
  expandRasterJson,
  expandRasterOmeZarr,
} from './joint-file-types-legacy.js';

// Biomarker select UI and default async functions.

// Helper function to use COMPONENT_COORDINATION_TYPES.
function makeViewType<P>(name: keyof typeof COMPONENT_COORDINATION_TYPES, component: ComponentType<P>) {
  // Each view type component declares its own props, which VitS provides.
  return new PluginViewType(name, component as ComponentType, COMPONENT_COORDINATION_TYPES[name]);
}

function makeFileType(name: string, dataType: string, dataLoaderClass: DataLoaderClass, dataSourceClass: DataSourceClass, optionsSchema: z.ZodTypeAny) {
  return new PluginFileType(name, dataType, dataLoaderClass, dataSourceClass, optionsSchema);
}
// For when we have multiple file types with the same data type and options schema,
// e.g., for Zip- and H5AD- variants of Zarr file types.
function makeZarrFileTypes(name: string, dataType: string, dataLoaderClass: DataLoaderClass, dataSourceClass: DataSourceClass, optionsSchema: z.ZodObject) {
  const altFileTypes = ALT_ZARR_STORE_TYPES[name];
  if (!altFileTypes) {
    throw new Error(`No alternative file types found for Zarr-based fileType ${name}`);
  }
  return [
    new PluginFileType(name, dataType, dataLoaderClass, dataSourceClass, optionsSchema),
    ...Object.entries(altFileTypes).map(([key, fileType]) => {
      const extendedOptionsSchema = key === 'h5ad' ? optionsSchema.extend({
        refSpecUrl: z.string().optional(),
      }) : optionsSchema;
      return new PluginFileType(fileType, dataType, dataLoaderClass, dataSourceClass, extendedOptionsSchema);
    }),
  ];
}

export const baseViewTypes = [
  makeViewType(ViewType.DESCRIPTION, DescriptionSubscriber),
  makeViewType(ViewType.OBS_SETS, ObsSetsManagerSubscriber),
  makeViewType(ViewType.SCATTERPLOT, EmbeddingScatterplotSubscriber),
  makeViewType(ViewType.DUAL_SCATTERPLOT, DualEmbeddingScatterplotSubscriber),
  makeViewType(ViewType.GATING, GatingSubscriber),
  makeViewType(ViewType.SPATIAL, SpatialSubscriber),
  makeViewType(ViewType.SPATIAL_BETA, SpatialBetaSubscriber),
  makeViewType(ViewType.HEATMAP, HeatmapSubscriber),
  makeViewType(ViewType.FEATURE_LIST, FeatureListSubscriber),
  makeViewType(ViewType.LAYER_CONTROLLER, LayerControllerSubscriber),
  makeViewType(ViewType.LAYER_CONTROLLER_BETA, LayerControllerBetaSubscriber),
  makeViewType(ViewType.STATUS, StatusSubscriber),
  makeViewType(ViewType.OBS_SET_FEATURE_VALUE_DISTRIBUTION, CellSetExpressionPlotSubscriber),
  makeViewType(ViewType.OBS_SET_SIZES, CellSetSizesPlotSubscriber),
  makeViewType(ViewType.FEATURE_VALUE_HISTOGRAM, ExpressionHistogramSubscriber),
  makeViewType(ViewType.FEATURE_BAR_PLOT, FeatureBarPlotSubscriber),
  makeViewType('higlass', HiGlassSubscriber),
  makeViewType(ViewType.GENOMIC_PROFILES, GenomicProfilesSubscriber),
  makeViewType(ViewType.DOT_PLOT, DotPlotSubscriber),
  makeViewType(ViewType.VOLCANO_PLOT, VolcanoPlotSubscriber),
  makeViewType(ViewType.FEATURE_STATS_TABLE, FeatureStatsTableSubscriber),
  makeViewType(ViewType.SINGLE_OBS_SET_SELECTOR, SingleCellSetSelectorSubscriber),
  makeViewType(ViewType.BIOMARKER_SELECT, BiomarkerSelectSubscriber),
  makeViewType(ViewType.BIOMARKER_SELECT_ALT, BiomarkerSelectAltSubscriber),
  makeViewType(ViewType.LINK_CONTROLLER, LinkControllerSubscriber),
  makeViewType(ViewType.NEUROGLANCER, NeuroglancerSubscriber),
  makeViewType(ViewType.TREEMAP, TreemapSubscriber),
  makeViewType(ViewType.COMPARATIVE_HEADING, ComparativeHeadingSubscriber),
  makeViewType(ViewType.SAMPLE_SET_PAIR_MANAGER, SampleSetPairManagerSubscriber),
  makeViewType(ViewType.OBS_SET_COMPOSITION_BAR_PLOT, CellSetCompositionBarPlotSubscriber),
  makeViewType(ViewType.FEATURE_SET_ENRICHMENT_BAR_PLOT, FeatureSetEnrichmentBarPlotSubscriber),
  makeViewType(ViewType.ANNOTATION_CONTROLLER, AnnotationControllerSubscriber),
];

export const baseFileTypes = [
  // All CSV file types
  makeFileType(FileType.OBS_SETS_CSV, DataType.OBS_SETS, ObsSetsCsvLoader, CsvSource, obsSetsCsvSchema),
  makeFileType(FileType.OBS_EMBEDDING_CSV, DataType.OBS_EMBEDDING, ObsEmbeddingCsvLoader, CsvSource, obsEmbeddingCsvSchema),
  makeFileType(FileType.OBS_SPOTS_CSV, DataType.OBS_SPOTS, ObsSpotsCsvLoader, CsvSource, obsSpotsCsvSchema),
  makeFileType(FileType.OBS_POINTS_CSV, DataType.OBS_POINTS, ObsPointsCsvLoader, CsvSource, obsPointsCsvSchema),
  makeFileType(FileType.OBS_LOCATIONS_CSV, DataType.OBS_LOCATIONS, ObsLocationsCsvLoader, CsvSource, obsLocationsCsvSchema),
  makeFileType(FileType.OBS_LABELS_CSV, DataType.OBS_LABELS, ObsLabelsCsvLoader, CsvSource, obsLabelsCsvSchema),
  makeFileType(FileType.OBS_COLORS_CSV, DataType.OBS_COLORS, ObsColorsCsvLoader, CsvSource, obsColorsCsvSchema),
  makeFileType(FileType.OBS_FEATURE_MATRIX_CSV, DataType.OBS_FEATURE_MATRIX, ObsFeatureMatrixCsvLoader, CsvSource, z.null()),
  makeFileType(FileType.FEATURE_LABELS_CSV, DataType.FEATURE_LABELS, FeatureLabelsCsvLoader, CsvSource, featureLabelsCsvSchema),
  makeFileType(FileType.SAMPLE_SETS_CSV, DataType.SAMPLE_SETS, SampleSetsCsvLoader, CsvSource, sampleSetsCsvSchema),
  // All JSON file types
  makeFileType(FileType.OBS_SEGMENTATIONS_JSON, DataType.OBS_SEGMENTATIONS, ObsSegmentationsJsonLoader, JsonSource, z.null()),
  makeFileType(FileType.OBS_SETS_JSON, DataType.OBS_SETS, ObsSetsJsonLoader, JsonSource, z.null()),
  makeFileType(FileType.ANNOTATION_STORY_JSON, DataType.ANNOTATION_STORY, AnnotationStoryJsonLoader, JsonSource, z.null()),
  // All AnnData file types
  ...makeZarrFileTypes(FileType.OBS_SETS_ANNDATA_ZARR, DataType.OBS_SETS, ObsSetsAnndataLoader, AnnDataSource, obsSetsAnndataSchema),
  ...makeZarrFileTypes(FileType.OBS_EMBEDDING_ANNDATA_ZARR, DataType.OBS_EMBEDDING, ObsEmbeddingAnndataLoader, AnnDataSource, obsEmbeddingAnndataSchema),
  ...makeZarrFileTypes(FileType.OBS_SPOTS_ANNDATA_ZARR, DataType.OBS_SPOTS, ObsSpotsAnndataLoader, AnnDataSource, obsSpotsAnndataSchema),
  ...makeZarrFileTypes(FileType.OBS_POINTS_ANNDATA_ZARR, DataType.OBS_POINTS, ObsPointsAnndataLoader, AnnDataSource, obsPointsAnndataSchema),
  ...makeZarrFileTypes(FileType.OBS_LOCATIONS_ANNDATA_ZARR, DataType.OBS_LOCATIONS, ObsLocationsAnndataLoader, AnnDataSource, obsLocationsAnndataSchema),
  ...makeZarrFileTypes(FileType.OBS_LABELS_ANNDATA_ZARR, DataType.OBS_LABELS, ObsLabelsAnndataLoader, AnnDataSource, obsLabelsAnndataSchema),
  ...makeZarrFileTypes(FileType.OBS_FEATURE_MATRIX_ANNDATA_ZARR, DataType.OBS_FEATURE_MATRIX, ObsFeatureMatrixAnndataLoader, AnnDataSource, obsFeatureMatrixAnndataSchema),
  ...makeZarrFileTypes(FileType.OBS_FEATURE_COLUMNS_ANNDATA_ZARR, DataType.OBS_FEATURE_MATRIX, ObsFeatureColumnsAnndataLoader, AnnDataSource, obsFeatureColumnsAnndataSchema),
  ...makeZarrFileTypes(FileType.OBS_SEGMENTATIONS_ANNDATA_ZARR, DataType.OBS_SEGMENTATIONS, ObsSegmentationsAnndataLoader, AnnDataSource, obsSegmentationsAnndataSchema),
  ...makeZarrFileTypes(FileType.FEATURE_LABELS_ANNDATA_ZARR, DataType.FEATURE_LABELS, FeatureLabelsAnndataLoader, AnnDataSource, featureLabelsAnndataSchema),
  ...makeZarrFileTypes(FileType.SAMPLE_EDGES_ANNDATA_ZARR, DataType.SAMPLE_EDGES, SampleEdgesAnndataLoader, AnnDataSource, sampleEdgesAnndataSchema),
  ...makeZarrFileTypes(FileType.SAMPLE_SETS_ANNDATA_ZARR, DataType.SAMPLE_SETS, SampleSetsAnndataLoader, AnnDataSource, sampleSetsAnndataSchema),

  ...makeZarrFileTypes(FileType.COMPARISON_METADATA_ANNDATA_ZARR, DataType.COMPARISON_METADATA, ComparisonMetadataAnndataLoader, AnnDataSource, comparisonMetadataAnndataSchema),
  ...makeZarrFileTypes(FileType.COMPARATIVE_FEATURE_STATS_ANNDATA_ZARR, DataType.FEATURE_STATS, FeatureStatsAnndataLoader, AnnDataSource, featureStatsAnndataSchema),
  ...makeZarrFileTypes(FileType.COMPARATIVE_FEATURE_SET_STATS_ANNDATA_ZARR, DataType.FEATURE_SET_STATS, FeatureSetStatsAnndataLoader, AnnDataSource, featureSetStatsAnndataSchema),
  ...makeZarrFileTypes(FileType.COMPARATIVE_OBS_SET_STATS_ANNDATA_ZARR, DataType.OBS_SET_STATS, ObsSetStatsAnndataLoader, AnnDataSource, obsSetStatsAnndataSchema),
  // All MuData file types
  makeFileType(FileType.OBS_SETS_MUDATA_ZARR, DataType.OBS_SETS, ObsSetsAnndataLoader, MuDataSource, obsSetsAnndataSchema),
  makeFileType(FileType.OBS_EMBEDDING_MUDATA_ZARR, DataType.OBS_EMBEDDING, ObsEmbeddingAnndataLoader, MuDataSource, obsEmbeddingAnndataSchema),
  makeFileType(FileType.OBS_SPOTS_MUDATA_ZARR, DataType.OBS_SPOTS, ObsSpotsAnndataLoader, MuDataSource, obsSpotsAnndataSchema),
  makeFileType(FileType.OBS_POINTS_MUDATA_ZARR, DataType.OBS_POINTS, ObsPointsAnndataLoader, MuDataSource, obsPointsAnndataSchema),
  makeFileType(FileType.OBS_LOCATIONS_MUDATA_ZARR, DataType.OBS_LOCATIONS, ObsLocationsAnndataLoader, MuDataSource, obsLocationsAnndataSchema),
  makeFileType(FileType.OBS_LABELS_MUDATA_ZARR, DataType.OBS_LABELS, ObsLabelsAnndataLoader, MuDataSource, obsLabelsAnndataSchema),
  makeFileType(FileType.OBS_FEATURE_MATRIX_MUDATA_ZARR, DataType.OBS_FEATURE_MATRIX, ObsFeatureMatrixAnndataLoader, MuDataSource, obsFeatureMatrixAnndataSchema),
  makeFileType(FileType.OBS_SEGMENTATIONS_MUDATA_ZARR, DataType.OBS_SEGMENTATIONS, ObsSegmentationsAnndataLoader, MuDataSource, obsSegmentationsAnndataSchema),
  makeFileType(FileType.FEATURE_LABELS_MUDATA_ZARR, DataType.FEATURE_LABELS, FeatureLabelsAnndataLoader, MuDataSource, featureLabelsAnndataSchema),
  // All OME file types
  ...makeZarrFileTypes(FileType.IMAGE_OME_ZARR, DataType.IMAGE, OmeZarrLoader, ZarrDataSource, imageOmeZarrSchema),
  makeFileType(FileType.IMAGE_OME_TIFF, DataType.IMAGE, OmeTiffLoader, OmeTiffSource, imageOmeTiffSchema),
  ...makeZarrFileTypes(FileType.OBS_SEGMENTATIONS_OME_ZARR, DataType.OBS_SEGMENTATIONS, OmeZarrAsObsSegmentationsLoader, ZarrDataSource, obsSegmentationsOmeZarrSchema),
  makeFileType(FileType.OBS_SEGMENTATIONS_OME_TIFF, DataType.OBS_SEGMENTATIONS, OmeTiffAsObsSegmentationsLoader, OmeTiffSource, obsSegmentationsOmeTiffSchema),
  // Radiology file types
  makeFileType(FileType.IMAGE_NIFTI, DataType.IMAGE, NiftiLoader, RadiologySource, imageRadiologySchema),
  makeFileType(FileType.IMAGE_DICOMWEB, DataType.IMAGE, DicomWebLoader, RadiologySource, imageRadiologySchema),
  makeFileType(FileType.IMAGE_DICOM, DataType.IMAGE, DicomLoader, RadiologySource, imageRadiologySchema),
  makeFileType(FileType.IMAGE_DICOM_SERIES, DataType.IMAGE, DicomSeriesLoader, RadiologySource, imageDicomSeriesSchema),
  makeFileType(FileType.IMAGE_DICOM_SERIES_ZIP, DataType.IMAGE, DicomSeriesZipLoader, RadiologySource, imageRadiologySchema),
  // SpatialData file types
  ...makeZarrFileTypes(FileType.IMAGE_SPATIALDATA_ZARR, DataType.IMAGE, SpatialDataImageLoader, ZarrDataSource, imageSpatialdataSchema),
  ...makeZarrFileTypes(FileType.LABELS_SPATIALDATA_ZARR, DataType.OBS_SEGMENTATIONS, SpatialDataLabelsLoader, ZarrDataSource, obsSegmentationsSpatialdataSchema),
  ...makeZarrFileTypes(FileType.SHAPES_SPATIALDATA_ZARR, DataType.OBS_SEGMENTATIONS, SpatialDataObsSegmentationsLoader, SpatialDataShapesSource, obsSegmentationsSpatialdataSchema),
  ...makeZarrFileTypes(FileType.OBS_SPOTS_SPATIALDATA_ZARR, DataType.OBS_SPOTS, SpatialDataObsSpotsLoader, SpatialDataShapesSource, obsSpotsSpatialdataSchema),
  ...makeZarrFileTypes(FileType.OBS_POINTS_SPATIALDATA_ZARR, DataType.OBS_POINTS, SpatialDataObsPointsLoader, SpatialDataPointsSource, obsPointsSpatialdataSchema),
  ...makeZarrFileTypes(FileType.OBS_FEATURE_MATRIX_SPATIALDATA_ZARR, DataType.OBS_FEATURE_MATRIX, ObsFeatureMatrixAnndataLoader, SpatialDataTableSource, obsFeatureMatrixSpatialdataSchema),
  ...makeZarrFileTypes(FileType.OBS_SETS_SPATIALDATA_ZARR, DataType.OBS_SETS, SpatialDataObsSetsLoader, SpatialDataTableSource, obsSetsSpatialdataSchema),
  ...makeZarrFileTypes(FileType.OBS_EMBEDDING_SPATIALDATA_ZARR, DataType.OBS_EMBEDDING, SpatialDataObsEmbeddingLoader, SpatialDataTableSource, obsEmbeddingSpatialdataSchema),
  ...makeZarrFileTypes(FileType.FEATURE_LABELS_SPATIALDATA_ZARR, DataType.FEATURE_LABELS, SpatialDataFeatureLabelsLoader, SpatialDataTableSource, featureLabelsAnndataSchema),

  makeFileType(FileType.OBS_SEGMENTATIONS_GLB, DataType.OBS_SEGMENTATIONS, GlbLoader, GlbSource, meshGlbSchema),
  makeFileType(FileType.OBS_SEGMENTATIONS_NG_PRECOMPUTED, DataType.OBS_SEGMENTATIONS, NgPrecomputedMeshLoader, NgPassthroughSource, ngPrecomputedMeshSchema),
  makeFileType(FileType.OBS_POINTS_NG_ANNOTATIONS, DataType.OBS_POINTS, NgAnnotationPointsLoader, NgPassthroughSource, ngPointAnnotationSchema),
  makeFileType(FileType.OBS_LOCATIONS_NG_ANNOTATIONS, DataType.OBS_LOCATIONS, NgAnnotationLocationsLoader, NgPassthroughSource, ngLocationsAnnotationSchema),

  // All legacy file types
  makeFileType(FileType.OBS_FEATURE_MATRIX_EXPRESSION_MATRIX_ZARR, DataType.OBS_FEATURE_MATRIX, MatrixZarrAsObsFeatureMatrixLoader, ZarrDataSource, z.null()),
  makeFileType(FileType.IMAGE_RASTER_JSON, DataType.IMAGE, RasterJsonAsImageLoader, JsonSource, rasterJsonSchema),
  makeFileType(FileType.OBS_SEGMENTATIONS_RASTER_JSON, DataType.OBS_SEGMENTATIONS, RasterJsonAsObsSegmentationsLoader, JsonSource, rasterJsonSchema),
  makeFileType(FileType.OBS_SETS_CELL_SETS_JSON, DataType.OBS_SETS, ObsSetsJsonLoader, JsonSource, z.null()),
  makeFileType(FileType.OBS_FEATURE_MATRIX_CLUSTERS_JSON, DataType.OBS_FEATURE_MATRIX, ClustersJsonAsObsFeatureMatrixLoader, JsonSource, z.null()),
  makeFileType(FileType.OBS_FEATURE_MATRIX_GENES_JSON, DataType.OBS_FEATURE_MATRIX, GenesJsonAsObsFeatureMatrixLoader, JsonSource, z.null()),
  makeFileType(FileType.OBS_LABELS_CELLS_JSON, DataType.OBS_LABELS, CellsJsonAsObsLabelsLoader, JsonSource, z.null()),
  makeFileType(FileType.OBS_EMBEDDING_CELLS_JSON, DataType.OBS_EMBEDDING, CellsJsonAsObsEmbeddingLoader, JsonSource, z.null()),
  makeFileType(FileType.OBS_LOCATIONS_CELLS_JSON, DataType.OBS_LOCATIONS, CellsJsonAsObsLocationsLoader, JsonSource, z.null()),
  makeFileType(FileType.OBS_SEGMENTATIONS_CELLS_JSON, DataType.OBS_SEGMENTATIONS, CellsJsonAsObsSegmentationsLoader, JsonSource, z.null()),
  makeFileType(FileType.OBS_LOCATIONS_MOLECULES_JSON, DataType.OBS_LOCATIONS, MoleculesJsonAsObsLocationsLoader, JsonSource, z.null()),
  makeFileType(FileType.OBS_LABELS_MOLECULES_JSON, DataType.OBS_LABELS, MoleculesJsonAsObsLabelsLoader, JsonSource, z.null()),
  makeFileType(FileType.NEIGHBORHOODS_JSON, DataType.NEIGHBORHOODS, NeighborhoodsJsonLoader, JsonSource, z.null()),
  makeFileType(FileType.GENOMIC_PROFILES_ZARR, DataType.GENOMIC_PROFILES, GenomicProfilesZarrLoader, ZarrDataSource, z.null()),
  makeFileType(FileType.GENOMIC_PROFILES_ZARR_ZIP, DataType.GENOMIC_PROFILES, GenomicProfilesZarrLoader, ZarrDataSource, z.null()),
];

export const baseJointFileTypes = [
  new PluginJointFileType(FileType.ANNDATA_ZARR, expandAnndataZarr, anndataZarrSchema),
  new PluginJointFileType(FileType.ANNDATA_ZARR_ZIP, expandAnndataZarr, anndataZarrSchema),
  new PluginJointFileType(FileType.ANNDATA_H5AD, expandAnndataZarr, anndataH5adSchema),
  new PluginJointFileType(FileType.SPATIALDATA_ZARR, expandSpatialdataZarr, spatialdataZarrSchema),
  new PluginJointFileType(FileType.SPATIALDATA_ZARR_ZIP, expandSpatialdataZarr, spatialdataZarrSchema),
  // For legacy file types:
  new PluginJointFileType(FileType.ANNDATA_CELLS_ZARR, expandAnndataCellsZarr, anndataCellsZarrSchema),
  new PluginJointFileType(FileType.ANNDATA_CELL_SETS_ZARR, expandAnndataCellSetsZarr, anndataCellSetsZarrSchema),
  new PluginJointFileType(FileType.ANNDATA_EXPRESSION_MATRIX_ZARR, expandAnndataExpressionMatrixZarr, anndataExpressionMatrixZarrSchema),
  new PluginJointFileType(FileType.EXPRESSION_MATRIX_ZARR, expandExpressionMatrixZarr, z.null()),
  new PluginJointFileType(FileType.RASTER_JSON, expandRasterJson, rasterJsonSchema),
  new PluginJointFileType(FileType.RASTER_OME_ZARR, expandRasterOmeZarr, z.null()),
  new PluginJointFileType(FileType.CELL_SETS_JSON, expandCellSetsJson, z.null()),
  new PluginJointFileType(FileType.CLUSTERS_JSON, expandClustersJson, z.null()),
  new PluginJointFileType(FileType.GENES_JSON, expandGenesJson, z.null()),
  new PluginJointFileType(FileType.CELLS_JSON, expandCellsJson, cellsJsonSchema),
  new PluginJointFileType(FileType.MOLECULES_JSON, expandMoleculesJson, z.null()),
];

export const baseCoordinationTypes = Object.entries(baseCoordinationTypeDefs).map(
  ([name, { defaultValue, schema }]) => new PluginCoordinationType(name, defaultValue, schema),
);

export const baseAsyncFunctions = [
  new PluginAsyncFunction(AsyncFunctionType.AUTOCOMPLETE_FEATURE, autocompleteFeature),
  new PluginAsyncFunction(AsyncFunctionType.TRANSFORM_FEATURE, transformFeature),
  new PluginAsyncFunction(AsyncFunctionType.GET_ALTERNATIVE_TERMS, getAlternativeTerms),
  new PluginAsyncFunction(AsyncFunctionType.GET_TERM_MAPPING, getTermMapping),
];
