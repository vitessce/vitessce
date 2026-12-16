/* *****
  This react wrapper is originally developed by janelia-flyem group now called neuroglancerHub
  code source: https://github.com/neuroglancerhub/react-neuroglancer/blob/master/src/index.jsx

  The following  modifications were added  for Vitessce integration and
  are  marked with a comment referring to Vitessce
  1. applyColorsAndVisibility() adds the cellColorMapping (prop) from the cell-set selection
  2. componentDidMount() and componentDidUpdate() renders and updates the viewerState using
  the restoreState() for updating the camera setting and segments.
  3. A set of functions to avoid frequent state updates and provide smoother animations
  within the rendering cycling using requestAnimationFrame()
*/

/* eslint-disable import/no-unresolved */
/* eslint-disable max-len, consistent-return, react/destructuring-assignment,  class-methods-use-this, no-restricted-syntax, no-continue, no-unused-vars, react/forbid-prop-types, no-dupe-keys, react-refresh/only-export-components */
import React from 'react';
// eslint-plugin-import's node resolver does not support package.json "exports",
// which mainline neuroglancer uses for its `neuroglancer/unstable/*` subpaths.
// MUST be the first neuroglancer import: installs Symbol.dispose/asyncDispose
// (core-js) before any neuroglancer class with a [Symbol.dispose]() method is
// defined. Safari lacks native Symbol.dispose; without this, those methods get
// keyed as "undefined" and calls throw "n[Symbol.dispose] is not a function".
// eslint-disable-next-line import/no-unresolved
import 'neuroglancer/unstable/util/polyfills.js';

import { AnnotationUserLayer } from 'neuroglancer/unstable/layer/annotation/index.js';
import { getObjectColor } from 'neuroglancer/unstable/segmentation_display_state/frontend.js';
import { SegmentationUserLayer } from 'neuroglancer/unstable/layer/segmentation/index.js';
import { serializeColor } from 'neuroglancer/unstable/util/color.js';
import { urlSafeParse } from 'neuroglancer/unstable/util/json.js';
import { setupViewer } from './setup-viewer.js';

import { diffCameraState, applyQuat, GREY_HEX } from './utils.js';

const viewersKeyed = {};
let viewerNoKey;
const MIN_PROJECTION_SCALE_M = 1e-9;

const FOV_F = 1 / Math.tan(Math.PI / 8); // NG perspective fovy = 45°
const MIN_RELATIVE_DEPTH = 50; // NG default projectionDepth (-50)

type NgProps = Record<string, unknown>;
/**
 * @property perspectiveZoom
 * @property viewerState
 * @property createChunkWorker Factory from @vitessce/neuroglancer-workers.
 * The viewer terminates the worker when it is disposed.
 * @property key
 * @property cellColorMapping
 *
 * @property eventBindingsToUpdate
 * An array of event bindings to change in Neuroglancer.  The array format is as follows:
 * [[old-event1, new-event1], [old-event2], old-event3]
 * Here, `old-event1`'s will be unbound and its action will be re-bound to `new-event1`.
 * The bindings for `old-event2` and `old-event3` will be removed.
 * Neuroglancer has its own syntax for event descriptors, and here are some examples:
 * 'keya', 'shift+keyb' 'control+keyc', 'digit4', 'space', 'arrowleft', 'comma', 'period',
 * 'minus', 'equal', 'bracketleft'.
 *
 * @property onSelectedChanged
 * A function of the form `(segment, layer) => {}`, called each time there is a change to
 * the segment the user has 'selected' (i.e., hovered over) in Neuroglancer.
 * The `segment` argument will be a `bigint` with the ID of the now-selected
 * segment, or `null` if no segment is now selected.
 * The `layer` argument will be a Neuroglaner `ManagedUserLayer`, whose `layer` property
 * will be a Neuroglancer `SegmentationUserLayer`.
 *
 * @property onVisibleChanged
 * A function of the form `(segments, layer) => {}`, called each time there is a change to
 * the segments the user has designated as 'visible' (i.e., double-clicked on) in Neuroglancer.
 * The `segments` argument will be a Neuroglancer `Uint64Set` whose elements are `bigint`
 * instances for the IDs of the now-visible segments.
 * The `layer` argument will be a Neuroglaner `ManagedUserLayer`, whose `layer` property
 * will be a Neuroglancer `SegmentationUserLayer`.
 *
 * @property onSelectionDetailsStateChanged
 * A function of the form `() => {}` to respond to selection changes in the viewer.
 * @property onViewerStateChanged
 * @property onLayerLoadingChange
 * A function of the form `(isLoaded) => {}`, called when layer loading state changes.
 * The `isLoaded` argument will be `true` when all segmentation layers have finished loading
 * their data sources, or `false` when layers are still loading.
 * @property onMeshLoadingChange
 * Called when segmentation layers start (`true`) or finish (`false`) loading the
 * mesh chunks needed for the current view, from NG's own chunk statistics.
 * @property onMeshesLoadedChange
 * Called with `true` once the mesh chunks needed for the current view have
 * arrived (at least one needed), and `false` otherwise.
 * @property callbacks
 * // ngServer: string,
 */

// Adopted from neuroglancer/ui/url_hash_binding.ts
export function parseUrlHash(url) {
  let state = null;

  let s = url.replace(/^[^#]+/, '');
  if (s === '' || s === '#' || s === '#!') {
    s = '#!{}';
  }

  if (s.startsWith('#!+')) {
    s = s.slice(3);
    // Firefox always %-encodes the URL even if it is not typed that way.
    s = decodeURIComponent(s);
    state = urlSafeParse(s);
  } else if (s.startsWith('#!')) {
    s = s.slice(2);
    s = decodeURIComponent(s);
    state = urlSafeParse(s);
  } else {
    throw new Error('URL hash is expected to be of the form \'#!{...}\' or \'#!+{...}\'.');
  }

  return state;
}

export function getNeuroglancerViewerState(key) {
  const v = key ? viewersKeyed[key] : viewerNoKey;
  return v ? v.state.toJSON() : {};
}

export function getNeuroglancerColor(idStr, key) {
  try {
    const id = BigInt(idStr);
    const v = key ? viewersKeyed[key] : viewerNoKey;
    if (v) {
      // eslint-disable-next-line no-restricted-syntax
      for (const layer of v.layerManager.managedLayers) {
        if (layer.layer instanceof SegmentationUserLayer) {
          const { displayState } = layer.layer;
          const colorVec = getObjectColor(displayState, id);

          // To get the true color, undo how getObjectColor() indicates hovering.
          if (displayState.segmentSelectionState.isSelected(id)) {
            for (let i = 0; i < 3; i += 1) {
              colorVec[i] = (colorVec[i] - 0.5) / 0.5;
            }
          }

          const colorStr = serializeColor(colorVec);
          return colorStr;
        }
      }
    }
  } catch {
    // suppress eslint no-empty
  }
  return '';
}

export function closeSelectionTab(key) {
  const v = key ? viewersKeyed[key] : viewerNoKey;
  if (v && v.closeSelectionTab) {
    v.closeSelectionTab();
  }
}

export function getLayerManager(key) {
  const v = key ? viewersKeyed[key] : viewerNoKey;
  if (v) {
    return v.layerManager;
  }
  return undefined;
}

export function getManagedLayer(key, name) {
  const layerManager = getLayerManager(key);
  if (layerManager) {
    return layerManager.managedLayers.filter(layer => layer.name === name)[0];
  }
  return undefined;
}

export function getAnnotationLayer(key, name) {
  const layer = getManagedLayer(key, name);
  if (layer && layer.layer instanceof AnnotationUserLayer) {
    return layer.layer;
  }
  return undefined;
}

export function getAnnotationSource(key, name) {
  const layer = getAnnotationLayer(key, name);
  /* eslint-disable-next-line no-underscore-dangle */
  if (layer && layer.dataSources && layer.dataSources[0].loadState_) {
    /* eslint-disable-next-line no-underscore-dangle */
    const { dataSource } = layer.dataSources[0].loadState_;
    if (dataSource) {
      return dataSource.subsources[0].subsource.annotation;
    }
  }
  return undefined;
}

export function addLayerSignalRemover(key, name, remover) {
  const layerManager = getLayerManager(key);
  if (layerManager && name && remover) {
    if (!layerManager.customSignalHandlerRemovers) {
      layerManager.customSignalHandlerRemovers = {};
    }
    if (!layerManager.customSignalHandlerRemovers[name]) {
      layerManager.customSignalHandlerRemovers[name] = [];
    }

    layerManager.customSignalHandlerRemovers[name].push(remover);
  }
}

export function unsubscribeLayersChangedSignals(layerManager, signalKey) {
  if (layerManager) {
    if (layerManager.customSignalHandlerRemovers) {
      if (layerManager.customSignalHandlerRemovers[signalKey]) {
        layerManager.customSignalHandlerRemovers[signalKey].forEach(
          (remover) => {
            remover();
          },
        );
        // eslint-disable-next-line no-param-reassign
        delete layerManager.customSignalHandlerRemovers[signalKey];
      }
    }
  }
}

export function configureLayersChangedSignals(key, layerConfig) {
  const layerManager = getLayerManager(key);
  if (layerManager) {
    const { layerName } = layerConfig;
    unsubscribeLayersChangedSignals(layerManager, layerName);
    if (layerConfig.process) {
      const recordRemover = remover => addLayerSignalRemover(undefined, layerName, remover);
      recordRemover(
        layerManager.layersChanged.add(() => {
          const layer = getManagedLayer(undefined, layerName);
          if (layer) {
            layerConfig.process(layer);
          }
        }),
      );
      const layer = getManagedLayer(undefined, layerName);
      if (layer) {
        layerConfig.process(layer);
      }

      return () => {
        if (layerConfig.cancel) {
          layerConfig.cancel();
        }
        unsubscribeLayersChangedSignals(layerManager, layerName);
      };
    }
  }
  return layerConfig.cancel;
}

function configureAnnotationSource(source, props, recordRemover) {
  if (source && !source.signalReady) {
    if (props.onAnnotationAdded) {
      recordRemover(
        source.childAdded.add((annotation) => {
          props.onAnnotationAdded(annotation);
        }),
      );
    }
    if (props.onAnnotationDeleted) {
      recordRemover(
        source.childDeleted.add((id) => {
          props.onAnnotationDeleted(id);
        }),
      );
    }
    if (props.onAnnotationUpdated) {
      recordRemover(
        source.childUpdated.add((annotation) => {
          props.onAnnotationUpdated(annotation);
        }),
      );
    }
    if (props.onAnnotationChanged && source.referencesChanged) {
      recordRemover(source.referencesChanged.add(props.onAnnotationChanged));
    }
    // eslint-disable-next-line no-param-reassign
    source.signalReady = true;
    recordRemover(() => {
      // eslint-disable-next-line no-param-reassign
      source.signalReady = false;
    });
  }
}

function getLoadedDataSource(layer) {
  /* eslint-disable-next-line no-underscore-dangle */
  if (
    layer.dataSources
    && layer.dataSources.length > 0
    /* eslint-disable-next-line no-underscore-dangle */
    && layer.dataSources[0].loadState_
    /* eslint-disable-next-line no-underscore-dangle */
    && layer.dataSources[0].loadState_.dataSource
  ) {
    /* eslint-disable-next-line no-underscore-dangle */
    return layer.dataSources[0].loadState_.dataSource;
  }
  /* eslint-disable-consistent-return */
}

function getAnnotationSourceFromLayer(layer) {
  const dataSource = getLoadedDataSource(layer);
  if (dataSource) {
    return dataSource.subsources[0].subsource.annotation;
  }
}

function configureAnnotationSourceChange(
  annotationLayer,
  props,
  recordRemover,
) {
  const configure = () => {
    const source = getAnnotationSourceFromLayer(annotationLayer);
    if (source) {
      configureAnnotationSource(source, props, recordRemover);
    }
  };

  const sourceChanged = annotationLayer.dataSourcesChanged;
  if (sourceChanged && !sourceChanged.signalReady) {
    recordRemover(sourceChanged.add(configure));
    sourceChanged.signalReady = true;
    recordRemover(() => {
      sourceChanged.signalReady = false;
    });
    configure();
  }
}

export function configureAnnotationLayer(layer, props, recordRemover) {
  if (layer) {
    // eslint-disable-next-line no-param-reassign
    layer.expectingExternalTable = true;
    if (
      layer.selectedAnnotation
      && !layer.selectedAnnotation.changed.signalReady
    ) {
      if (props.onAnnotationSelectionChanged) {
        recordRemover(
          layer.selectedAnnotation.changed.add(() => {
            props.onAnnotationSelectionChanged(layer.selectedAnnotation.value);
          }),
        );
        recordRemover(() => {
          // eslint-disable-next-line no-param-reassign
          layer.selectedAnnotation.changed.signalReady = false;
        });
        // eslint-disable-next-line no-param-reassign
        layer.selectedAnnotation.changed.signalReady = true;
      }
    }
    configureAnnotationSourceChange(layer, props, recordRemover);
  }
}

export function configureAnnotationLayerChanged(layer, props, recordRemover) {
  if (!layer.layerChanged.signalReady) {
    const remover = layer.layerChanged.add(() => {
      configureAnnotationLayer(layer.layer, props, recordRemover);
    });
    // eslint-disable-next-line no-param-reassign
    layer.layerChanged.signalReady = true;
    recordRemover(remover);
    recordRemover(() => {
      // eslint-disable-next-line no-param-reassign
      layer.layerChanged.signalReady = false;
    });

    configureAnnotationLayer(layer.layer, props, recordRemover);
  }
}

export function getAnnotationSelectionHost(key) {
  const viewer = key ? viewersKeyed[key] : viewerNoKey;
  if (viewer) {
    if (viewer.selectionDetailsState) {
      return 'viewer';
    }
    return 'layer';
  }

  return null;
}

export function getSelectedAnnotationId(key, layerName) {
  const viewer = key ? viewersKeyed[key] : viewerNoKey;
  if (viewer) {
    if (viewer.selectionDetailsState) {
      // New neurolgancer version
      // v.selectionDetailsState.value.layers[0].layer.managedLayer.name
      if (viewer.selectionDetailsState.value) {
        const { layers } = viewer.selectionDetailsState.value;
        if (layers) {
          const layer = layers.find(
            _layer => _layer.layer.managedLayer.name === layerName,
          );
          if (layer && layer.state) {
            return layer.state.annotationId;
          }
        }
      }
    } else {
      const layer = getAnnotationLayer(undefined, layerName);
      if (layer && layer.selectedAnnotation && layer.selectedAnnotation.value) {
        return layer.selectedAnnotation.value.id;
      }
    }
  }

  return null;
}

/** @extends {React.Component<NgProps>} */
export default class Neuroglancer extends React.Component<NgProps> {
  static defaultProps = {
    perspectiveZoom: 20,
    eventBindingsToUpdate: null,
    viewerState: null,
    onSelectedChanged: null,
    onVisibleChanged: null,
    onSelectionDetailsStateChanged: null,
    onViewerStateChanged: null,
    onLayerLoadingChange: null,
    onMeshLoadingChange: null,
    key: null,
    callbacks: [],
    ngServer: 'https://neuroglancer-demo.appspot.com/',
    onMeshesLoadedChange: null,
  };

  handlerRemovers: any;

  homeCamera: { position: any; projectionScale: any; projectionOrientation: any; };

  lastAppliedCameraState: null;

  allKnownIdsByLayer: {};

  overrideColorsById: any;

  prevColorOverrides: Set<unknown>;

  disposers: never[];

  prevColorMap: null;

  prevVisibleIds: Set<unknown>;

  muteViewerChanged: boolean;

  viewer: null;

  ngContainer: React.RefObject<unknown>;

  constructor(props) {
    super(props);
    this.ngContainer = React.createRef();
    this.viewer = null;
    /* ** Vitessce Integration update start ** */
    this.muteViewerChanged = false;
    this.prevVisibleIds = new Set();
    this.prevColorMap = null;
    this.disposers = [];
    this.prevColorOverrides = new Set();
    this.overrideColorsById = Object.create(null);
    this.allKnownIdsByLayer = {};
    // Tracks the camera state NG actually received via restoreState, kept separate from prevProps.viewerState;
    // NG only updates state when the changes passes the epsilon value. when these changes are small
    // to pass the epsilon threshold (e.g. 4.7 < 5), after a few such updates, NG seems drifted from spatialBeta view.
    this.lastAppliedCameraState = null;
  }

  minimalPoseSnapshot = () => {
    const v = this.viewer;
    const projScale = v.projectionScale?.value;
    const projQuat = v.projectionOrientation?.orientation;
    return {
      position: Array.from(v.position.value || []),
      projectionScale: projScale,
      projectionOrientation: Array.from(projQuat || []),
    };
  };

  // Coalesce many NG changes → one upstream update per frame.
  scheduleEmit = () => {
    let raf = null;
    return () => {
      if (this.muteViewerChanged) return; // muted when we push changes
      if (raf !== null) return;
      raf = requestAnimationFrame(() => {
        raf = null;
        // console.log('Minimal', this.minimalPoseSnapshot())
        this.props.onViewerStateChanged?.(this.minimalPoseSnapshot());
      });
    };
  };

  // Guard to mute outgoing emits we are programmatically making changes
  withoutEmitting = (fn) => {
    this.muteViewerChanged = true;
    try { fn(); } finally {
      requestAnimationFrame(() => { this.muteViewerChanged = false; });
    }
  };

  // TODO: we would need the following method if we ever update visibleSegments
  // on the existing layer instead of calling restoreState - as restorestate  disposes every existing layer
  // syncVisibleSegments = (layers) => {
  //   if (!this.viewer) return;
  //   for (const managedLayer of this.viewer.layerManager.managedLayers) {
  //     if (!(managedLayer.layer instanceof SegmentationUserLayer)) continue;
  //     const spec = (layers || []).find(l => l.name === managedLayer.name);
  //     if (!spec || !Array.isArray(spec.segments)) continue;
  //     const visibleSegments = managedLayer.layer.displayState
  //       .segmentationGroupState?.value?.visibleSegments;
  //     if (!visibleSegments) continue;
  //     const nextIds = new Set(spec.segments.map(String));
  //     visibleSegments.toJSON()
  //       .filter(id => !nextIds.has(String(id)))
  //       .forEach(id => visibleSegments.delete(BigInt(id)));
  //   }
  // };

  // Viewer-level toggles. Applied directly (not via restoreState) because updates
  // after mount only re-apply camera and layers.
  applyViewerToggles = () => {
    const { viewer } = this;
    if (!viewer) return;
    const {
      axisLinesVisible, boundsVisible, orthographic, scaleBarVisible,
    } = this.props;
    this.withoutEmitting(() => {
      if (typeof axisLinesVisible === 'boolean' && viewer.showAxisLines.value !== axisLinesVisible) {
        viewer.showAxisLines.value = axisLinesVisible;
      }
      if (typeof boundsVisible === 'boolean' && viewer.showDefaultAnnotations.value !== boundsVisible) {
        viewer.showDefaultAnnotations.value = boundsVisible;
      }
      // Orthographic lives on the layout spec, not the viewer:
      // SingletonLayerGroupViewer -> LayerGroupViewer.layout (DataPanelLayoutContainer) -> specification.
      const layoutSpec = viewer.layout?.container?.component?.layerGroupViewer?.layout?.specification;
      if (typeof orthographic === 'boolean' && layoutSpec?.orthographicProjection
        && layoutSpec.orthographicProjection.value !== orthographic) {
        layoutSpec.orthographicProjection.value = orthographic;
      }
      if (typeof scaleBarVisible === 'boolean' && viewer.showScaleBar.value !== scaleBarVisible) {
        viewer.showScaleBar.value = scaleBarVisible;
      }
    });
  };

  // Only consider actual changes in camera settings, i.e., position/rotation/zoom
  didLayersChange = (prevVS, nextVS) => {
    const stripColors = layers => (layers || []).map((l) => {
      if (!l) return l;
      const { segmentColors, visible, shader, objectAlpha, segments, ...rest } = l;
      if (l.type === 'image') {
        // Image channel colors/contrast and opacity are applied in place
        // (applyImageLayerControls), without re-creating the layers.
        const { shaderControls, opacity, ...imageRest } = rest;
        return imageRest;
      }
      return rest;
    });
    const prevLayers = stripColors(prevVS?.layers);
    const nextLayers = stripColors(nextVS?.layers);
    return JSON.stringify(prevLayers) !== JSON.stringify(nextLayers);
  };

  // Apply image layer shader controls (channel color, contrast window) and opacity
  // directly on the existing layers: restoreState({ layers }) would dispose and
  // re-create every layer (including meshes) on each slider change.
  applyImageLayerControls = (prevLayers, nextLayers) => {
    if (!this.viewer) return;
    (nextLayers || []).filter(l => l?.type === 'image').forEach((spec) => {
      const prevSpec = (prevLayers || []).find(l => l?.name === spec.name);
      const controlsChanged = JSON.stringify(prevSpec?.shaderControls)
        !== JSON.stringify(spec.shaderControls);
      const opacityChanged = prevSpec?.opacity !== spec.opacity;
      if (!controlsChanged && !opacityChanged) return;
      const managedLayer = this.viewer.layerManager.managedLayers
        .find(l => l.name === spec.name);
      const userLayer = managedLayer?.layer;
      if (!userLayer) return;
      // Mute only when something is applied: withoutEmitting stays on until the
      // next frame and would also swallow camera changes (e.g. recenter) emitted
      // later in the same update.
      this.withoutEmitting(() => {
        if (controlsChanged && spec.shaderControls && userLayer.shaderControlState) {
          userLayer.shaderControlState.restoreState(spec.shaderControls);
        }
        if (opacityChanged && typeof spec.opacity === 'number' && userLayer.opacity) {
          userLayer.opacity.value = spec.opacity;
        }
      });
    });
  };

  // Helper to preserve dimensions across restoreState calls to prevent
  // NG from permanently switching to the data source's native coordinate space.
  preserveDimensions = (restoreFn) => {
    const currentDimensions = this.viewer.state.toJSON().dimensions;
    restoreFn();
    if (currentDimensions) {
      this.viewer.state.restoreState({ dimensions: currentDimensions });
    }
  };

  // Convert hex color string to NG's BGR integer format
  hexToNgColor = (hex) => {
    if (!hex || hex.length < 7) return 0;
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    return b * 65536 + g * 256 + r; // BGR format
  };

  // Neuroglancer paints its own 3D canvas; match it to the view's background.
  applyBackgroundTheme = () => {
    if (!this.viewer) return;
    const hex = this.props.backgroundTheme === 'light' ? '#ffffff' : '#000000';
    this.viewer.perspectiveViewBackgroundColor.restoreState(hex);
  };

  /* To add colors to the segments, turning unselected to grey  */
  applyColorsAndVisibility = (cellColorMappingByLayer) => {
    if (!this.viewer) return;
    // Build full color table per layer
    const baseLayers = (this.props.viewerState?.layers)
      ?? (this.viewer.state.toJSON().layers || []);
    let defaultColor;
    const newLayers = baseLayers.map((layer) => {
      // Match layerScope by checking if the NG layer name contains the scope key.
      // NG layer names are of the form:
      // "obsSegmentations-init_A_obsSegmentations_0-init_A_obsSegmentations_0"
      const layerScope = Object.keys(cellColorMappingByLayer).find(scope => layer.name?.includes(scope));
      const selected = { ...(cellColorMappingByLayer[layerScope]?.colors || {}) };
      defaultColor = cellColorMappingByLayer[layerScope]?.defaultColor ?? GREY_HEX;
      // Only color segments that are currently in viewerState.segments
      const currentSegments = layer.segments ?? [];
      if (currentSegments.length > 0) {
        // Culling active — only color visible segments
        const segmentSet = new Set(currentSegments.map(String));
        const fullSegmentColors = {};
        for (const id of segmentSet) {
          fullSegmentColors[id] = selected[id] || defaultColor;
        }
        return { ...layer, segmentColors: fullSegmentColors };
      }
      // No culling — color all known segments
      if (!this.allKnownIdsByLayer) this.allKnownIdsByLayer = {};
      if (!this.allKnownIdsByLayer[layerScope]) {
        this.allKnownIdsByLayer[layerScope] = new Set();
      }
      for (const id of Object.keys(selected)) {
        this.allKnownIdsByLayer[layerScope].add(id);
      }
      const fullSegmentColors = {};
      for (const id of this.allKnownIdsByLayer[layerScope]) {
        fullSegmentColors[id] = selected[id] || defaultColor;
      }
      return { ...layer, segmentColors: fullSegmentColors };
    });

    /** Directly update segmentStatedColors instead of calling restoreState({ layers }).
   * This prevents:
   * 1. Mesh disappearance — restoreState clears GPU mesh cache
   * 2. Random color flash — restoreState resets segmentStatedColors,
   *    causing NG to assign random colors until next applyColorsAndVisibility call
   */
    let usedDirectUpdate = false;
    for (const managedLayer of this.viewer.layerManager.managedLayers) {
      if (!(managedLayer.layer instanceof SegmentationUserLayer)) continue;
      const matchingNewLayer = newLayers.find(l => l.name === managedLayer.name);
      if (!matchingNewLayer?.segmentColors) continue;
      const segGroupState = managedLayer.layer.displayState
        .segmentationColorGroupState?.value;
      const statedColors = segGroupState?.segmentStatedColors;
      if (!statedColors) continue;

      // Clear and re-set all colors directly
      const currentJson = statedColors.toJSON();
      const newColors = matchingNewLayer.segmentColors;

      // Remove entries no longer in new colors (reset to NG default)
      // Reset removed entries to defaultColor
      for (const id of Object.keys(currentJson)) {
        if (!newColors[id]) {
          const colorInt = this.hexToNgColor(defaultColor || GREY_HEX);
          // eslint-disable-next-line no-underscore-dangle
          statedColors.delete_(BigInt(id));
          // eslint-disable-next-line no-underscore-dangle
          statedColors.set_(BigInt(id), BigInt(colorInt));
        }
      }

      // Set/update new colors
      for (const [id, hex] of Object.entries(newColors)) {
        const colorInt = this.hexToNgColor(hex);
        // eslint-disable-next-line no-underscore-dangle
        statedColors.delete_(BigInt(id));
        // eslint-disable-next-line no-underscore-dangle
        statedColors.set_(BigInt(id), BigInt(colorInt));
      }
      statedColors.changed.dispatch();
      usedDirectUpdate = true;
    }

    // Fallback to restoreState if direct update not possible.
    // Skip it when there is nothing to color (e.g. centroid-only segmentation
    // layers): this runs on every visibleChunksChanged, and restoring the
    // layers each time while annotation chunks stream in stalls the viewer.
    const hasSegmentColors = newLayers.some(l => (
      l.segmentColors && Object.keys(l.segmentColors).length > 0
    ));
    if (!usedDirectUpdate && hasSegmentColors) {
      this.withoutEmitting(() => {
        this.preserveDimensions(() => {
          this.viewer.state.restoreState({ layers: newLayers });
        });
      });
    }

    this.viewer.display.scheduleRedraw();
    /* ** Vitessce integration update end ** */
  };

  componentDidMount() {
    const {
      viewerState,
      eventBindingsToUpdate,
      callbacks,
      // ngServer,
      key,
      createChunkWorker,
    } = this.props;
    this.viewer = setupViewer({
      target: this.ngContainer.current,
      worker: createChunkWorker(),
    });

    this.setCallbacks(callbacks);

    if (eventBindingsToUpdate) {
      this.updateEventBindings(eventBindingsToUpdate);
    }

    // if (ngServer) {
    //   this.viewer.makeUrlFromState = (state) => {
    //     const newState = { ...state };
    //     if (state.layers) {
    //       // Do not include clio annotation layers
    //       newState.layers = state.layers.filter((layer) => {
    //         if (layer.source) {
    //           const sourceUrl = layer.source.url || layer.source;
    //           if (typeof sourceUrl === 'string') {
    //             return !sourceUrl.startsWith('clio://');
    //           }
    //         }
    //         return true;
    //       });
    //     }
    //     return `${ngServer}/#!${encodeFragment(JSON.stringify(newState))}`;
    //   };
    // }
    if (this.viewer.selectionDetailsState) {
      this.viewer.selectionDetailsState.changed.add(
        this.selectionDetailsStateChanged,
      );
    }
    this.viewer.layerManager.layersChanged.add(this.layersChanged);

    /* ** Vitessce Integration update start ** */
    const emit = this.scheduleEmit();
    // Disposers to unsubscribe handles for NG signals to prevent leaks/duplicates.
    this.disposers.push(this.viewer.projectionScale.changed.add(emit));
    this.disposers.push(this.viewer.projectionOrientation.changed.add(emit));
    this.disposers.push(this.viewer.position.changed.add(emit));
    // // Prevent zooming in past MIN_PROJECTION_SCALE: at large absolute coords (~1e6 nm),
    // // float32 GPU matrices can't resolve sub-nm offsets, so axis lines/meshes jitter.
    // Clamp after NG's linked-zoom dispatch completes; writing projectionScale re-entrantly
    // (inside zoomBy → handleSelfUpdate → setPhysicalScale) desyncs panel vs viewer zoom → jitter.
    let clampRaf = null;
    const clampZoom = () => {
      if (clampRaf !== null) return;
      clampRaf = requestAnimationFrame(() => {
        clampRaf = null;
        const ps = this.viewer?.projectionScale;
        if (!ps) return;
        const minScale = MIN_PROJECTION_SCALE_M / ps.canonicalVoxelPhysicalSize; // meters per canonical unit
        if (Number.isFinite(minScale) && ps.value < minScale) {
          // eslint-disable-next-line no-console
          console.trace('[NG] clamp projectionScale', ps.value, '→', minScale);
          ps.value = minScale;
        }
      });
    };
    this.disposers.push(this.viewer.projectionScale.changed.add(clampZoom));
    this.disposers.push(() => { if (clampRaf !== null) cancelAnimationFrame(clampRaf); });

    // Initial restore ONLY if provided
    if (viewerState) {
      // restore state only when all the changes are added -
      // avoids calling .changed() for each change and leads to smooth updates
      this.withoutEmitting(() => {
        this.viewer.state.restoreState(viewerState);
      });

      // Home camera for recenter: the camera as initially loaded.
      const s = this.viewer.state.toJSON();
      this.homeCamera = {
        position: s.position,
        projectionScale: s.projectionScale,
        projectionOrientation: s.projectionOrientation,
      };

      // Far clip plane fitted to the data bounds (relative depth, never below NG's default).
      // An absolute far plane prevents clipping but fixes the frustum volume, which NG uses to pick
      // annotation density -- so points stop increasing on zoom-in. Fitting keeps both behaviors.
      let depthRaf = null;
      const fitDepthToData = () => {
        if (depthRaf !== null) return;
        depthRaf = requestAnimationFrame(() => {
          depthRaf = null;
          const v = this.viewer;
          const bounds = v?.coordinateSpace.value?.bounds;
          const pos = v?.position.value;
          const ps = v?.projectionScale.value;
          if (!bounds || !pos || pos.length < 3 || !(ps > 0)) return;
          const { lowerBounds: lo, upperBounds: hi } = bounds;
          const axis = applyQuat(Array.from(v.projectionOrientation.orientation), [0, 0, 1]);
          // Max distance of any bbox corner from the pivot along the view axis.
          let reach = 0;
          for (let i = 0; i < 3; i += 1) {
            reach += Math.abs(axis[i]) * Math.max(Math.abs(lo[i] - pos[i]), Math.abs(hi[i] - pos[i]));
          }
          const d = (ps * FOV_F) / 2; // camera distance from pivot (canonical units)
          const r = Number.isFinite(reach) ? FOV_F * (((d + reach) * 1.05) / d - 1) : 0;
          v.projectionDepthRange.value = -Math.max(MIN_RELATIVE_DEPTH, r);
        });
      };
      this.disposers.push(this.viewer.position.changed.add(fitDepthToData));
      this.disposers.push(this.viewer.projectionScale.changed.add(fitDepthToData));
      this.disposers.push(this.viewer.projectionOrientation.changed.add(fitDepthToData));
      this.disposers.push(this.viewer.coordinateSpace.changed.add(fitDepthToData));
      this.disposers.push(() => { if (depthRaf !== null) cancelAnimationFrame(depthRaf); });
      fitDepthToData();
      this.applyViewerToggles();
    }
    /* ** Vitessce Integration update end ** */

    // if (viewerState) {
    //   const newViewerState = viewerState;
    //   if (newViewerState.projectionScale === null) {
    //     delete newViewerState.projectionScale;
    //   }
    //   if (newViewerState.crossSectionScale === null) {
    //     delete newViewerState.crossSectionScale;
    //   }
    //   if (newViewerState.projectionOrientation === null) {
    //     delete newViewerState.projectionOrientation;
    //   }
    //   if (newViewerState.crossSectionOrientation === null) {
    //     delete newViewerState.crossSectionOrientation;
    //   }
    //   this.viewer.state.restoreState(newViewerState);
    // } else {
    //   this.viewer.state.restoreState({
    //     layers: {
    //       grayscale: {
    //         type: "image",
    //         source:
    //           "dvid://https://flyem.dvid.io/ab6e610d4fe140aba0e030645a1d7229/grayscalejpeg"
    //       },
    //       segmentation: {
    //         type: "segmentation",
    //         source:
    //           "dvid://https://flyem.dvid.io/d925633ed0974da78e2bb5cf38d01f4d/segmentation"
    //       }
    //     },
    //     perspectiveZoom,
    //     navigation: {
    //       zoomFactor: 8
    //     }
    //   });
    // }
    // Make the Neuroglancer viewer accessible from getNeuroglancerViewerState().
    // That function can be used to synchronize an external Redux store with any
    // state changes made internally by the viewer.
    if (key) {
      viewersKeyed[key] = this.viewer;
    } else {
      viewerNoKey = this.viewer;
    }

    const { visibleChunksChanged } = this.viewer.chunkQueueManager;
    let firstChunkLoaded = false;
    // Annotation layers whose source transform has already been reported.
    // Each annotation layer (centroids, transcripts, ...) reports once, independently
    // of the first-chunk-loaded signal, so multiple point layers all get a transform.
    const reportedAnnotationLayers = new Set();

    const reportAnnotationSources = () => {
      if (!this.viewer) return;
      for (const layer of this.viewer.layerManager.managedLayers) {
        if (layer.layer instanceof AnnotationUserLayer && !reportedAnnotationLayers.has(layer.name)) {
          const annotState = layer.layer.annotationStates?.states[0];
          const t = annotState?.chunkTransform?.value?.layerToChunkTransform;
          const serializers = annotState?.source?.annotationPropertySerializers;
          if (t && serializers) {
            reportedAnnotationLayers.add(layer.name);
            this.props.onAnnotationSourceReady?.({
              layerName: layer.name,
              x: t[0],
              y: t[5],
              z: t[10],
              serializers, // pass all serializers
              serializer: serializers[0], // keep default for backward compat
            });
          }
        }
      }
    };
    // Loading state from NG's visible-chunk statistics (what NG's own layer-bar
    // progress uses). A chunk that fails (e.g. "not found") never becomes
    // available, so up to 2% (at least 1) missing chunks count as loaded.
    // fromStatistics: called after NG computed the chunk statistics, so 0 needed
    // chunks means nothing to load (rather than not yet requested).
    const checkAndMarkLoaded = (fromStatistics = false) => {
      reportAnnotationSources();
      if (!this.viewer) return;
      let meshNeeded = 0;
      let meshAvailable = 0;
      let needed = 0;
      let available = 0;
      // null while there are no segmentation/annotation layers yet.
      let allReady = null;

      for (const layer of this.viewer.layerManager.managedLayers) {
        const isSegmentation = layer.layer instanceof SegmentationUserLayer;
        if (isSegmentation || layer.layer instanceof AnnotationUserLayer) {
          // Data sources (info files) loaded.
          allReady = (allReady ?? true) && layer.isReady();
          for (const { layerChunkProgressInfo: p } of layer.layer.renderLayers ?? []) {
            const { numVisibleChunksNeeded = 0, numVisibleChunksAvailable = 0 } = p || {};
            needed += numVisibleChunksNeeded;
            available += numVisibleChunksAvailable;
            if (isSegmentation) {
              meshNeeded += numVisibleChunksNeeded;
              meshAvailable += numVisibleChunksAvailable;
            }
          }
        }
      }
      const isLoaded = (n, a) => n - a <= Math.max(1, Math.ceil(n * 0.02));

      // Meshes (and segmentation chunks) needed for the current view. Reported on
      // every check: React ignores an unchanged value.
      this.props.onMeshLoadingChange?.(meshNeeded > 0 && !isLoaded(meshNeeded, meshAvailable));
      this.props.onMeshesLoadedChange?.(meshNeeded > 0 && isLoaded(meshNeeded, meshAvailable));

      // Initial load: every segmentation/annotation source is ready and the chunks
      // needed for the first view (meshes and points) have arrived.
      if (!firstChunkLoaded && allReady && (needed > 0 || fromStatistics)
        && isLoaded(needed, available)) {
        firstChunkLoaded = true;
        requestAnimationFrame(() => requestAnimationFrame(() => {
          this.props.onLayerLoadingChange?.(true);
        }));
      }
    };

    // Subscribe to future changes, i.e., chunk arrival, chunk statistics, source readiness.
    this.disposers.push(visibleChunksChanged.add(() => checkAndMarkLoaded()));
    this.disposers.push(
      this.viewer.chunkManager.layerChunkStatisticsUpdated.add(() => checkAndMarkLoaded(true)),
    );
    this.disposers.push(this.viewer.layerManager.readyStateChanged.add(() => checkAndMarkLoaded()));

    // To fix infinite loading loop on subsequent page refresh due to cache
    // Also check immediately in case chunks already loaded (cached)
    const timeoutId1 = setTimeout(() => checkAndMarkLoaded(), 100);
    const timeoutId2 = setTimeout(() => checkAndMarkLoaded(), 1000);
    // Fallback: once the sources are ready, stop waiting for chunks when the view
    // needs none (e.g. Zarr segmentation volumes, which have no meshes, in a 3D-only
    // layout), which otherwise never reports chunk statistics.

    const hasZarrLayer = () => (this.props.viewerState?.layers ?? []).some(l => [].concat(l?.source ?? [])
      .some(s => (typeof s === 'string' ? s : s?.url)?.startsWith('zarr://')));
    const timeoutId3 = setTimeout(() => {
      if (hasZarrLayer()) checkAndMarkLoaded(true);
    }, 5000);
    this.disposers.push(() => clearTimeout(timeoutId1));
    this.disposers.push(() => clearTimeout(timeoutId2));
    this.disposers.push(() => clearTimeout(timeoutId3));

    // Prevent browser pinch-zoom when using touchpad inside NG viewer
    document.addEventListener('wheel', (e) => {
      if (e.ctrlKey) e.preventDefault();
    }, { passive: false });

    this.disposers.push(() => {
      document.removeEventListener('wheel', (e) => {
        if (e.ctrlKey) e.preventDefault();
      });
    });

    // In componentDidMount, after viewer setup:
    this.disposers.push(
      this.viewer.chunkQueueManager.visibleChunksChanged.add(() => {
        if (this.props.cellColorMapping) {
          this.applyColorsAndVisibility(this.props.cellColorMapping);
        }
      }),
    );
    this.applyBackgroundTheme();

    // TODO: This is purely for debugging - exposes the NG viewer to be tested via console
    window.viewer = this.viewer;
  }

  componentDidUpdate(prevProps, prevState) {
    const { viewerState, cellColorMapping: cellColorMappingByLayer } = this.props;
    if (prevProps.backgroundTheme !== this.props.backgroundTheme) {
      this.applyBackgroundTheme();
    }

    if (prevProps.axisLinesVisible !== this.props.axisLinesVisible
      || prevProps.boundsVisible !== this.props.boundsVisible
      || prevProps.orthographic !== this.props.orthographic
      || prevProps.scaleBarVisible !== this.props.scaleBarVisible) {
      this.applyViewerToggles();
    }

    // The restoreState() call clears the 'selected' (hovered on) segment, which is needed
    // by Neuroglancer's code to toggle segment visibilty on a mouse click.  To free the user
    // from having to move the mouse before clicking, save the selected segment and restore
    // it after restoreState().
    const selectedSegments = {};
    // eslint-disable-next-line no-restricted-syntax
    for (const layer of this.viewer.layerManager.managedLayers) {
      if (layer.layer instanceof SegmentationUserLayer) {
        const { segmentSelectionState } = layer.layer.displayState;
        selectedSegments[layer.name] = segmentSelectionState.selectedSegment;
      }
    }

    // Handle visibility directly without restoreState
    for (const managedLayer of this.viewer.layerManager.managedLayers) {
      const matchingLayer = (viewerState?.layers || [])
        .find(l => l.name === managedLayer.name);
      if (matchingLayer && typeof matchingLayer.visible === 'boolean'
          && managedLayer.visible !== matchingLayer.visible) {
        managedLayer.setVisible(matchingLayer.visible);
      }
    }
    // if (viewerState) {
    //   let newViewerState = { ...viewerState };
    //   let restoreStates = [
    //     () => {
    //       this.viewer.state.restoreState(newViewerState);
    //     },
    //   ];
    //   if (viewerState.projectionScale === null) {
    //     delete newViewerState.projectionScale;
    //     restoreStates.push(() => {
    //       this.viewer.projectionScale.reset();
    //     });
    //   }
    //   if (viewerState.crossSectionScale === null) {
    //     delete newViewerState.crossSectionScale;
    //   }
    //   restoreStates.forEach((restore) => restore());
    // }

    // eslint-disable-next-line no-restricted-syntax
    for (const layer of this.viewer.layerManager.managedLayers) {
      if (layer.layer instanceof SegmentationUserLayer) {
        const { segmentSelectionState } = layer.layer.displayState;
        segmentSelectionState.set(selectedSegments[layer.name]);
        const layerScope = Object.keys(cellColorMappingByLayer).find(
          scope => layer.name?.includes(scope),
        );
        if (layerScope) {
          layer.layer.displayState.objectAlpha.value = cellColorMappingByLayer[layerScope]
            ?.opacity ?? 1.0;
        }
      }
      // Update annotation layer shaders from viewerState config,
      // skipping update if shader is unchanged to avoid costly re-renders
      if (layer.layer instanceof AnnotationUserLayer) {
        const matchingLayer = (viewerState?.layers || []).find(
          l => l.name === layer.name,
        );
        if (matchingLayer?.shader) {
          /* eslint-disable-next-line no-underscore-dangle */
          const currentShader = layer.layer.annotationDisplayState.shader.value_;
          if (currentShader !== matchingLayer.shader) {
            layer.layer.annotationDisplayState.shader.value = matchingLayer.shader;
          }
        }
      }
    }

    // For some reason setting position to an empty array doesn't reset
    // the position in the viewer. This should handle those cases by looking
    // for the empty position array and calling the position reset function if
    // found.
    // if ('position' in viewerState) {
    //   if (Array.isArray(viewerState.position)) {
    //     if (viewerState.position.length === 0) {
    //       this.viewer.position.reset();
    //     }
    //   }
    // }

    /* ** Vitessce Integration update start ** */
    if (!viewerState) return;

    const prevVS = prevProps.viewerState;
    const prevLayers = prevProps.viewerState?.layers;
    const nextLayers = viewerState?.layers;

    // Restore camera ONLY if it actually changed
    const camState = diffCameraState(this.lastAppliedCameraState ?? prevVS, viewerState);
    // console.log('[componentDidUpdate camera]', {
    //     prevVS: JSON.stringify(prevVS.projectionOrientation),
    //     viewerState: JSON.stringify(viewerState.projectionOrientation),
    //     camState: JSON.stringify(camState),
    // });
    if (camState.changed) {
      const patch = {};
      if (camState.scale) {
        patch.projectionScale = viewerState.projectionScale;
        // Couple position with zoom even if it didn’t cross the hard epsilon
        if (Array.isArray(viewerState.position)) patch.position = viewerState.position;
      } else if (camState.pos) {
        patch.position = viewerState.position;
      }
      if (camState.rot) patch.projectionOrientation = viewerState.projectionOrientation;
      // Restore the state with updated camera setting/position changes
      this.withoutEmitting(() => this.viewer.state.restoreState(patch));
      this.lastAppliedCameraState = {
        position: viewerState.position,
        projectionOrientation: viewerState.projectionOrientation,
        projectionScale: viewerState.projectionScale,
      };
    }

    // 2D (cross-section) zoom changes, e.g. the default derived from the volume
    // size once its metadata is loaded; diffCameraState covers the 3D camera only.
    if (Number.isFinite(viewerState.crossSectionScale)
          && prevVS?.crossSectionScale !== viewerState.crossSectionScale) {
      this.withoutEmitting(() => {
        this.preserveDimensions(() => {
          this.viewer.state.restoreState({ crossSectionScale: viewerState.crossSectionScale });
        });
      });
    }

    // Layout changes (e.g. the default switching to one with 2D panels once
    // Zarr volume layers are loaded); not part of the camera or layer updates.
    if (viewerState.layout
      && JSON.stringify(prevVS?.layout) !== JSON.stringify(viewerState.layout)) {
      this.withoutEmitting(() => {
        this.preserveDimensions(() => {
          this.viewer.state.restoreState({ layout: viewerState.layout });
        });
      });
    }

    // Structural layer changes (source URL, layer type, name, subsources etc.)
    // segments/colors/visibility/opacity/shader are handled separately below
    if (this.didLayersChange(prevVS, viewerState)) {
      this.withoutEmitting(() => {
        this.preserveDimensions(() => {
          this.viewer.state.restoreState({ layers: nextLayers });
        });
      });
    } else {
      this.applyImageLayerControls(prevLayers, nextLayers);
    }

    // Colors or segments changed — re-apply colors and segment visibility.
    // Also handles initial segment seeding (0 -> N segments) since cellColorMappingByLayer
    // is populated at the same time segments first appear.
    const stripOpacity = (mapping) => {
      const result = {};
      Object.entries(mapping || {}).forEach(([k, v]) => {
        result[k] = { colors: v?.colors };
      });
      return result;
    };
    const prevColorsJSON = JSON.stringify(stripOpacity(prevProps.cellColorMapping));
    const currColorsJSON = JSON.stringify(stripOpacity(cellColorMappingByLayer));
    const colorsActuallyChanged = prevColorsJSON !== currColorsJSON;

    if (!this.didLayersChange(prevVS, viewerState) && colorsActuallyChanged) {
      this.withoutEmitting(() => {
        this.applyColorsAndVisibility(cellColorMappingByLayer);
      });
    }

    const prevSegLayers = (prevLayers ?? []).filter(l => l.type === 'segmentation');
    const nextSegLayers = (nextLayers ?? []).filter(l => l.type === 'segmentation');
    // Compare each segmentation layer by name, in case ordering ever differs
    // between prev/next (e.g. a layer added/removed) rather than assuming
    // positional alignment.
    const segIdsChangedForLayer = (name) => {
      const prevIds = prevSegLayers.find(l => l.name === name)?.segments ?? [];
      const nextIds = nextSegLayers.find(l => l.name === name)?.segments ?? [];
      if (prevIds.length !== nextIds.length) return true;
      // Full comparison: the detail view can swap a middle id at equal length.
      return prevIds.some((id, i) => String(id) !== String(nextIds[i]));
    };
    const allSegLayerNames = new Set([
      ...prevSegLayers.map(l => l.name),
      ...nextSegLayers.map(l => l.name),
    ]);

    const segmentsChanged = [...allSegLayerNames].some(segIdsChangedForLayer);
    const nextSegIds = nextSegLayers.flatMap(l => l.segments ?? []);
    const prevSegIds = prevSegLayers.flatMap(l => l.segments ?? []);
    // Apply N -> 0 transitions too (zoomed past the mesh-load threshold, panned
    // into an empty area, or an empty selection); only skip 0 -> 0 seeding.
    // allowEmptySegments: the detail view must be able to clear to zero meshes.
    if (segmentsChanged && (
      nextSegIds.length > 0 || prevSegIds.length > 0 || this.props.allowEmptySegments
    )) {
      this.preserveDimensions(() => {
        // restore only the layers to avoid clobbering pose/rotation/zoom.
        this.viewer.state.restoreState({ layers: nextLayers });
      });
      // Re-apply colors immediately after restoreState clears segmentStatedColors
      // this is useful when culling is activated to avoid randomcolor assignment by NG
      this.applyColorsAndVisibility(cellColorMappingByLayer);
    }

    // Recenter: camera-only restore (no `layers`, so zoom isn't corrupted). Emitting on purpose,
    // so the snapshot sync moves linked views (spatialBeta, zoom view) to the same home.
    if (prevProps.cameraResetRequest !== this.props.cameraResetRequest && this.homeCamera) {
      this.viewer.state.restoreState(this.homeCamera);
    }

    /* ** Vitessce Integration update end ** */
  }

  componentWillUnmount() {
    /* eslint-disable no-empty */
    this.disposers.forEach((off) => { try { off(); } catch {} });
    this.disposers = [];
    if (this.viewer) {
      this.viewer.dispose();
      this.viewer = null;
    }
    const { key } = this.props;
    if (key) {
      delete viewersKeyed[key];
    } else {
      viewerNoKey = undefined;
    }
  }

  /* setCallbacks allows us to set a callback on a neuroglancer event
   * each callback created should be in the format:
   * [
   *   {
   *     name: 'unique-name',
   *     event: 'the neuroglancer event to target, eg: click0, keyt',
   *     function: (slice) => { slice.whatever }
   *   },
   *   {...}
   * ]
   *
   */
  setCallbacks(callbacks) {
    (callbacks ?? []).forEach((callback) => {
      // bindCallback() was a fork-only Viewer method; equivalent via mainline bindAction().
      this.viewer.bindAction(callback.name, () => callback.function(this.viewer));
      this.viewer.inputEventBindings.sliceView.set(
        callback.event,
        callback.name,
      );
    });
  }

  updateEventBindings = (eventBindingsToUpdate) => {
    const root = this.viewer.inputEventBindings;

    const traverse = (current) => {
      const replace = (eaMap, event0, event1) => {
        const action = eaMap.get(event0);
        if (action) {
          eaMap.delete(event0);
          if (event1) {
            eaMap.set(event1, action);
          }
        }
      };

      const eventActionMap = current.bindings;
      eventBindingsToUpdate.forEach((oldNewBinding) => {
        const eventOldBase = Array.isArray(oldNewBinding)
          ? oldNewBinding[0]
          : oldNewBinding;

        const eventOldA = `at:${eventOldBase}`;
        const eventNewA = oldNewBinding[1]
          ? `at:${oldNewBinding[1]}`
          : undefined;
        replace(eventActionMap, eventOldA, eventNewA);

        const eventOldB = `bubble:${eventOldBase}`;
        const eventNewB = oldNewBinding[1]
          ? `bubble:${oldNewBinding[1]}`
          : undefined;
        replace(eventActionMap, eventOldB, eventNewB);
      });

      current.parents.forEach((parent) => {
        traverse(parent);
      });
    };

    traverse(root.global);
    traverse(root.perspectiveView);
    traverse(root.sliceView);
  };

  selectionDetailsStateChanged = () => {
    if (this.viewer) {
      const { onSelectionDetailsStateChanged } = this.props;
      if (onSelectionDetailsStateChanged) {
        onSelectionDetailsStateChanged();
      }
    }
  };

  layersChanged = () => {
    if (this.handlerRemovers) {
      // If change handlers have been added already, call the function to remove each one,
      // so there won't be duplicates when new handlers are added below.
      this.handlerRemovers.forEach(remover => remover());
    }

    if (this.viewer) {
      const { onSelectedChanged, onVisibleChanged } = this.props;
      if (onSelectedChanged || onVisibleChanged) {
        this.handlerRemovers = [];

        // eslint-disable-next-line no-restricted-syntax
        for (const layer of this.viewer.layerManager.managedLayers) {
          if (layer.layer instanceof SegmentationUserLayer) {
            const { segmentSelectionState } = layer.layer.displayState;
            const { visibleSegments } = layer.layer.displayState.segmentationGroupState.value;
            if (segmentSelectionState && onSelectedChanged) {
              // Bind the layer so it will be an argument to the handler when called.
              const selectedChanged = this.selectedChanged.bind(
                undefined,
                layer,
              );
              const remover = segmentSelectionState.changed.add(selectedChanged);
              this.handlerRemovers.push(remover);
              layer.registerDisposer(remover);
            }

            if (visibleSegments && onVisibleChanged) {
              const visibleChanged = this.visibleChanged.bind(undefined, layer);
              const remover = visibleSegments.changed.add(visibleChanged);
              this.handlerRemovers.push(remover);
              layer.registerDisposer(remover);
            }
          }
        }
      }
    }
  };

  /* ** Vitessce Integration update start ** */
  selectedChanged = (layer) => {
    if (!this.viewer) return;
    const { onSelectedChanged } = this.props;
    if (onSelectedChanged) {
      const { segmentSelectionState } = layer.layer.displayState;
      if (!segmentSelectionState) return;
      const selected = segmentSelectionState.selectedSegment;
      if (selected) {
        onSelectedChanged(selected, layer);
      }
    }
  };

  visibleChanged = (layer) => {
    if (this.viewer) {
      const { onVisibleChanged } = this.props;
      if (onVisibleChanged) {
        const { visibleSegments } = layer.layer.displayState.segmentationGroupState.value;
        if (visibleSegments) {
          onVisibleChanged(visibleSegments, layer);
        }
      }
    }
  };

  render() {
    const { perspectiveZoom } = this.props;
    return (
      <div className="neuroglancer-container" ref={this.ngContainer}>
        <p>Neuroglancer here with zoom {perspectiveZoom}</p>
      </div>
    );
  }
}
