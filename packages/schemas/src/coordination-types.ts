/* eslint-disable max-len */
import { z } from 'zod';
import { CoordinationType } from '@vitessce/constants-internal';
import { obsSetPath, rgbArray, obsSetsSchema } from './shared.js';
import {
  imageLayerObj,
  cellsLayerObj,
  neighborhoodsLayerObj,
  moleculesLayerObj,
} from './spatial-layers.js';
import { annotationStoryObj, annotationShapesArray } from './annotation-frames.js';

/**
 * Pair a default value with the schema of its coordination type,
 * so that TypeScript checks the default against the schema.
 */
function coordinationType<S extends z.ZodType>(defaultValue: z.output<S>, schema: S) {
  return { defaultValue, schema };
}

/**
 * The default value and value schema of each base coordination type.
 */
export const baseCoordinationTypeDefs = {
  [CoordinationType.META_COORDINATION_SCOPES]: coordinationType(
    null,
    z.record(z.string(), z.unknown()).nullable(),
  ),
  [CoordinationType.META_COORDINATION_SCOPES_BY]: coordinationType(
    null,
    z.record(z.string(), z.unknown()).nullable(),
  ),
  [CoordinationType.DATASET]: coordinationType(null, z.string().nullable()),
  [CoordinationType.OBS_TYPE]: coordinationType('cell', z.string()),
  [CoordinationType.FEATURE_TYPE]: coordinationType('gene', z.string()),
  [CoordinationType.FEATURE_VALUE_TYPE]: coordinationType('expression', z.string()),
  [CoordinationType.OBS_LABELS_TYPE]: coordinationType(null, z.string().nullable()),
  [CoordinationType.FEATURE_LABELS_TYPE]: coordinationType(null, z.string().nullable()),
  [CoordinationType.EMBEDDING_ZOOM]: coordinationType(null, z.number().nullable()),
  [CoordinationType.EMBEDDING_ROTATION]: coordinationType(0, z.number().nullable()),
  [CoordinationType.EMBEDDING_TARGET_X]: coordinationType(null, z.number().nullable()),
  [CoordinationType.EMBEDDING_TARGET_Y]: coordinationType(null, z.number().nullable()),
  [CoordinationType.EMBEDDING_TARGET_Z]: coordinationType(0, z.number().nullable()),
  [CoordinationType.EMBEDDING_TYPE]: coordinationType(null, z.string().nullable()),
  [CoordinationType.EMBEDDING_OBS_SET_POLYGONS_VISIBLE]: coordinationType(
    false,
    z.boolean(),
  ),
  [CoordinationType.EMBEDDING_OBS_SET_LABELS_VISIBLE]: coordinationType(false, z.boolean()),
  [CoordinationType.EMBEDDING_OBS_SET_LABEL_SIZE]: coordinationType(14, z.number()),
  [CoordinationType.EMBEDDING_OBS_RADIUS]: coordinationType(1, z.number()),
  [CoordinationType.EMBEDDING_OBS_OPACITY]: coordinationType(1, z.number()),
  [CoordinationType.EMBEDDING_OBS_RADIUS_MODE]: coordinationType('auto', z.enum(['manual', 'auto'])),
  [CoordinationType.EMBEDDING_OBS_OPACITY_MODE]: coordinationType('auto', z.enum(['manual', 'auto'])),
  [CoordinationType.SPATIAL_ZOOM]: coordinationType(null, z.number().nullable()),
  [CoordinationType.SPATIAL_ROTATION]: coordinationType(0, z.number().nullable()),
  [CoordinationType.SPATIAL_TARGET_X]: coordinationType(null, z.number().nullable()),
  [CoordinationType.SPATIAL_TARGET_Y]: coordinationType(null, z.number().nullable()),
  [CoordinationType.SPATIAL_TARGET_Z]: coordinationType(null, z.number().nullable()),
  [CoordinationType.SPATIAL_ROTATION_X]: coordinationType(0, z.number().nullable()),
  [CoordinationType.SPATIAL_ROTATION_Y]: coordinationType(0, z.number().nullable()),
  [CoordinationType.SPATIAL_ROTATION_Z]: coordinationType(0, z.number().nullable()),
  [CoordinationType.SPATIAL_ROTATION_ORBIT]: coordinationType(0, z.number().nullable()),
  [CoordinationType.SPATIAL_ORBIT_AXIS]: coordinationType('Y', z.string().nullable()),
  [CoordinationType.SPATIAL_AXIS_FIXED]: coordinationType(false, z.boolean().nullable()),
  // A raw 3D camera state, shared between 3D views: neuroglancer, and spatialBeta
  // in 3D mode (both the Deck.gl and the accelerated volume rendering).
  // A non-null value indicates that the views should be synchronized.
  [CoordinationType.SPATIAL_CAMERA_SNAPSHOT]: coordinationType(
    null,
    z.object({
      // Orbit target / pivot point, in the physical units of the data
      // (see metersPerUnit, which neuroglancer and spatialBeta also set).
      position: z.array(z.number()).length(3),
      // Camera orientation [x, y, z, w], in the Y-up frame used by spatialBeta.
      quaternion: z.array(z.number()).length(4),
      // Height of the visible region at the pivot (Neuroglancer's projectionScale).
      projectionScale: z.number(),
      fovDegrees: z.number(),
      // Physical size of one world unit, when the view that set it knows it.
      metersPerUnit: z.number().optional(),
      // The view type that set it, such as 'neuroglancer'.
      source: z.string().optional(),
    }).nullable(),
  ),
  [CoordinationType.SPATIAL_IMAGE_LAYER]: coordinationType(null, imageLayerObj.nullable()),
  [CoordinationType.SPATIAL_SEGMENTATION_LAYER]: coordinationType(
    null,
    z.union([
      cellsLayerObj, imageLayerObj,
    ]).nullable(),
  ),
  [CoordinationType.SPATIAL_NEIGHBORHOOD_LAYER]: coordinationType(
    null,
    neighborhoodsLayerObj.nullable(),
  ),
  [CoordinationType.SPATIAL_POINT_LAYER]: coordinationType(
    null,
    moleculesLayerObj.nullable(),
  ),
  [CoordinationType.HEATMAP_ZOOM_X]: coordinationType(0, z.number()),
  [CoordinationType.HEATMAP_ZOOM_Y]: coordinationType(0, z.number()),
  [CoordinationType.HEATMAP_TARGET_X]: coordinationType(0, z.number()),
  [CoordinationType.HEATMAP_TARGET_Y]: coordinationType(0, z.number()),
  [CoordinationType.HEATMAP_FEATURE_SORT_ORDER]: coordinationType(
    'original',
    z.enum(['original', 'alphabetical', 'expression']),
  ),
  // Null sorts by the feature labels when the dataset has them, like the feature list.
  [CoordinationType.HEATMAP_FEATURE_SORT_KEY]: coordinationType(
    null,
    z.enum(['featureIndex', 'featureLabels']).nullable(),
  ),
  [CoordinationType.HEATMAP_OBS_SET_SORT_ORDER]: coordinationType(
    'original',
    z.enum(['original', 'alphabetical', 'size']),
  ),
  [CoordinationType.OBS_FILTER]: coordinationType(null, z.array(z.string()).nullable()),
  [CoordinationType.OBS_HIGHLIGHT]: coordinationType(null, z.string().nullable()),
  [CoordinationType.OBS_SELECTION]: coordinationType(null, z.array(z.string()).nullable()),
  [CoordinationType.OBS_SET_SELECTION]: coordinationType(
    null,
    z.array(obsSetPath).nullable(),
  ),
  [CoordinationType.OBS_SELECTION_MODE]: coordinationType(null, z.enum(['obsSelection', 'obsSetSelection']).nullable()),
  [CoordinationType.OBS_SET_FILTER]: coordinationType(
    null,
    z.array(obsSetPath).nullable(),
  ),
  [CoordinationType.OBS_FILTER_MODE]: coordinationType(null, z.enum(['obsFilter', 'obsSetFilter']).nullable()),
  [CoordinationType.OBS_SET_EXPANSION]: coordinationType(
    null,
    z.array(obsSetPath).nullable(),
  ),
  [CoordinationType.OBS_SET_HIGHLIGHT]: coordinationType(null, obsSetPath.nullable()),
  [CoordinationType.OBS_SET_COLOR]: coordinationType(
    null,
    z.array(z.object({
      path: obsSetPath,
      color: rgbArray,
    })).nullable(),
  ),
  [CoordinationType.FEATURE_COLOR]: coordinationType(
    null,
    z.array(z.object({
      name: z.string(),
      color: rgbArray,
      opacity: z.number().min(0).max(1).optional(),
    })).nullable(),
  ),
  [CoordinationType.OBS_COLOR_ENCODING]: coordinationType(
    'cellSetSelection',
    z.enum([
      'geneSelection', 'cellSetSelection', 'spatialChannelColor', 'spatialLayerColor', 'obsLabels',
      // For per-observation colors loaded from an obsColors data type.
      'obsColors',
      // For point coloring.
      'random', 'randomByFeature',
      // For the treemap, to color by the selected sample sets.
      'sampleSetSelection',
    ]),
  ),
  [CoordinationType.FEATURE_FILTER]: coordinationType(null, z.array(z.string()).nullable()),
  [CoordinationType.FEATURE_HIGHLIGHT]: coordinationType(null, z.string().nullable()),
  [CoordinationType.FEATURE_SELECTION]: coordinationType(
    null,
    z.array(z.string()).nullable(),
  ),
  [CoordinationType.FEATURE_AGGREGATION_STRATEGY]: coordinationType(null, z.union([
    z.enum([
      'first', 'last', 'mean', 'sum', 'difference',
    ]),
    // An index of a featureSelection array element.
    z.number(),
    // The name of a featureSelection array element.
    // Any string other than the reserved values above is treated as a feature name.
    z.string(),
  ]).nullable()),
  [CoordinationType.FEATURE_VALUE_OUTLIER_MODE]: coordinationType(
    null,
    // keepAll: show every value (e.g., matching the Scanpy violin plot default).
    // keepWithinChauvenetFences: remove values beyond mean +/- 3 standard deviations.
    // keepWithinTukeyInnerFences: remove values beyond [Q1 - 1.5 * IQR, Q3 + 1.5 * IQR].
    // null is treated as 'keepWithinChauvenetFences'.
    z.enum(['keepAll', 'keepWithinChauvenetFences', 'keepWithinTukeyInnerFences']).nullable(),
  ),
  [CoordinationType.FEATURE_SET_SELECTION]: coordinationType(
    null,
    z.array(obsSetPath).nullable(),
  ),
  [CoordinationType.FEATURE_SELECTION_MODE]: coordinationType(null, z.enum(['featureSelection', 'featureSetSelection']).nullable()),
  [CoordinationType.FEATURE_SET_FILTER]: coordinationType(
    null,
    z.array(obsSetPath).nullable(),
  ),
  [CoordinationType.FEATURE_FILTER_MODE]: coordinationType(null, z.enum(['featureFilter', 'featureSetFilter', 'featureSelection']).nullable()),
  [CoordinationType.FEATURE_VALUE_TRANSFORM]: coordinationType(
    null,
    z.enum(['log1p', 'arcsinh']).nullable(),
  ),
  [CoordinationType.FEATURE_VALUE_TRANSFORM_COEFFICIENT]: coordinationType(
    1,
    z.number(),
  ),
  [CoordinationType.FEATURE_VALUE_POSITIVITY_THRESHOLD]: coordinationType(
    0,
    z.number(),
  ),
  [CoordinationType.TOOLTIPS_VISIBLE]: coordinationType(
    true,
    z.boolean(),
  ),
  [CoordinationType.FEATURE_VALUE_COLORMAP]: coordinationType(
    'plasma',
    z.string().nullable(),
  ),
  [CoordinationType.FEATURE_VALUE_COLORMAP_RANGE]: coordinationType(
    [0.0, 1.0],
    z.array(z.number()).length(2),
  ),
  [CoordinationType.GATING_FEATURE_SELECTION_X]: coordinationType(
    null,
    z.string().nullable(),
  ),
  [CoordinationType.GATING_FEATURE_SELECTION_Y]: coordinationType(
    null,
    z.string().nullable(),
  ),
  [CoordinationType.GENOMIC_ZOOM_X]: coordinationType(0, z.number()),
  [CoordinationType.GENOMIC_ZOOM_Y]: coordinationType(0, z.number()),
  [CoordinationType.GENOMIC_TARGET_X]: coordinationType(1549999999.5, z.number()),
  [CoordinationType.GENOMIC_TARGET_Y]: coordinationType(1549999999.5, z.number()),
  [CoordinationType.ADDITIONAL_OBS_SETS]: coordinationType(null, obsSetsSchema.nullable()),
  [CoordinationType.MOLECULE_HIGHLIGHT]: coordinationType(null, z.string().nullable()),
  [CoordinationType.FILE_UID]: coordinationType(null, z.string().nullable()),
  [CoordinationType.IMAGE_LAYER]: coordinationType(null, z.string().nullable()),
  [CoordinationType.IMAGE_CHANNEL]: coordinationType(null, z.string().nullable()),
  [CoordinationType.SEGMENTATION_LAYER]: coordinationType(null, z.string().nullable()),
  [CoordinationType.SEGMENTATION_CHANNEL]: coordinationType(null, z.string().nullable()),
  [CoordinationType.SPATIAL_TARGET_C]: coordinationType(null, z.number().or(z.string()).nullable()),
  [CoordinationType.SPATIAL_LAYER_LABEL]: coordinationType(null, z.string().nullable()),
  [CoordinationType.SPATIAL_TARGET_T]: coordinationType(null, z.number().nullable()),
  [CoordinationType.SPATIAL_LAYER_VISIBLE]: coordinationType(true, z.boolean()),
  [CoordinationType.SPATIAL_LAYER_OPACITY]: coordinationType(1.0, z.number()),
  [CoordinationType.SPATIAL_LAYER_OPACITY_UNSELECTED]: coordinationType(0.25, z.number().min(0).max(1)),
  [CoordinationType.SPATIAL_LAYER_COLORMAP]: coordinationType(null, z.string().nullable()), // TODO: enum to be more strict
  [CoordinationType.SPATIAL_LAYER_TRANSPARENT_COLOR]: coordinationType(null, z.array(z.number()).length(3).nullable()),
  [CoordinationType.SPATIAL_LAYER_MODEL_MATRIX]: coordinationType(null, z.array(z.number()).length(16).nullable()),
  [CoordinationType.SPATIAL_CHANNEL_VISIBLE]: coordinationType(true, z.boolean()),
  [CoordinationType.SPATIAL_CHANNEL_OPACITY]: coordinationType(1.0, z.number()),
  [CoordinationType.SPATIAL_CHANNEL_WINDOW]: coordinationType(null, z.array(z.number()).length(2).nullable()),
  [CoordinationType.SPATIAL_CHANNEL_COLOR]: coordinationType([255, 255, 255], z.array(z.number()).length(3).nullable()),
  [CoordinationType.SPATIAL_SEGMENTATION_FILLED]: coordinationType(true, z.boolean()),
  [CoordinationType.SPATIAL_SEGMENTATION_STROKE_WIDTH]: coordinationType(1.0, z.number()),
  [CoordinationType.SPATIAL_POINT_STROKE_WIDTH]: coordinationType(0.0, z.number()),
  [CoordinationType.SPATIAL_LOD_FACTOR]: coordinationType(1.0, z.number()),
  // null = fall back to the neuroglancer view's showAxisLines prop / NG default.
  [CoordinationType.SPATIAL_AXIS_LINES_VISIBLE]: coordinationType(null, z.boolean().nullable()),
  // Neuroglancer default annotations (data-source bounding boxes).
  [CoordinationType.SPATIAL_BOUNDS_VISIBLE]: coordinationType(null, z.boolean().nullable()),
  // Reference: https://www.awaresystems.be/imaging/tiff/tifftags/photometricinterpretation.html
  // null = use the file's projectionAnnotationSpacing option. NG valid range [0.0625, 65536].
  [CoordinationType.SPATIAL_POINT_PROJECTION_SPACING]: coordinationType(null, z.number().nullable()),
  [CoordinationType.SPATIAL_SCALE_BAR_VISIBLE]: coordinationType(true, z.boolean().nullable()),
  // Default matches Neuroglancer's own default point marker diameter
  [CoordinationType.SPATIAL_POINT_RADIUS]: coordinationType(2.5, z.number()),
  // Neuroglancer segmentation centroids (gear menu): 'show' always, 'hide' never,
  // 'auto' hides them while their on-demand meshes are shown.
  [CoordinationType.SPATIAL_CENTROIDS_VISIBLE]: coordinationType('auto', z.enum(['show', 'auto', 'hide'])),
  [CoordinationType.SPATIAL_BACKGROUND_THEME]: coordinationType('dark', z.enum(['dark', 'light']).nullable()),
  [CoordinationType.PHOTOMETRIC_INTERPRETATION]: coordinationType(null, z.enum(['BlackIsZero', 'RGB']).nullable()),
  [CoordinationType.SPATIAL_RENDERING_MODE]: coordinationType('2D', z.enum(['2D', '3D']).nullable()),
  [CoordinationType.VOLUMETRIC_RENDERING_ALGORITHM]: coordinationType('additive', z.enum(['maximumIntensityProjection', 'additive'])),
  [CoordinationType.SPATIAL_TARGET_RESOLUTION]: coordinationType(0, z.number().nullable()),
  [CoordinationType.SPATIAL_MAX_RESOLUTION]: coordinationType(null, z.number().nullable()),
  [CoordinationType.SPATIAL_SLICE_X]: coordinationType(null, z.array(z.number()).length(2).nullable()),
  [CoordinationType.SPATIAL_SLICE_Y]: coordinationType(null, z.array(z.number()).length(2).nullable()),
  [CoordinationType.SPATIAL_SLICE_Z]: coordinationType(null, z.array(z.number()).length(2).nullable()),
  [CoordinationType.SPOT_LAYER]: coordinationType(null, z.string().nullable()),
  [CoordinationType.POINT_LAYER]: coordinationType(null, z.string().nullable()),
  [CoordinationType.SPATIAL_SPOT_RADIUS]: coordinationType(25.0, z.number().nullable()),
  [CoordinationType.SPATIAL_SPOT_SHAPE]: coordinationType('circle', z.enum(['circle', 'square']).nullable()),
  [CoordinationType.SPATIAL_SPOT_FILLED]: coordinationType(true, z.boolean()),
  [CoordinationType.SPATIAL_SPOT_STROKE_WIDTH]: coordinationType(1.0, z.number()),
  [CoordinationType.SPATIAL_LAYER_COLOR]: coordinationType(null, z.array(z.number()).length(3).nullable()),
  [CoordinationType.PIXEL_HIGHLIGHT]: coordinationType(null, z.array(z.number()).length(3).nullable()),
  [CoordinationType.TOOLTIP_CROSSHAIRS_VISIBLE]: coordinationType(true, z.boolean()),
  [CoordinationType.TOOLTIP_OBS_SETS_MODE]: coordinationType('all', z.enum(['all', 'selected'])),
  [CoordinationType.LEGEND_VISIBLE]: coordinationType(true, z.boolean()),
  [CoordinationType.SPATIAL_CHANNEL_LABELS_VISIBLE]: coordinationType(true, z.boolean()),
  [CoordinationType.SPATIAL_CHANNEL_LABELS_ORIENTATION]: coordinationType('vertical', z.enum(['vertical', 'horizontal'])),
  [CoordinationType.SPATIAL_CHANNEL_LABEL_SIZE]: coordinationType(14, z.number()),
  [CoordinationType.SPATIAL_CHANNELS_SORT_ORDER]: coordinationType('original', z.enum(['original', 'alphabetical'])),
  [CoordinationType.SAMPLE_TYPE]: coordinationType('sample', z.string().nullable()),
  // TODO: remove one array level and use multi-coordination for sampleSetSelection?
  [CoordinationType.SAMPLE_FILTER]: coordinationType(null, z.array(z.string()).nullable()),
  [CoordinationType.SAMPLE_SELECTION]: coordinationType(null, z.array(z.string()).nullable()),
  [CoordinationType.SAMPLE_SET_SELECTION]: coordinationType(null, z.array(z.array(z.string())).nullable()),
  [CoordinationType.SAMPLE_SET_FILTER]: coordinationType(null, z.array(z.array(z.string())).nullable()),
  [CoordinationType.SAMPLE_SELECTION_MODE]: coordinationType(null, z.enum(['sampleSelection', 'sampleSetSelection']).nullable()),
  [CoordinationType.SAMPLE_FILTER_MODE]: coordinationType(null, z.enum(['sampleFilter', 'sampleSetFilter']).nullable()),
  [CoordinationType.SAMPLE_SET_COLOR]: coordinationType(
    null,
    z.array(z.object({
      path: obsSetPath,
      color: rgbArray,
    })).nullable(),
  ),
  [CoordinationType.SAMPLE_HIGHLIGHT]: coordinationType(null, z.string().nullable()),
  [CoordinationType.EMBEDDING_POINTS_VISIBLE]: coordinationType(true, z.boolean()),
  [CoordinationType.EMBEDDING_CONTOURS_VISIBLE]: coordinationType(false, z.boolean()),
  [CoordinationType.EMBEDDING_CONTOURS_FILLED]: coordinationType(true, z.boolean()),
  [CoordinationType.EMBEDDING_CONTOUR_PERCENTILES]: coordinationType(null, z.array(z.number()).nullable()),
  [CoordinationType.CONTOUR_COLOR_ENCODING]: coordinationType('cellSetSelection', z.enum(['cellSetSelection', 'sampleSetSelection', 'contourColor'])),
  [CoordinationType.CONTOUR_COLOR]: coordinationType(null, rgbArray.nullable()),
  [CoordinationType.HIERARCHY_LEVELS]: coordinationType(null, z.array(z.enum(['sampleSet', 'obsSet'])).nullable()),
  // For volcano plot:
  [CoordinationType.FEATURE_POINT_SIGNIFICANCE_THRESHOLD]: coordinationType(0.01, z.number().nullable()),
  [CoordinationType.FEATURE_LABEL_SIGNIFICANCE_THRESHOLD]: coordinationType(0.01, z.number().nullable()),
  [CoordinationType.FEATURE_POINT_FOLD_CHANGE_THRESHOLD]: coordinationType(1.0, z.number().nullable()),
  [CoordinationType.FEATURE_LABEL_FOLD_CHANGE_THRESHOLD]: coordinationType(5.0, z.number().nullable()),
  // Annotation frames
  [CoordinationType.ANNOTATION_STORY]: coordinationType(null, annotationStoryObj.nullable()),
  [CoordinationType.ANNOTATION_SHAPES]: coordinationType(null, annotationShapesArray.nullable()),
  [CoordinationType.ANNOTATION_FRAME_INDEX]: coordinationType(null, z.number().nullable()),
  [CoordinationType.ANNOTATION_OVERLAY_VISIBLE]: coordinationType(true, z.boolean()),
  [CoordinationType.ANNOTATION_TRANSITION_DURATION]: coordinationType(500, z.number()), // TODO: make this non-zero by default?
  [CoordinationType.ANNOTATION_SEMANTIC_ZOOM]: coordinationType(true, z.boolean()),
  [CoordinationType.ANNOTATION_EDITABLE]: coordinationType(false, z.boolean()),
};

type BaseCoordinationTypeDefs = typeof baseCoordinationTypeDefs;

/**
 * The value type of each base coordination type, derived from its schema.
 */
export type CoordinationValues = {
  [K in keyof BaseCoordinationTypeDefs]: z.output<BaseCoordinationTypeDefs[K]['schema']>;
};

/**
 * The value type of a coordination type.
 * Coordination types registered by plugins have unknown values.
 */
export type CoordinationValueOf<K extends string> = K extends keyof CoordinationValues
  ? CoordinationValues[K]
  : unknown;

/**
 * The coordination values of a view, keyed by coordination type.
 */
export type CoordinationValuesFor<P extends readonly string[]> = {
  [K in P[number]]: CoordinationValueOf<K>;
};

/**
 * The coordination setter functions of a view, named "set" + coordination type.
 */
export type CoordinationSettersFor<P extends readonly string[]> = {
  [K in P[number] as `set${Capitalize<K>}`]: (value: CoordinationValueOf<K>) => void;
};
