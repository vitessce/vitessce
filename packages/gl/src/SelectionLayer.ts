/* eslint-disable import/no-extraneous-dependencies */
/* eslint-disable no-underscore-dangle */
// File adopted from nebula.gl's SelectionLayer
// https://github.com/uber/nebula.gl/blob/8e9c2ec8d7cf4ca7050909ed826eb847d5e2cd9c/modules/layers/src/layers/selection-layer.js
import { CompositeLayer } from '@deck.gl/core';
import type { DefaultProps } from '@deck.gl/core';
import type { Quadtree, QuadtreeLeaf } from 'd3-quadtree';
import { polygon as turfPolygon } from '@turf/helpers';
import { booleanPointInPolygon } from '@turf/boolean-point-in-polygon';
import { ScatterplotLayer } from '@deck.gl/layers';
import {
  EditableGeoJsonLayer,
  DrawPolygonByDraggingMode,
  ViewMode,
} from '@deck.gl-community/editable-layers';
import type {
  ClickEvent,
  EditAction,
  EditableGeoJsonLayerProps,
  ModeProps,
  SimpleFeatureCollection,
} from '@deck.gl-community/editable-layers';
import { SELECTION_TYPE } from './constants.js';
import { runSelectionWithBusySignal } from './selection-busy.js';

const EDIT_TYPE_ADD = 'addFeature';
const EDIT_TYPE_CLEAR = 'clearFeatures';

class ClickableDrawPolygonByDraggingMode extends DrawPolygonByDraggingMode {
  // eslint-disable-next-line class-methods-use-this
  handleClick(event: ClickEvent, props: ModeProps<SimpleFeatureCollection>) {
    props.onEdit({ editType: EDIT_TYPE_CLEAR, updatedData: props.data, editContext: null });
  }
}

const MODE_MAP: Record<string, typeof ClickableDrawPolygonByDraggingMode> = {
  [SELECTION_TYPE.POLYGON]: ClickableDrawPolygonByDraggingMode,
};

/** An observation layer that a drawn selection can select from. */
export type ObsLayer = {
  getObsCoords: (obsI: number) => ArrayLike<number>;
  obsIndex: string[];
  // The quadtree data are observation indices.
  obsQuadTree?: { visit: (callback: Parameters<Quadtree<number>['visit']>[0]) => unknown } | null;
  onSelect: (obsIds: string[]) => void;
};

type _SelectionLayerProps = {
  obsLayers: ObsLayer[];
  flipY?: boolean;
  selectionType?: string | null;
  onSelectionBusy?: ((isBusy: boolean) => void) | null;
  layerIds?: string[];
  onSelect?: (info: { pickingInfos: unknown[] }) => void;
  // Not in the editable-layers types, but passed through as with nebula.gl.
  getTentativeLineDashArray?: () => number[];
};
// Props of the editable layer that this layer sets itself are omitted.
type PassThroughProps = Partial<Omit<
  EditableGeoJsonLayerProps<SimpleFeatureCollection>,
  'data' | 'mode' | 'onEdit' | 'selectedFeatureIndexes'
>>;
export type SelectionLayerProps = _SelectionLayerProps & PassThroughProps;

const defaultProps: DefaultProps<_SelectionLayerProps> = {
  layerIds: [],
  onSelect: { type: 'function', value: () => undefined },
  onSelectionBusy: null,
};

const EMPTY_DATA: SimpleFeatureCollection = {
  type: 'FeatureCollection',
  features: [],
};

const LAYER_ID_GEOJSON = 'selection-geojson';

const PASS_THROUGH_PROPS = [
  'lineWidthScale',
  'lineWidthMinPixels',
  'lineWidthMaxPixels',
  'lineWidthUnits',
  'lineJointRounded',
  'lineMiterLimit',
  'pointRadiusScale',
  'pointRadiusMinPixels',
  'pointRadiusMaxPixels',
  'lineDashJustified',
  'getLineColor',
  'getFillColor',
  'getPointRadius',
  'getLineWidth',
  'getLineDashArray',
  'getTentativeLineDashArray',
  'getTentativeLineColor',
  'getTentativeFillColor',
  'getTentativeLineWidth',
  'editHandlePointRadiusScale',
  'editHandlePointRadiusMinPixels',
  'editHandlePointRadiusMaxPixels',
  'getEditHandlePointColor',
  'getEditHandlePointRadius',
  'modeHandlers',
];

export default class SelectionLayer
  extends CompositeLayer<Required<_SelectionLayerProps> & PassThroughProps> {
  static layerName = 'SelectionLayer';

  static defaultProps = defaultProps;

  _selectPolygonObjects(coordinates: number[][][]) {
    const {
      flipY,
      obsLayers,
    } = this.props;

    const flippedCoordinates = (flipY
      ? coordinates.map(poly => poly.map(p => ([p[0], -p[1]])))
      : coordinates);

    // Convert the selection to a turf polygon object.
    const selectedPolygon = turfPolygon(flippedCoordinates);
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    flippedCoordinates[0].forEach(([x, y]) => {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    });

    // quadtree.visit() takes a callback that returns a boolean:
    // If true returned, then the children of the node are _not_ visited.
    // If false returned, then the children of the node are visited.
    // Reference: https://github.com/d3/d3-quadtree#quadtree_visit
    obsLayers.forEach((obsLayer) => {
      const {
        getObsCoords,
        obsQuadTree,
        obsIndex,
        onSelect: layerOnSelect,
      } = obsLayer;

      // Create an array to store the results.
      // Clear the array before checking each new layer.
      const pickingIds: string[] = [];

      // It is possible for a layer to not have an obsQuadTree,
      // for example if the layer is a segmentation bitmask without associated
      // obsLocations.
      obsQuadTree?.visit((node, x0, y0, x1, y1) => {
        // Reject only nodes outside the lasso's bounding box. Polygon intersections
        // at every node are far costlier than testing the candidate points directly.
        // Keep touching boxes so points on the lasso boundary remain selectable.
        if (x0 > maxX || y0 > maxY || x1 < minX || y1 < minY) {
          return true;
        }

        // Check if this is a leaf node.
        if (!node.length) {
          let current: QuadtreeLeaf<number> | undefined = node;
          while (current) {
            const coords = getObsCoords(current.data);
            if (booleanPointInPolygon([coords[0], coords[1]], selectedPolygon)) {
              pickingIds.push(obsIndex[current.data]);
            }
            current = current.next;
          }
        }

        // Return false because we are not done.
        // We want to visit the children of this node.
        return false;
      });
      layerOnSelect(pickingIds);
    });
  }

  _selectEmpty() {
    const { obsLayers } = this.props;
    obsLayers.forEach((obsLayer) => {
      const { onSelect: layerOnSelect } = obsLayer;
      layerOnSelect([]);
    });
  }

  renderLayers() {
    const { selectionType } = this.props;
    const mode = (selectionType && MODE_MAP[selectionType]) || ViewMode;

    const { props }: { props: Record<string, unknown> } = this;
    const inheritedProps: Record<string, unknown> = {};
    PASS_THROUGH_PROPS.forEach((p) => {
      if (props[p] !== undefined) inheritedProps[p] = props[p];
    });
    const layers = [
      new EditableGeoJsonLayer(
        this.getSubLayerProps({
          id: LAYER_ID_GEOJSON,
          pickable: true,
          mode,
          selectedFeatureIndexes: [],
          data: EMPTY_DATA,
          onEdit: ({ updatedData, editType }: EditAction<SimpleFeatureCollection>) => {
            const { onSelectionBusy } = this.props;
            if (editType === EDIT_TYPE_ADD) {
              const { geometry } = updatedData.features[0];
              if (geometry.type === 'Polygon') {
                const { coordinates } = geometry;
                runSelectionWithBusySignal(
                  onSelectionBusy, () => this._selectPolygonObjects(coordinates),
                );
              }
            } else if (editType === EDIT_TYPE_CLEAR) {
              // We want to select an empty array to clear any previous selection.
              runSelectionWithBusySignal(onSelectionBusy, () => this._selectEmpty());
            }
          },
          _subLayerProps: {
            guides: {
              pointType: 'circle',
              _subLayerProps: {
                'points-circle': {
                  // Styling for editHandles goes here.
                  // Reference: https://github.com/uber/nebula.gl/issues/618#issuecomment-898466319
                  type: ScatterplotLayer,
                  radiusScale: 1,
                  stroked: true,
                  getLineWidth: 1,
                  radiusMinPixels: 1,
                  radiusMaxPixels: 3,
                  getPointRadius: 2,
                },
              },
            },
          },
          ...inheritedProps,
        }),
      ),
    ];

    return layers;
  }
}
