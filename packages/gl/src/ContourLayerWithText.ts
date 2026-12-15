/* eslint-disable import/no-extraneous-dependencies */
import { ContourLayer } from '@deck.gl/aggregation-layers';
import type { ContourLayerProps } from '@deck.gl/aggregation-layers';
import type {
  Color, DefaultProps, Layer, LayersList,
} from '@deck.gl/core';
import { LineLayer, TextLayer } from '@deck.gl/layers';
import type { Feature, MultiPolygon, Polygon } from 'geojson';
import { point as turfPoint, polygons } from '@turf/helpers';
import { getGeom } from '@turf/invariant';
import { flattenReduce } from '@turf/meta';
import { union } from '@turf/union';
import { area } from '@turf/area';
import { distance } from '@turf/distance';
import { range } from 'lodash-es';
import { AXIS_FONT_FAMILY } from './heatmap-constants.js';

const DEFAULT_THRESHOLD = 1;

// The contours of the scatterplot also have their index in the list of thresholds.
type LeveledContour = NonNullable<ContourLayerProps['contours']>[number] & { i?: number };
type ContourPolygon = { vertices: number[][]; contour: LeveledContour };

export type CircleInfo = {
  center: number[];
  // The number of vertices of the circle polygon.
  steps: number;
  polygon: Feature<Polygon>;
};

type _ContourLayerWithTextProps = {
  obsSetPath?: string[] | null;
  sampleSetPath?: string[] | null;
  circleInfo?: CircleInfo | null;
  // The indices of the circle vertices that the labels of other layers use.
  circlePointSet?: Set<number> | null;
  obsSetLabelsVisible?: boolean;
  obsSetLabelSize?: number;
};
export type ContourLayerWithTextProps<DataT = unknown> = ContourLayerProps<DataT>
  & _ContourLayerWithTextProps;

const defaultProps: DefaultProps<ContourLayerWithTextProps> = {
  // for text
  obsSetPath: { type: 'object', value: null },
  sampleSetPath: { type: 'object', value: null },
  circleInfo: { type: 'object', value: null },
  circlePointSet: { type: 'object', value: null },
  obsSetLabelsVisible: false,
  obsSetLabelSize: { type: 'number', min: 1, max: 100, value: 12 },

  // grid aggregation
  cellSize: { type: 'number', min: 1, max: 1000, value: 1000 },
  getWeight: { type: 'accessor', value: 1 },
  // See the comment where Scatterplot.js sets gpuAggregation.
  gpuAggregation: false,
  aggregation: 'SUM',

  // contour lines
  contours: {
    type: 'object',
    value: [{ threshold: DEFAULT_THRESHOLD }],
    optional: true,
    compare: 3,
  },

  zOffset: 0.005,
};

// The default color of deck.gl contours.
const DEFAULT_CONTOUR_COLOR: Color = [255, 255, 255, 255];

// Positions of GeoJSON coordinates.
type LineDatum = { from: number[]; to: number[]; color: Color };
type TextDatum = { label: string; to: number[]; color: Color };

const MIN_AREA_THRESHOLD = 10;
const MAX_NUM_VERTICES = 36;

/**
 * Get the polygon with the maximum area,
 * and also return its area value.
 * @param levelToUse The
 * contourPolygons array filtered to a given level.
 * @returns A tuple of
 * [area value, Turf polygon object].
 */
function getMaxAreaPolygon(levelToUse: ContourPolygon[]): [number, Polygon | null] {
  if (levelToUse.length === 0) {
    return [0, null];
  }
  const levelPolygons = levelToUse.map(d => (
    [
      // The vertices are 3D, but we only need 2D.
      [
        ...d.vertices.map(v => ([v[0], v[1]])),
        // Need four vertices (not 3), so repeat the first vertex.
        [d.vertices[0][0], d.vertices[0][1]],
      ],
    ]
  ));
  const levelPolygonsUnion = union(polygons(levelPolygons));
  if (!levelPolygonsUnion) {
    return [0, null];
  }
  return flattenReduce<[number, Polygon | null], Polygon | MultiPolygon>(
    levelPolygonsUnion,
    (previousValue, currentFeature) => {
      const geometry = getGeom(currentFeature);
      if (geometry.type === 'Polygon') {
        const currArea = area(geometry);
        if (currArea >= previousValue[0]) {
          return [currArea, geometry];
        }
      }
      return previousValue;
    },
    // Initial value
    [0, null],
  );
}

/**
 * Get the area, polygon, and level associated with
 * the "polygon of maximum area". (Not actually maximum
 * among all levels but the max within a given level)
 * @param contourPolygons The
 * contour polygons, with vertices in world coordinates.
 * @returns A tuple of
 * [area value, Turf polygon object, level index].
 */
function getMaxAreaPolygonAndLevel(
  contourPolygons: ContourPolygon[] | null,
): [number, Polygon | null, number] {
  const l2 = contourPolygons?.filter(d => d.contour.i === 2) ?? [];
  const [l2area, l2polygon] = getMaxAreaPolygon(l2);
  if (Math.log10(l2area) >= MIN_AREA_THRESHOLD) {
    return [l2area, l2polygon, 2];
  }
  const l1 = contourPolygons?.filter(d => d.contour.i === 1) ?? [];
  const [l1area, l1polygon] = getMaxAreaPolygon(l1);
  if (Math.log10(l1area) >= MIN_AREA_THRESHOLD) {
    return [l1area, l1polygon, 1];
  }
  const l0 = contourPolygons?.filter(d => d.contour.i === 0) ?? [];
  const [l0area, l0polygon] = getMaxAreaPolygon(l0);
  return [l0area, l0polygon, 0];
}

/**
 * Convert the contour polygons from grid cell units
 * (in which deck.gl ContourLayer stores them) to world coordinates.
 * Assumes a non-geospatial view, where common space equals world space.
 */
function getWorldContourPolygons(
  gridPolygons: ContourPolygon[],
  cellOriginCommon: [number, number],
  cellSizeCommon: [number, number],
): ContourPolygon[] {
  const [ox, oy] = cellOriginCommon;
  const [sx, sy] = cellSizeCommon;
  return gridPolygons.map(d => ({
    ...d,
    vertices: d.vertices.map(([x, y]) => [ox + x * sx, oy + y * sy]),
  }));
}

// Reference: https://github.com/visgl/deck.gl/blob/v9.4.2/modules/aggregation-layers/src/contour-layer/contour-layer.ts
export default class ContourLayerWithText<DataT = unknown>
  extends ContourLayer<DataT, Required<_ContourLayerWithTextProps>> {
  static layerName = 'ContourLayerWithText';

  static defaultProps = defaultProps;

  /**
   * Construct line and text layers to render.
   * @returns Array of DeckGL layers.
   */
  getLineAndTextLayers(): Layer[] {
    const lineAndTextLayers: Layer[] = [];

    const { contourData, cellOriginCommon, cellSizeCommon } = this.state;
    const contourPolygons = contourData?.polygons
      ? getWorldContourPolygons(contourData.polygons, cellOriginCommon, cellSizeCommon)
      : null;
    const { obsSetPath, contours, circleInfo, circlePointSet, obsSetLabelSize } = this.props;

    if (!circleInfo || !circlePointSet) {
      return lineAndTextLayers;
    }

    const obsSetName = obsSetPath?.at(-1);
    const [maxAreaValue, maxAreaPolygon, levelI] = getMaxAreaPolygonAndLevel(contourPolygons);

    // Get a circle polygon which outlines the whole plot.
    const { center, steps, polygon: circlePolygon } = circleInfo;

    if (maxAreaValue > 0 && maxAreaPolygon) {
      let minDist = Infinity;
      let minCirclePointI = 0;

      const numVertices = maxAreaPolygon.coordinates[0].length;

      // Only consider a maximum of 36 vertices from the polygon,
      // since it may be complex with many vertices.
      const polygonVertices = numVertices > MAX_NUM_VERTICES
        ? range(MAX_NUM_VERTICES).map(
          i => maxAreaPolygon.coordinates[0][Math.floor(i * numVertices / MAX_NUM_VERTICES)],
        )
        : [...maxAreaPolygon.coordinates[0]];
      let minPolygonPoint = polygonVertices[0];

      // Find the pair (vertex on circle, vertex on contourPolygon) which
      // have the shortest distance.
      circlePolygon.geometry.coordinates[0].forEach((circleCoord, circlePointI) => {
        const circlePoint = turfPoint(circleCoord);
        polygonVertices.forEach((polyCoord) => {
          const polyPoint = turfPoint(polyCoord);
          const dist = distance(circlePoint, polyPoint);
          if (dist < minDist) {
            minDist = dist;
            minCirclePointI = circlePointI;
            minPolygonPoint = polyCoord;
          }
        });
      });

      // If this circle vertex has already been used, then its index
      // will be in the circlePointSet, so we instead try the subsequent
      // vertex until we find one that is unused
      // (or until the set is full, in which case we must reuse a vertex).
      while (circlePointSet.size < steps && circlePointSet.has(minCirclePointI)) {
        const nextCirclePointI = (minCirclePointI + 1) % steps;
        minCirclePointI = nextCirclePointI;
      }
      circlePointSet.add(minCirclePointI);
      const minCirclePoint = circlePolygon.geometry.coordinates[0][minCirclePointI];
      const color: Color = contours[levelI].color ?? DEFAULT_CONTOUR_COLOR;

      // Compute the angle formed by the line
      // (from the circle's center point).
      const angleRadians = Math.atan2(
        minCirclePoint[1] - center[1],
        minCirclePoint[0] - center[0],
      );
      let angleDegrees = angleRadians * 180 / Math.PI;

      // Create the line and text layers.
      lineAndTextLayers.push(new LineLayer<LineDatum>({
        id: `line-${obsSetName}`,
        data: [
          {
            from: minPolygonPoint,
            to: minCirclePoint,
            color,
          },
        ],
        getColor: d => d.color,
        getSourcePosition: d => [d.from[0], d.from[1]],
        getTargetPosition: d => [d.to[0], d.to[1]],
        getWidth: levelI + 0.5,
      }));

      // Determine textAnchor based on angle formed on circle.
      let textAnchor: 'start' | 'end' = 'start';
      if (angleDegrees < 0) {
        angleDegrees += 360;
      }
      if (angleDegrees > 90 && angleDegrees < 270) {
        angleDegrees -= 180;
        textAnchor = 'end';
      }
      lineAndTextLayers.push(new TextLayer<TextDatum>({
        id: `text-${obsSetName}`,
        data: [
          {
            label: obsSetName ?? '',
            to: minCirclePoint,
            color,
          },
        ],
        getPosition: d => [d.to[0], d.to[1]],
        getText: d => d.label,
        getColor: d => d.color,
        getSize: obsSetLabelSize,
        getAngle: -angleDegrees,
        getTextAnchor: textAnchor,
        getAlignmentBaseline: 'center',
        fontFamily: AXIS_FONT_FAMILY,
        fontWeight: 'normal',
        // maxWidth: 80 * obsSetLabelSize,
      }));
    }

    return lineAndTextLayers;
  }

  /**
   * Overrides the ContourLayer renderLayers function,
   * so that the custom text/line layers can be
   * appended to the contour line/polygon layers.
   * @returns Array of DeckGL layers.
   */
  renderLayers(): LayersList {
    const { obsSetLabelsVisible } = this.props;
    const contourLayers = super.renderLayers() || [];
    const lineAndTextLayers = obsSetLabelsVisible
      ? this.getLineAndTextLayers()
      : [];
    return [
      ...contourLayers,
      ...lineAndTextLayers,
    ];
  }
}
