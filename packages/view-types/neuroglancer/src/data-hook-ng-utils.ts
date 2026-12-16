import { DataType } from '@vitessce/constants-internal';
import { cloneDeep, isEqual } from 'lodash-es';
import { useMemoCustomComparison } from '@vitessce/vit-s';
import { mergeObsSets, treeFindNodeByNamePath, treeToLeafSets, nodeToSet } from '@vitessce/sets-utils';
import { getDefaultColor } from '@vitessce/utils';
import { customIsEqualForInitialViewerState } from './use-memo-custom-equals.js';
import { NG_CAMERA_VALIDATORS } from './utils.js';
import { getPointsShader, DEFAULT_POINT_MARKER_SIZE } from './shader-utils.js';

export const DEFAULT_NG_DIMENSIONS = {
  x: [1, 'nm'],
  y: [1, 'nm'],
  z: [1, 'nm'],
};

export const UNIT_TO_NM = {
  nm: 1,
  um: 1e3,
  µm: 1e3,
  mm: 1e6,
  cm: 1e7,
  m: 1e9,
};

export const DEFAULT_NG_PROPS = {
  layout: '3d',
  position: [0, 0, 0],
  projectionOrientation: [0, 0, 0, 1],
  projectionScale: 1024,
  crossSectionScale: 1,
  dimensions: DEFAULT_NG_DIMENSIONS,
  layers: [],
};

// Border width of the centroid point markers.
export const CENTROID_POINT_STROKE_WIDTH = 0.2;

// Neuroglancer datasource protocols that can be used to read segmentation volumes
export const NG_DATA_SOURCES = ['precomputed', 'zarr'];

// NG annotation render-scale target range (render_scale_statistics.ts): [2^-4, 2^16].
const MIN_ANNOTATION_SPACING = 0.0625;
const MAX_ANNOTATION_SPACING = 65536;
const INTEGER_ANNOTATION_TYPES = ['uint8', 'int8', 'uint16', 'int16', 'uint32', 'int32'];

function countNodeObs(node) {
  if (!node) return 0;
  if (!node.children) return node.set?.length ?? 0;
  return node.children.reduce((sum, child) => sum + countNodeObs(child), 0);
}

/**
 * Count the observations in the selected obsSets, for the view subtitle.
 * Sets of one group from the loaded obsSets are categories of a single
 * column, so they are disjoint and their sizes can be summed without
 * building the (possibly millions of) member IDs. Otherwise (several groups,
 * or user-defined sets which may overlap), the union of members is counted.
 * @param obsSets The obsSets tree object (loaded sets only).
 * @param mergedObsSets The obsSets tree merged with additionalObsSets.
 * @returns null when there is no selection to count.
 */
export function countSelectedObs(obsSets: Record<string, unknown>, mergedObsSets: Record<string, unknown>, selectedNamePaths: string[][]): number | null {
  if (!mergedObsSets || !selectedNamePaths?.length) return null;
  // Drop paths whose ancestor is also selected.
  const paths = selectedNamePaths.filter(path => !selectedNamePaths.some(other => (
    other.length < path.length && other.every((part, k) => part === path[k])
  )));
  const nodes = paths.map(path => treeFindNodeByNamePath(mergedObsSets, path)).filter(Boolean);
  const groups = new Set(paths.map(path => path[0]));
  const isLoadedGroup = groups.size === 1
    && (obsSets?.tree ?? []).some(node => node.name === paths[0]?.[0]);
  if (isLoadedGroup) {
    return nodes.reduce((sum, node) => sum + countNodeObs(node), 0);
  }
  const ids = new Set();
  nodes.forEach(node => nodeToSet(node).forEach(([id]) => ids.add(id)));
  return ids.size;
}

/**
 * Get the obsSet group name -> column name mapping from the options
 * of the obsSets files (CSV: `column`, AnnData/SpatialData: `path`).
 * For a hierarchy of columns, the finest level holds the leaf sets.
 * @param obsSetsLoaders Loaders of the obsSets data type.
 */
export function getObsSetColumnsByName(obsSetsLoaders: Record<string, unknown>[]): Record<string, string> {
  const result = {};
  (obsSetsLoaders ?? []).forEach((loader) => {
    loader?.options?.obsSets?.forEach(({ name, column, path }) => {
      const columns = [].concat(column ?? path ?? []);
      const finest = columns[columns.length - 1];
      if (name && finest) {
        // e.g. 'obs/phenotype_fine' -> 'phenotype_fine'
        result[name] = String(finest).split('/').pop();
      }
    });
  });
  return result;
}

/**
 * Get one "column" per obsSet group: the enum annotation property
 * holding the group's categories. This is the analog of the raw
 * categorical codes columns used by colorIndicesFromCodes
 * (`{ path, categories }`), with the codes living in the annotation chunks.
 * A group is matched to a property by the column name in the obsSets
 * file options, then by the group name, and otherwise by the enum_labels
 * containing the most of the group's set names. An integer property
 * without enum_labels, matched by name, is assumed to hold the indices
 * of the alphabetically sorted category names.
 * @param obsSets The (merged) obsSets tree object.
 * @param neuroglancerInfo The annotation info JSON.
 * @param obsSetColumnsByName See getObsSetColumnsByName.
 * @param selectedNamePaths Only the groups of these paths get a column.
 */
export function getObsSetAnnotationColumns(
  obsSets: Record<string, unknown>, neuroglancerInfo: Record<string, unknown> | null, obsSetColumnsByName: Record<string, string>, selectedNamePaths: string[][],
): {
  path: string[]; prop: string; categories: string[];
  values: number[];
}[] {
  const selectedGroupNames = new Set((selectedNamePaths || []).map(path => path[0]));
  const enumProps = (neuroglancerInfo?.properties ?? []).filter(p => (
    Array.isArray(p.enum_labels) && Array.isArray(p.enum_values)
  ));
  return (obsSets?.tree ?? [])
    .filter(({ name }) => selectedGroupNames.has(name)).map((groupNode) => {
      const groupName = groupNode.name;
      const byName = id => enumProps.find(p => p.id === id);
      let prop = byName(obsSetColumnsByName?.[groupName]) ?? byName(groupName);
      if (!prop) {
        const leafNames = treeToLeafSets({ tree: [groupNode] })
          .map(({ path }) => String(path[path.length - 1]));
        const scores = enumProps.map(p => (
          leafNames.filter(name => p.enum_labels.map(String).includes(name)).length
        ));
        const bestScore = Math.max(0, ...scores);
        const best = enumProps.filter((p, i) => bestScore > 0 && scores[i] === bestScore);
        if (best.length > 1) {
          console.warn(`obsSet group "${groupName}" matches several annotation properties \
          (${best.map(p => p.id).join(', ')}); using "${best[0].id}". \
          Name the obsSets column after the annotation property to disambiguate.`);
        }
        [prop] = best;
      }
      if (!prop) {
      // A property without enum_labels, matched by name (e.g., `phenotype`
      // in data written before enum labels were added): assume the codes are
      // the indices of the alphabetically sorted category names.
        const intProp = (neuroglancerInfo?.properties ?? []).find(p => (
          INTEGER_ANNOTATION_TYPES.includes(p.type)
          && (p.id === obsSetColumnsByName?.[groupName] || p.id === groupName)
        ));
        if (!intProp) return null;
        const categories = treeToLeafSets({ tree: [groupNode] })
          .map(({ path }) => String(path[path.length - 1]))
          .sort();
        return {
          path: [groupName],
          prop: intProp.id,
          categories,
          values: categories.map((_, i) => i),
        };
      }
      return {
        path: [groupName],
        prop: prop.id,
        categories: prop.enum_labels.map(String),
        values: prop.enum_values,
      };
    }).filter(Boolean);
}

// Resolve one selected set path to its annotation column and enum codes.
// codes is empty when no enum annotation property contains the set's categories.
function resolveObsSetPathCodes(columns, obsSets, setNamePath) {
  const column = columns.find(({ path }) => (
    path.length <= setNamePath.length
    && path.every((part, k) => part === setNamePath[k])
  ));
  const node = obsSets ? treeFindNodeByNamePath(obsSets, setNamePath) : null;
  const leafNames = node
    ? treeToLeafSets({ tree: [node] }).map(({ path }) => String(path[path.length - 1]))
    : [String(setNamePath[setNamePath.length - 1])];
  const codes = column
    ? leafNames
      .map(name => column.categories.indexOf(name))
      .filter(i => i >= 0)
      .map(i => column.values[i])
    : [];
  return { column, codes };
}

/**
 * The centroid-shader analog of colorIndicesFromCodes: map the selected
 * set paths onto (annotation property, enum values) rules, so that the
 * shader can color points from their categorical codes.
 * Later paths take precedence, matching treeToCellColorsBySetNames.
 * Unlike colorIndicesFromCodes, a selected non-leaf node resolves to the
 * codes of all its leaf sets. Paths which do not resolve (e.g.,
 * user-defined selections from additionalObsSets) are skipped,
 * * see getUnresolvedObsSetPaths and the centroid overlay layer.
 * since there is no tree-based fallback for annotation points.
 * @param params.columns See getObsSetAnnotationColumns.
 * @param params.obsSets The (merged) obsSets tree object.
 */
export function obsSetRulesFromCodes({
  columns, obsSets, selectedNamePaths, cellSetColor, theme,
}: { columns: Record<string, unknown>[]; obsSets: Record<string, unknown>; selectedNamePaths: string[][]; cellSetColor: Record<string, unknown>[]; theme: string; }): { prop: string; codes: number[]; color: number[]; }[] {
  const rules = (selectedNamePaths || []).map((setNamePath) => {
    const { column, codes } = resolveObsSetPathCodes(columns, obsSets, setNamePath);
    if (codes.length === 0) return null;
    const color = cellSetColor?.find(d => isEqual(d.path, setNamePath))?.color
      || getDefaultColor(theme);
    return { prop: column.prop, codes, color };
  }).filter(Boolean);
  return rules;
}

/**
 * The selected set paths which obsSetRulesFromCodes cannot express as
 * enum-code rules (e.g., user-defined selections from additionalObsSets).
 * These are drawn by the centroid overlay layer instead (centroid-overlay.js).
 * @param params.columns See getObsSetAnnotationColumns.
 * @param params.obsSets The (merged) obsSets tree object.
 */
export function getUnresolvedObsSetPaths({ columns, obsSets, selectedNamePaths }: { columns: Record<string, unknown>[]; obsSets: Record<string, unknown>; selectedNamePaths: string[][]; }): string[][] {
  return (selectedNamePaths || []).filter(setNamePath => (
    resolveObsSetPathCodes(columns, obsSets, setNamePath).codes.length === 0
  ));
}

/**
 * Validate initialNgCameraState field by field. Invalid values fall back to a
 * default where one is meaningful; `position` is left out instead, so the
 * subscriber can derive it from the data bounds.
 * @param [fallbacks] Defaults for invalid fields.
 */
export function sanitizeNgCameraState(cameraState: Record<string, unknown>, fallbacks: Record<string, unknown> = {}) {
  const defaults = {
    projectionOrientation: [0, 0, 0, 1],
    projectionScale: DEFAULT_NG_PROPS.projectionScale,
    crossSectionScale: DEFAULT_NG_PROPS.crossSectionScale,
    ...fallbacks,
  };
  const result = {};
  Object.entries(cameraState ?? {}).forEach(([key, value]) => {
    const validate = NG_CAMERA_VALIDATORS[key];
    if (!validate) {
      if (value !== undefined) result[key] = value;
      return;
    }
    if (validate(value)) {
      result[key] = value;
    } else if (key in defaults) {
      console.warn(`Invalid initialNgCameraState.${key}:`, value, '— using default', defaults[key]);
      result[key] = defaults[key];
    } else {
      console.warn(`Invalid initialNgCameraState.${key}:`, value, '— ignored');
    }
  });
  return result;
}

/**
 * Validate an NG coordinate-space dimensions object:
 * { x: [scale, unit], y: [scale, unit], z: [scale, unit] }.
 */
export function isValidNgDimensions(dims) {
  return !!dims && typeof dims === 'object'
    && ['x', 'y', 'z'].every(axis => Array.isArray(dims[axis])
      && dims[axis].length === 2
      && Number.isFinite(dims[axis][0]) && dims[axis][0] > 0
      && typeof dims[axis][1] === 'string');
}

/**
 * Resolve the viewer's global `dimensions` once, independent of layer order.
 * A point layer's `transform.outputDimensions` describes that layer's own
 * output space; NG maps it into the global space per layer, so it must not
 * overwrite the viewer dimensions.
 * Precedence:
 *   1. explicit `viewerDimensions` (Neuroglancer view prop),
 *   2. the first point layer (in scope order) that declares outputDimensions,
 *   3. DEFAULT_NG_DIMENSIONS.
 * Point layers and segmentation centroid layers.
 */
export function resolveViewerDimensions(
  annotationSources: Array<{ name: string; neuroglancerOptions: Record<string, unknown>; }>, viewerDimensionsOverride: Record<string, unknown> | null = null,
) {
  if (viewerDimensionsOverride != null) {
    if (isValidNgDimensions(viewerDimensionsOverride)) return viewerDimensionsOverride;
    console.warn('Ignoring invalid viewerDimensions prop; expected { x: [scale, unit], y: [scale, unit], z: [scale, unit] }.');
  }
  const declared = (annotationSources ?? [])
    .map(({ name: scope, neuroglancerOptions }) => ({
      scope,
      dims: neuroglancerOptions?.transform?.outputDimensions,
    }))
    .filter(({ dims }) => dims);
  if (!declared.length) return DEFAULT_NG_DIMENSIONS;
  const [{ dims: viewerDims }] = declared;
  const mismatched = declared.filter(({ dims }) => !isEqual(dims, viewerDims));
  if (mismatched.length) {
    console.warn(
      `Point layers declare different outputDimensions; using those of "${declared[0].scope}" `
      + `for the viewer. Layers ${mismatched.map(({ scope }) => `"${scope}"`).join(', ')} `
      + 'keep their own outputDimensions in their source transform.',
    );
  }
  return viewerDims;
}

/**
 * Prefix a URL with a Neuroglancer datasource protocol.
 * @param {string} url The data URL.
 * @param {string} [dataSource='precomputed'] One of NG_DATA_SOURCES.
 * @returns {string} e.g. 'precomputed://https://...' or 'zarr://https://...'.
 */

export function toNgSource(url, dataSource = 'precomputed') {
  if (!url) {
    throw new Error('toNgSource: URL is required');
  }
  if (!NG_DATA_SOURCES.includes(dataSource)) {
    throw new Error(
      `toNgSource: unsupported dataSource "${dataSource}"; expected one of ${NG_DATA_SOURCES.join(', ')}`,
    );
  }
  return `${dataSource}://${url}`;
}

/**
* Build the Neuroglancer `source` of a segmentation layer.
* @param {string} url The data URL.
* @param {string} [dataSource='precomputed'] The datasource protocol
* ('zarr' for obsSegmentations.ome-zarr).
* @param {object} [ngOptions] The file definition's options
* (`subsources`, `enableDefaultSubsources`).
* @returns {string|object} A Neuroglancer layer source.
*/
export function toNgSegmentationSource(url, dataSource = 'precomputed', ngOptions = {}) {
  const { subsources, enableDefaultSubsources } = ngOptions ?? {};
  const sourceUrl = toNgSource(url, dataSource);
  const hasSubsourceOptions = subsources || enableDefaultSubsources !== undefined;
  return hasSubsourceOptions
    ? {
      url: sourceUrl,
      subsources,
      enableDefaultSubsources: enableDefaultSubsources ?? false,
    }
    : sourceUrl;
}


// Shader of one image channel: the channel's value is mapped to [0, 1] by
// the contrast window and multiplied by the channel color. This is the
// shader Neuroglancer itself uses for multi-channel images (one image layer
// per channel, additively blended).
// Neuroglancer applies the layer opacity only on the slice planes; in volume
// rendering it is ignored, so the shader applies it there (`volumeOpacity`).
export const NG_IMAGE_CHANNEL_SHADER = `#uicontrol invlerp contrast
#uicontrol vec3 color color
#uicontrol float volumeOpacity slider(min=0, max=1, default=1)
void main() {
  float contrast_value = contrast();
   #ifdef ZERO_TRANSPARENT
  if (float(toRaw(getDataValue())) == 0.0) {
    emitTransparent();
    return;
  }
  #endif
  if (VOLUME_RENDERING) {
    emitRGBA(vec4(color * contrast_value * volumeOpacity, contrast_value * volumeOpacity));
  }
  else {
    emitRGB(color * contrast_value);
  }
}
`;

// TODO: consider whether an existing rgbToHex function
// in the codebase can be reused.
function rgbToNgHex(rgb) {
  if (!Array.isArray(rgb) || rgb.length < 3) return '#ffffff';
  return `#${rgb.slice(0, 3)
    .map(v => Math.max(0, Math.min(255, Math.round(Number(v) || 0))).toString(16).padStart(2, '0'))
    .join('')}`;
}


// Layer controller's volumetric rendering algorithm -> Neuroglancer volume rendering mode.
const NG_VOLUME_RENDERING_BY_ALGORITHM = {
  maximumIntensityProjection: 'max',
  additive: 'on',
};

/**
* Neuroglancer volume rendering mode for an image layer, from the
* volumetricRenderingAlgorithm coordination value. Only in 3D rendering mode;
* otherwise the image is drawn on the slice planes only.
 * @param {string|null} spatialRenderingMode '2D' or '3D'.
 * @param {string|null} volumetricRenderingAlgorithm
 * @returns {string|undefined} 'max' or 'on', or undefined (no volume rendering).
 */
export function getNgVolumeRendering(spatialRenderingMode, volumetricRenderingAlgorithm) {
  return spatialRenderingMode === '3D'
    ? NG_VOLUME_RENDERING_BY_ALGORITHM[volumetricRenderingAlgorithm]
    : undefined;
}

// OME-NGFF versions that Neuroglancer's zarr datasource reads.
const NG_OME_NGFF_VERSIONS = ['0.4', '0.5-dev', '0.5'];

// Conversion factors from OME-NGFF axis units to nanometers.
const OME_UNIT_TO_NM = {
  angstrom: 0.1,
  nanometer: 1,
  micrometer: 1e3,
  millimeter: 1e6,
  centimeter: 1e7,
  meter: 1e9,
};

/**
   * The OME-NGFF version of the (flattened) metadata of an ImageWrapper:
   * `version` at the root (v0.5) or per multiscale (v0.4).
   * TODO: consider whether the `getOmeNgffVersion` function in
   * zarr-utils can be reused. Alternatively, consider moving
   * this logic into ImageWrapper.
   * @param {object|undefined} metadata
   * @returns {string|null}
   */
function getOmeNgffVersion(metadata) {
  if (typeof metadata?.version === 'string') return metadata.version;
  const version = metadata?.multiscales?.[0]?.version;
  return typeof version === 'string' ? version : null;
}

/**
   * Whether Neuroglancer can read the data of an ImageWrapper directly from its
   * URL (with the zarr:// datasource): an OME-Zarr image or segmentation
   * (image.ome-zarr, obsSegmentations.ome-zarr), not zipped, with an OME-NGFF
   * version that Neuroglancer supports. OME-TIFF images, SpatialData elements
   * ('0.5-dev-spatialdata') and other formats are not drawn.
   * @param {object|undefined} imageWrapper
   * @param {string|undefined} url
   * @returns {boolean}
   */
export function isNgReadableImage(imageWrapper, url) {
  if (!imageWrapper || !url || /\.zip\/?$/i.test(url)) return false;
  let type;
  try {
    type = imageWrapper.getType();
  } catch {
    return false;
  }
  if (type !== 'ome-zarr') return false;
  const version = getOmeNgffVersion(imageWrapper.vivLoader?.metadata);
  // Without a declared version, let Neuroglancer try.
  return version === null || NG_OME_NGFF_VERSIONS.includes(version);
}

/**
     * Whether the data of an ImageWrapper has a channel axis `c`, which
     * Neuroglancer exposes as the local dimension c'.
     * @param {object|undefined} imageWrapper
     * @returns {boolean}
     */
export function hasNgChannelAxis(imageWrapper) {
  // TODO: consider reusing imageWrapper.hasCStack instead
  return Boolean(imageWrapper?.vivLoader?.data?.[0]?.labels?.includes('c'));
}

/**
     * Summarize the first (highest-resolution) scale of an OME-Zarr ImageWrapper
     * in the shape of a Neuroglancer precomputed `info` (x, y, z order,
     * resolution in nm), so that it can be used like the info of a precomputed
     * source (to center the camera and set the default 2D zoom).
     * @param {object|undefined} imageWrapper
     * @returns {object|null} { scales: [{ size, resolution, voxel_offset }] } or null.
     */
export function getNgInfoFromImageWrapper(imageWrapper) {
  // TODO: consider an approach that uses an imageWrapper method,
  // making more agnostic to the particular format and metadata
  // schema, as well as making robust to more types of transformations.
  const { labels, shape } = imageWrapper?.vivLoader?.data?.[0] ?? {};
  if (!Array.isArray(labels) || !Array.isArray(shape)) return null;
  const multiscale = imageWrapper.vivLoader.metadata?.multiscales?.[0];
  const axes = (multiscale?.axes ?? []).map(ax => (typeof ax === 'string' ? { name: ax } : ax));
  const scale = multiscale?.datasets?.[0]?.coordinateTransformations
    ?.find(t => t.type === 'scale')?.scale;
  const xyz = ['x', 'y', 'z'].map((name) => {
    const i = labels.indexOf(name);
    const axisIndex = axes.findIndex(ax => ax.name === name);
    return {
      size: i >= 0 ? shape[i] : 1,
      resolution: (scale?.[axisIndex] ?? 1) * (OME_UNIT_TO_NM[axes[axisIndex]?.unit] ?? 1),
    };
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

/**
 * Build the Neuroglancer image layer of one image channel.
 * @param {object} params
 * @param {string} params.name The Neuroglancer layer name.
 * @param {string} params.url The image URL.
 * @param {string} [params.dataSource='zarr'] The datasource protocol.
 * @param {number} params.channelIndex Index along the image's channel axis.
 * @param {boolean} [params.hasChannelAxis=true] Whether the image has a
 * channel axis (exposed by Neuroglancer as the local dimension c').
 * @param {number[]} [params.color] Channel color, [r, g, b] in 0-255.
 * @param {number[]|null} [params.window] Contrast window [min, max];
 * when null, Neuroglancer computes a default range from the data.
 * @param {boolean} [params.visible=true]
 * @param {number} [params.opacity=1]
 * @param {boolean} [params.zeroTransparent=false] Draw zero-valued voxels as transparent.
 * @param {string} [params.volumeRendering] Neuroglancer volume rendering mode
 * ('on' | 'max'), see getNgVolumeRendering.
 * @returns {object} A Neuroglancer image layer.
 */
export function toNgImageChannelLayer({
  name,
  url,
  dataSource = 'zarr',
  channelIndex,
  hasChannelAxis = true,
  color,
  window,
  visible = true,
  opacity = 1.0,
  zeroTransparent = false,
  volumeRendering,
}) {
  return {
    type: 'image',
    name,
    source: toNgSource(url, dataSource),
    // Neuroglancer positions within a voxel: index i spans [i, i + 1).
    ...(hasChannelAxis ? { localPosition: [(channelIndex ?? 0) + 0.5] } : {}),
    shader: zeroTransparent
      ? `#define ZERO_TRANSPARENT\n${NG_IMAGE_CHANNEL_SHADER}`
      : NG_IMAGE_CHANNEL_SHADER,
    shaderControls: {
      color: rgbToNgHex(color),
      volumeOpacity: opacity,
      ...(Array.isArray(window) && window.length === 2
        ? { contrast: { range: [window[0], window[1]] } }
        : {}),
    },
    blend: 'additive',
    ...(volumeRendering ? { volumeRendering } : {}),
    opacity,
    visible,

  };
}

function isInNanometerRange(value, unit, minNm = 1, maxNm = 100) {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return false;

  const factor = unit && UNIT_TO_NM[unit];
  if (!factor) return false;

  const nm = n * factor;
  return nm >= minNm && nm <= maxNm;
}

/**
 * Default Neuroglancer layout for the given layers. Zarr volumes
 * (obsSegmentations.ome-zarr, image.ome-zarr) are drawn in the 2D cross-section
 * panels only (segmentations have no meshes; images have no volume rendering
 * by default), so a 3D-only layout would show nothing: use one with 2D panels.
 * @param {object[]} layers Neuroglancer layer specs.
 * @returns {string} A Neuroglancer layout name.
 */
export function getDefaultNgLayout(layers) {
  const sourceUrls = layer => [].concat(layer?.source ?? [])
    .map(s => (typeof s === 'string' ? s : s?.url))
    .filter(Boolean);
  const hasZarrVolume = (layers ?? []).some(layer => (
    (layer?.type === 'segmentation' || layer?.type === 'image')
    && sourceUrls(layer).some(url => url.startsWith('zarr://'))
  ));
  return hasZarrVolume ? '4panel' : DEFAULT_NG_PROPS.layout;
}


/**
 * Default 2D (cross-section) zoom: fit the volume's x/y extent in about
 * `panelPx` screen pixels. Neuroglancer's crossSectionScale is in viewer
 * units (nm) per screen pixel, so the default of 1 shows a single voxel
 * of a micrometer-scale volume.
 * @param {object|null} info A precomputed `info` (or the same shape derived
 * from Zarr metadata): scales[0].size and scales[0].resolution (nm), x, y, z.
 * @param {number} [panelPx=512] Approximate 2D panel size in pixels.
 * @returns {number|null}
 */
export function getDefaultCrossSectionScale(info, panelPx = 512) {
  const { size, resolution } = info?.scales?.[0] ?? {};
  if (!Array.isArray(size) || !Array.isArray(resolution)) return null;
  const extentNm = Math.max(size[0] * resolution[0], size[1] * resolution[1]);
  return Number.isFinite(extentNm) && extentNm > 0 ? extentNm / panelPx : null;
}

/**
   * Normalize dimensionX/Y/Z to nanometers.
   */
export function normalizeDimensionsToNanometers(opts: Record<string, unknown>): { x: [number, 'nm']; y: [number, 'nm']; z: [number, 'nm']; } {
  const {
    dimensionUnit,
    dimensionX,
    dimensionY,
    dimensionZ,
    ...otherOptions
  } = opts;

  if (!dimensionUnit || !dimensionX || !dimensionY || !dimensionZ) {
    console.warn('Missing dimension info');
  }
  const xNm = isInNanometerRange(dimensionX, dimensionUnit);
  const yNm = isInNanometerRange(dimensionY, dimensionUnit);
  const zNm = isInNanometerRange(dimensionZ, dimensionUnit);
  if (!xNm || !yNm || !zNm) {
    console.warn('Dimension was converted to nm units');
  }
  return {
    // The dimension-related fields are formatted differently in the fileDef.options
    // vs. what the viewerState expects.
    dimensions: {
      x: xNm ? [dimensionX, dimensionUnit] : [1, 'nm'],
      y: yNm ? [dimensionY, dimensionUnit] : [1, 'nm'],
      z: zNm ? [dimensionZ, dimensionUnit] : [1, 'nm'],
    },
    // The non-dimension-related options can be passed through without modification.
    ...otherOptions,
  };
}

export function toNgLayerName(dataType, layerScope, channelScope = null) {
  if (dataType === DataType.OBS_SEGMENTATIONS) {
    return `obsSegmentations-${layerScope}-${channelScope}`;
  }
  if (dataType === DataType.OBS_POINTS) {
    return `obsPoints-${layerScope}`;
  }
  if (dataType === DataType.OBS_LOCATIONS) {
    // Centroids of a segmentation layer/channel.
    return `obsLocations-${layerScope}-${channelScope}`;
  }
  if (dataType === DataType.IMAGE) {
    // One Neuroglancer image layer per image layer/channel.
    return `image-${layerScope}-${channelScope}`;
  }
  throw new Error(`Unsupported data type: ${dataType}`);
}

/**
 * Get the centroid annotation sources of the segmentation layers/channels.
 * A segmentation channel has centroids when an `obsLocations.ng-annotations`
 * file is defined for its obsType. The centroids are rendered implicitly,
 * using the visual properties of the segmentation layer/channel.
 * @param params.obsSegmentationsLocationsData Nested by layer and channel scope.
 */
export function getSegmentationCentroidSources({
  segmentationLayerScopes,
  segmentationChannelScopesByLayer,
  obsSegmentationsLocationsData,
}: { segmentationLayerScopes: string[]; segmentationChannelScopesByLayer: Record<string, unknown>; obsSegmentationsLocationsData: Record<string, unknown>; }): Array<{
  layerScope: string;
  channelScope: string;
  name: string;
  url: string;
  neuroglancerOptions: Record<string, unknown>;
  neuroglancerInfo: Record<string, unknown> | null;
}> {
  return (segmentationLayerScopes ?? []).flatMap(layerScope => (
    (segmentationChannelScopesByLayer?.[layerScope] ?? [])
      .map((channelScope) => {
        const locationsData = obsSegmentationsLocationsData?.[layerScope]?.[channelScope];
        // Other obsLocations file types (e.g., non-Neuroglancer) are not centroid sources.
        if (locationsData?.obsLocationsTilingType !== 'neuroglancer'
          || !locationsData.neuroglancerUrl) {
          return null;
        }
        return {
          layerScope,
          channelScope,
          name: toNgLayerName(DataType.OBS_LOCATIONS, layerScope, channelScope),
          url: locationsData.neuroglancerUrl,
          neuroglancerOptions: locationsData.neuroglancerOptions ?? {},
          neuroglancerInfo: locationsData.neuroglancerInfo ?? null,
        };
      })
      .filter(Boolean)
  ));
}

/**
 * Map segmentation layer/channel coordination values onto the parameters
 * of getPointsShader, so that centroids share the visual properties
 * of their segmentation channel.
 * @param layerCoordination Segmentation layer coordination values.
 * @param channelCoordination Segmentation channel coordination values.
 * @returns Parameters for getPointsShader
 * (excluding theme and the annotation property options).
 */
export function getCentroidShaderParams(layerCoordination: Record<string, unknown>, channelCoordination: Record<string, unknown>): Record<string, unknown> {
  const {
    spatialLayerOpacity,
  } = layerCoordination || {};
  const {
    spatialChannelOpacity,
    spatialChannelColor,
    obsColorEncoding,
    featureValueColormap,
    featureValueColormapRange,
    obsSetColor,
    obsSetSelection,
    additionalObsSets,
    spatialSegmentationStrokeWidth,
    spatialPointStrokeWidth,
    spatialPointRadius,
    spatialLayerOpacityUnselected,
  } = channelCoordination || {};
  // obsSet coloring follows the meshes: with "Hide unselected" (unselected
  // opacity 0) unselected centroids are hidden, otherwise they are drawn in
  // the default (grey) color.
  const showUnselectedObsSetCentroids = obsColorEncoding === 'cellSetSelection'
    && spatialLayerOpacityUnselected !== 0;
  return {
    spatialLayerOpacity: (spatialLayerOpacity ?? 1.0) * (spatialChannelOpacity ?? 1.0),
    // Segmentation channels use 'spatialChannelColor' for a static color,
    // whereas the points shader uses 'spatialLayerColor'.
    obsColorEncoding: obsColorEncoding === 'spatialChannelColor'
      ? 'spatialLayerColor'
      : obsColorEncoding,
    spatialLayerColor: spatialChannelColor,
    featureValueColormap,
    featureValueColormapRange,
    obsSetColor,
    obsSetSelection,
    additionalObsSets,
    // Otherwise, only show the centroids of the selected obsSets / features.
    featureFilterMode: showUnselectedObsSetCentroids ? null : 'featureSelection',
    spatialLayerOpacityUnselected: showUnselectedObsSetCentroids ? 1.0 : undefined,
    // Gear menu value (spatialPointStrokeWidth) first, as for point layers;
    // spatialSegmentationStrokeWidth is kept as a fallback for existing configs.
    pointMarkerBorderWidth: spatialPointStrokeWidth
      ?? spatialSegmentationStrokeWidth ?? CENTROID_POINT_STROKE_WIDTH,
    // spatialPointRadius is a radius (as for point layers); NG's marker size is a diameter.
    pointMarkerSize: (spatialPointRadius ?? DEFAULT_POINT_MARKER_SIZE / 2) * 2,
    // The points represent the centroids of the segmentations.
    // We pass this down to the getPointsShader, to determine whether to interpret
    // `obsColorEncoding === 'geneSelection'` as a
    // quantitative color encoding or a categorical color encoding.
    pointsAreSegmentationCentroids: true,
  };
}

function toAnnotationSource(url, ngOptions, viewerDimensions) {
  return {
    url: toNgSource(url),
    subsources: {
      default: true,
    },
    enableDefaultSubsources: false,
    ...(ngOptions?.transform?.matrix
      ? {
        transform: {
          matrix: ngOptions.transform.matrix,
          // Layer-local output space; falls back to the viewer's
          // dimensions (order-independent), never another layer's.
          outputDimensions: ngOptions.transform?.outputDimensions ?? viewerDimensions,
        },
      }
      : {}),
  };
}

function getQuantitativeColorMax(ngOptions, obsColorEncoding) {
  const quantitativeColorMax = ngOptions?.quantitativeColorMax;
  if (!quantitativeColorMax && obsColorEncoding === 'geneSelection') {
    console.warn('quantitativeColorMax not specified in options — defaulting to 1.0 (no normalization)');
  }
  return quantitativeColorMax ?? 1.0;
}

/**
 * Get the parameters for NG's viewerstate.
 * @param loaders The object mapping
 * datasets and data types to loader instances.
 * @param dataset The key for a dataset,
 * used to identify which loader to use.
 * @returns [viewerstate] where
 * viewerState is an object. ref=> (https://neuroglancer-docs.web.app/json/api/index.html#json-Layer.name).
 */
/**
 * @returns [viewerState]
 */
export function useNeuroglancerViewerState(
  theme,
  showAxisLines,
  segmentationLayerScopes,
  segmentationChannelScopesByLayer,
  segmentationLayerCoordination,
  segmentationChannelCoordination,
  obsSegmentationsUrls,
  obsSegmentationsData,
  obsSegmentationsLocationsData,
  pointLayerScopes,
  pointLayerCoordination,
  obsPointsUrls,
  obsPointsData,
  pointMultiIndicesData,
  viewerDimensionsOverride = null,
  obsSegmentationsSetsData = null,
  obsSetColumnsByName = null,
  imageLayerScopes = null,
  imageChannelScopesByLayer = null,
  imageLayerCoordination = null,
  imageChannelCoordination = null,
  imageUrls = null,
  imageData = null,
  spatialRenderingMode = null,
) {
  const viewerState = useMemoCustomComparison(() => {
    let result = cloneDeep(DEFAULT_NG_PROPS);
    const centroidSources = getSegmentationCentroidSources({
      segmentationLayerScopes,
      segmentationChannelScopesByLayer,
      obsSegmentationsLocationsData,
    });
    // Global viewer dimensions are decided once, up front
    const viewerDimensions = resolveViewerDimensions(
      [
        ...pointLayerScopes.map(layerScope => ({
          name: toNgLayerName(DataType.OBS_POINTS, layerScope),
          neuroglancerOptions: obsPointsData?.[layerScope]?.neuroglancerOptions,
        })),
        ...centroidSources,
      ],
      viewerDimensionsOverride,
    );
    result = { ...result, dimensions: viewerDimensions };

    // ======= IMAGES =======
    // One Neuroglancer image layer per image layer/channel (additively blended),
    // added first so that segmentations and points are drawn on top.
    (imageLayerScopes ?? []).forEach((layerScope) => {
      const layerData = imageData?.[layerScope];
      const layerUrl = layerData?.image?.storeUrl;
      const imageInstance = layerData?.image?.instance;
      // Only OME-Zarr images, read by Neuroglancer from their URL;
      // other image file types (e.g. image.ome-tiff) are not drawn.
      if (!isNgReadableImage(imageInstance, layerUrl)) return;
      const hasChannelAxis = hasNgChannelAxis(imageInstance);
      const {
        spatialLayerVisible = true,
        spatialLayerOpacity = 1.0,
        spatialLayerTransparentColor = null,
        volumetricRenderingAlgorithm = null,
      } = imageLayerCoordination?.[0]?.[layerScope] ?? {};
      const volumeRendering = getNgVolumeRendering(
        spatialRenderingMode, volumetricRenderingAlgorithm,
      );

      (imageChannelScopesByLayer?.[layerScope] ?? []).forEach((channelScope) => {
        const {
          spatialTargetC,
          spatialChannelVisible = true,
          spatialChannelColor,
          spatialChannelWindow,
          spatialChannelOpacity = 1.0,
        } = imageChannelCoordination?.[0]?.[layerScope]?.[channelScope] ?? {};
        const channelIndex = imageInstance.getChannelIndex(spatialTargetC ?? 0);
        if (typeof channelIndex !== 'number' || channelIndex < 0) return;
        result = {
          ...result,
          layers: [
            ...result.layers,
            toNgImageChannelLayer({
              name: toNgLayerName(DataType.IMAGE, layerScope, channelScope),
              url: layerUrl,
              channelIndex,
              hasChannelAxis,
              color: spatialChannelColor,
              window: spatialChannelWindow,
              visible: Boolean(spatialLayerVisible && spatialChannelVisible),
              opacity: spatialLayerOpacity * (spatialChannelOpacity ?? 1.0),
              zeroTransparent: Array.isArray(spatialLayerTransparentColor),
              volumeRendering,
            }),
          ],
        };
      });
    });

    // ======= SEGMENTATIONS =======

    // Iterate over segmentation layers and channels.
    segmentationLayerScopes.forEach((layerScope) => {
      const layerCoordination = segmentationLayerCoordination[0][layerScope];
      const channelScopes = segmentationChannelScopesByLayer[layerScope] || [];
      const layerData = obsSegmentationsData[layerScope];

      // A bitmask (label image) segmentation is drawn by Neuroglancer only when it
      // is an OME-Zarr (obsSegmentations.ome-zarr), read from its URL with zarr://.
      // Otherwise (obsSegmentations.ng-precomputed), the URL is a precomputed source.
      const isBitmask = layerData?.obsSegmentationsType === 'bitmask';
      const bitmaskInstance = isBitmask ? layerData.obsSegmentations?.instance : null;
      const layerUrl = isBitmask
        ? layerData.obsSegmentations?.storeUrl
        : obsSegmentationsUrls[layerScope]?.[0]?.url;
      if (layerUrl && layerData && (!isBitmask || isNgReadableImage(bitmaskInstance, layerUrl))) {
        const {
          spatialLayerVisible,
        } = layerCoordination || {};
        channelScopes.forEach((channelScope) => {
          const channelCoordination = segmentationChannelCoordination[0]
            ?.[layerScope]?.[channelScope];
          const {
            spatialChannelVisible,
            spatialTargetC,
          } = channelCoordination || {};
          const { source: ngSource, ...otherNgOptions } = layerData.neuroglancerOptions ?? {};
          const source = toNgSegmentationSource(
            layerUrl,
            isBitmask ? 'zarr' : 'precomputed',
            layerData.neuroglancerOptions,
          );
          // A bitmask with a channel axis (one channel per segmentation, e.g.
          // per obsType): one Neuroglancer layer per channel, positioned along c'.
          const channelIndex = isBitmask && hasNgChannelAxis(bitmaskInstance)
            ? bitmaskInstance.getChannelIndex(spatialTargetC ?? 0)
            : null;
          if (typeof channelIndex === 'number' && channelIndex < 0) return;
          result = {
            ...result,
            showAxisLines,
            layers: [
              ...result.layers,
              {
                type: 'segmentation',
                source,
                segments: [],
                name: toNgLayerName(DataType.OBS_SEGMENTATIONS, layerScope, channelScope),
                // Neuroglancer positions within a voxel: index i spans [i, i + 1).
                ...(typeof channelIndex === 'number' ? { localPosition: [channelIndex + 0.5] } : {}),
                visible: spatialLayerVisible && spatialChannelVisible, // Both layer and channel
                // visibility must be true for the layer to be visible.
                // TODO: update this to extract specific properties from
                // neuroglancerOptions as needed.
                ...otherNgOptions,
              },
            ],
          };
        });
      }
    });

    // ======= SEGMENTATION CENTROIDS =======

    // Centroids are implicit: one annotation layer per segmentation channel
    // that has an obsLocations.ng-annotations file for its obsType.
    centroidSources.forEach(({
      layerScope, channelScope, name, url, neuroglancerOptions: ngOptions, neuroglancerInfo,
    }) => {
      const layerCoordination = segmentationLayerCoordination[0][layerScope];
      const channelCoordination = segmentationChannelCoordination[0]
        ?.[layerScope]?.[channelScope];
      const centroidShaderParams = getCentroidShaderParams(
        layerCoordination, channelCoordination,
      );
      let obsSetRules = null;
      if (centroidShaderParams.obsColorEncoding === 'cellSetSelection'
        && neuroglancerInfo && centroidShaderParams.obsSetSelection) {
        const mergedObsSets = mergeObsSets(
          obsSegmentationsSetsData?.[layerScope]?.[channelScope]?.obsSets,
          channelCoordination?.additionalObsSets,
        );
        obsSetRules = obsSetRulesFromCodes({
          columns: getObsSetAnnotationColumns(
            mergedObsSets, neuroglancerInfo, obsSetColumnsByName,
            centroidShaderParams.obsSetSelection,
          ),
          obsSets: mergedObsSets,
          selectedNamePaths: centroidShaderParams.obsSetSelection,
          cellSetColor: centroidShaderParams.obsSetColor,
          theme,
        });
      }
      const shader = getPointsShader({
        theme,
        ...centroidShaderParams,
        obsSetRules,
        quantitativeColorProp: ngOptions.quantitativeColorProp,
        quantitativeColorMax: getQuantitativeColorMax(
          ngOptions, centroidShaderParams.obsColorEncoding,
        ),
      });
      result = {
        ...result,
        layers: [
          ...result.layers,
          {
            type: 'annotation',
            source: toAnnotationSource(url, ngOptions, viewerDimensions),
            tab: 'annotations',
            shader,
            name,
            // Both layer and channel visibility must be true, as for the segmentation layer.
            // A hide centroid checkbox (gear menu) hides only the centroids:
            // the layer is made invisible, so NG also stops loading its chunks. 'auto' is
            // applied in NeuroglancerSubscriber (hidden while meshes are shown).
            visible: Boolean(layerCoordination?.spatialLayerVisible
              && channelCoordination?.spatialChannelVisible
              && (channelCoordination?.spatialCentroidsVisible !== 'hide')),
            // Coordination value (gear menu) > file option > 1.0, as for point layers.
            projectionAnnotationSpacing: Math.min(MAX_ANNOTATION_SPACING, Math.max(
              MIN_ANNOTATION_SPACING,
              channelCoordination?.spatialPointProjectionSpacing
                ?? ngOptions.projectionAnnotationSpacing ?? 1.0,
            )),
          },
        ],
        selectedLayer: {
          layer: name,
        },
      };
    });

    // ======= POINTS =======

    // Iterate over point layers.
    pointLayerScopes.forEach((layerScope) => {
      const layerCoordination = pointLayerCoordination[0][layerScope];
      const layerData = obsPointsData[layerScope];
      const layerUrl = obsPointsUrls[layerScope]?.[0]?.url;
      const ngOptions = layerData?.neuroglancerOptions;

      const featureIndex = pointMultiIndicesData[layerScope]?.featureIndex;

      if (layerUrl && layerData) {
        const {
          spatialLayerVisible,
          spatialLayerOpacity,
          spatialLayerOpacityUnselected,
          obsColorEncoding,
          spatialLayerColor,
          featureSelection,
          featureFilterMode,
          featureColor,
          spatialPointStrokeWidth,
          spatialPointProjectionSpacing,
          featureValueColormap,
          featureValueColormapRange,
          spatialPointRadius,
        } = layerCoordination || {};
        const quantitativeColorMaxSelected = getQuantitativeColorMax(ngOptions, obsColorEncoding);
        // Dynamically construct the shader based on the color encoding
        // and other coordination values.
        const shader = getPointsShader({
          theme,
          featureIndex,
          spatialLayerOpacity,
          spatialLayerOpacityUnselected,
          obsColorEncoding,
          spatialLayerColor,
          featureSelection,
          featureFilterMode,
          featureColor,
          featureValueColormap,
          featureValueColormapRange,
          featureIndexProp: layerData.neuroglancerOptions?.featureIndexProp,
          pointIndexProp: layerData.neuroglancerOptions?.pointIndexProp,
          quantitativeColorProp: layerData.neuroglancerOptions?.quantitativeColorProp,
          pointMarkerBorderWidth: spatialPointStrokeWidth ?? 0.0,
          obsSets: layerCoordination.obsSets,
          obsSetColor: layerCoordination.obsSetColor,
          obsSetSelection: layerCoordination.obsSetSelection,
          additionalObsSets: layerCoordination.additionalObsSets,
          quantitativeColorMax: quantitativeColorMaxSelected,
          // spatialPointRadius is a radius (consistent with spatialSpotRadius), but NG's
          // own setPointMarkerSize expects a diameter, so double it here.
          pointMarkerSize: (spatialPointRadius ?? DEFAULT_POINT_MARKER_SIZE / 2) * 2,
        });
        result = {
          ...result,
          layers: [
            ...result.layers,
            {
              type: 'annotation',
              source: toAnnotationSource(layerUrl, ngOptions, viewerDimensions),
              tab: 'annotations',
              shader,
              name: toNgLayerName(DataType.OBS_POINTS, layerScope),
              visible: spatialLayerVisible,
              // Options from layerData.neuroglancerOptions
              // like projectionAnnotationSpacing:
              // Coordination value (LC) > file option > 1.0; clamped to NG's valid range.
              projectionAnnotationSpacing: Math.min(MAX_ANNOTATION_SPACING, Math.max(
                MIN_ANNOTATION_SPACING,
                spatialPointProjectionSpacing ?? ngOptions?.projectionAnnotationSpacing ?? 1.0,
              )),
            },
          ],

          // TODO: is this needed?
          // The selected layer here will overwrite anything
          // that was previously specified.
          selectedLayer: {
            // size: ? // TODO:  is this needed?
            layer: toNgLayerName(DataType.OBS_POINTS, layerScope),
          },
        };
      }
    });
    return { ...result, layout: getDefaultNgLayout(result.layers) };
  }, {
    theme,
    showAxisLines,
    segmentationLayerScopes,
    segmentationChannelScopesByLayer,
    segmentationLayerCoordination,
    segmentationChannelCoordination,
    obsSegmentationsUrls,
    obsSegmentationsData,
    obsSegmentationsLocationsData,
    pointLayerScopes,
    pointLayerCoordination,
    obsPointsUrls,
    obsPointsData,
    pointMultiIndicesData,
    viewerDimensionsOverride,
    obsSegmentationsSetsData,
    obsSetColumnsByName,
    imageLayerScopes,
    imageChannelScopesByLayer,
    imageLayerCoordination,
    imageChannelCoordination,
    imageUrls,
    imageData,
    spatialRenderingMode,
  }, customIsEqualForInitialViewerState);

  return viewerState;
}
