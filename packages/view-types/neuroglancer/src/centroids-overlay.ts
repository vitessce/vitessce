import { isEqual } from 'lodash-es';
import {
  mergeObsSets, treeFindNodeByNamePath, nodeToSet, colorArrayToString as rgbToHex,
} from '@vitessce/sets-utils';
import { getDefaultColor, type Theme } from '@vitessce/utils';
import type { SetsTree } from '@vitessce/types';
import {
  getObsSetAnnotationColumns,
  getUnresolvedObsSetPaths,
  getCentroidShaderParams,
  type CentroidSource,
} from './data-hook-ng-utils.js';
import type {
  ByChannel,
  ByLayer,
  NgDimensions,
  NgLayerState,
  SegmentationChannelValues,
  SegmentationLayerValues,
} from './types.js';

/** See getCentroidOverlaySpecs. */
export type CentroidOverlaySpec = {
  name: string; baseName: string; shader: string;
  meshColors: Map<string, string>;
};

// Centroid colors normally come from the annotation shader, which can only
// match selected sets to enum annotation properties (e.g. `phenotype`).
// Selected sets with no such property (e.g. lasso selections in
// additionalObsSets) are drawn instead by a local point-annotation layer,
// colored per cell, at the centroid positions already fetched for culling.
export const CENTROID_OVERLAY_SUFFIX = '__obsSetOverlay';

export const isCentroidOverlayLayer = (layer: { name?: unknown } | null | undefined) => (
  typeof layer?.name === 'string' && layer.name.endsWith(CENTROID_OVERLAY_SUFFIX)
);

/**
 * One spec per centroid source with unresolved selected sets.
 * @returns meshColors: mesh id -> '#rrggbb';
 *   baseName: the base centroid layer's name.
 */
export function getCentroidOverlaySpecs({
  centroidSources,
  segmentationLayerCoordination,
  segmentationChannelCoordination,
  obsSegmentationsSetsData,
  obsSetColumnsByName,
  cellIdToMeshId,
  theme,
}: {
  centroidSources: CentroidSource[] | null | undefined;
  // The [values, setters] tuples of useComplexCoordination(Secondary);
  // only the values are read.
  segmentationLayerCoordination: readonly [
    ByLayer<Partial<SegmentationLayerValues>>, ...unknown[],
  ] | null | undefined;
  segmentationChannelCoordination: readonly [
    ByChannel<Partial<SegmentationChannelValues>>, ...unknown[],
  ] | null | undefined;
  obsSegmentationsSetsData: ByChannel<{ obsSets?: SetsTree | null }> | null | undefined;
  obsSetColumnsByName: Record<string, string> | null | undefined;
  cellIdToMeshId: (cellId: string) => string | number | null | undefined;
  theme: Theme;
}): CentroidOverlaySpec[] {
  return (centroidSources ?? []).flatMap(({
    layerScope, channelScope, name, neuroglancerInfo,
  }) => {
    const layerCoordination = segmentationLayerCoordination?.[0]?.[layerScope];
    const channelCoordination = segmentationChannelCoordination?.[0]
      ?.[layerScope]?.[channelScope];
    const {
      obsColorEncoding, obsSetSelection, obsSetColor, additionalObsSets,
    } = channelCoordination || {};
    if (obsColorEncoding !== 'cellSetSelection' || !neuroglancerInfo
      || !obsSetSelection?.length) {
      return [];
    }
    const mergedObsSets = mergeObsSets(
      obsSegmentationsSetsData?.[layerScope]?.[channelScope]?.obsSets,
      additionalObsSets ?? null,
    );
    if (!mergedObsSets) return [];
    const columns = getObsSetAnnotationColumns(
      mergedObsSets, neuroglancerInfo, obsSetColumnsByName, obsSetSelection,
    );
    const unresolved = getUnresolvedObsSetPaths({
      columns, obsSets: mergedObsSets, selectedNamePaths: obsSetSelection,
    });
    if (unresolved.length === 0) return [];

    // Later paths take precedence, as in treeToCellColorsBySetNames: a later
    // shader-colored set removes its cells from the overlay, so the base
    // layer's color shows instead of the overlay's.
    const meshColors = new Map<string, string>();
    obsSetSelection.forEach((path) => {
      const node = treeFindNodeByNamePath(mergedObsSets, path);
      if (!node) return;
      const isUnresolved = unresolved.some(p => isEqual(p, path));
      const color = rgbToHex(
        obsSetColor?.find(d => isEqual(d.path, path))?.color || getDefaultColor(theme),
      );
      nodeToSet(node).forEach(([cellId]) => {
        const meshId = cellIdToMeshId(cellId);
        if (meshId == null) return;
        if (isUnresolved) {
          meshColors.set(String(meshId), color);
        } else {
          meshColors.delete(String(meshId));
        }
      });
    });

    // Same marker size/border/opacity as the base centroid layer.
    const p = getCentroidShaderParams(layerCoordination, channelCoordination);
    const shader = `void main() {
  setColor(vec4(prop_color(), ${p.spatialLayerOpacity.toFixed(4)}));
  setPointMarkerSize(${p.pointMarkerSize.toFixed(1)});
  setPointMarkerBorderWidth(${p.pointMarkerBorderWidth.toFixed(1)});
}`;
    return [{
      name: `${name}${CENTROID_OVERLAY_SUFFIX}`,
      baseName: name,
      shader,
      meshColors,
    }];
  });
}

/**
 * NG local annotation layers for the overlay specs.
 * @param specs From getCentroidOverlaySpecs.
 * @param getPosition Viewer coordinates.
 * @param dimensions The viewer's global dimensions (viewerState.dimensions).
 * @param getBaseVisible Final visibility of the
 *   base centroid layer, which the overlay follows.
 * @returns NG layer specs.
 */
export function buildCentroidOverlayLayers(
  specs: CentroidOverlaySpec[],
  getPosition: (meshId: string) => number[] | null | undefined,
  dimensions: NgDimensions | undefined,
  getBaseVisible: (baseName: string) => boolean,
): NgLayerState[] {
  return specs.map(({
    name, baseName, shader, meshColors,
  }) => {
    const annotations: { type: 'point'; id: string; point: number[]; props: string[] }[] = [];
    meshColors.forEach((color, meshId) => {
      const point = getPosition(meshId);
      if (point) {
        annotations.push({
          type: 'point', id: `m${meshId}`, point, props: [color],
        });
      }
    });
    return {
      type: 'annotation',
      name,
      source: {
        url: 'local://annotations',
        transform: { outputDimensions: dimensions },
      },
      annotationProperties: [{ id: 'color', type: 'rgb', default: '#ffffff' }],
      annotations,
      shader,
      visible: getBaseVisible(baseName),
      // Not pickable: hover keeps going to the meshes underneath.
      pick: false,
      tab: 'annotations',
    };
  });
}
