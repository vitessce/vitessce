/**
 * Attribution: Originally written by @RPSeaman
 * Reference: https://github.com/vitessce/vitessce/pull/2528
 */
import { describe, it, expect } from 'vitest';
import type { Layer } from '@deck.gl/core';
import { computeArrowhead, createAnnotationLayers, createPreviewLayer } from './annotation-layer-utils.js';
import type { RenderedShape } from './annotation-layer-utils.js';

// Each annotation sublayer renders a single datum: read its points.
function getPoints(layer: Layer | null, field: 'path' | 'polygon'): number[][] {
  const data = layer?.props.data;
  return Array.isArray(data) ? data[0][field] : [];
}

describe('computeArrowhead', () => {
  it('returns null for a zero-length direction vector', () => {
    expect(computeArrowhead(0, 0, 0, 0, 10)).toBeNull();
  });

  it('places the tip at (tipX, tipY) for a rightward line', () => {
    // Line pointing right: dir = (1, 0)
    const triangle = computeArrowhead(10, 0, 1, 0, 4);
    expect(triangle).not.toBeNull();
    // First vertex is the tip
    expect(triangle?.[0]).toEqual([10, 0]);
  });

  it('produces a triangle whose base is perpendicular to the direction', () => {
    // Rightward arrow: base vertices should differ only in Y (perpendicular axis)
    const size = 4;
    const triangle = computeArrowhead(10, 0, 1, 0, size) ?? [];
    const [, p1, p2] = triangle;
    // Both base points share the same X (base is at tip - size along X)
    expect(p1[0]).toBeCloseTo(10 - size, 5);
    expect(p2[0]).toBeCloseTo(10 - size, 5);
    // Base points are symmetric around Y = 0
    expect(p1[1]).toBeCloseTo(-p2[1], 5);
  });
});

describe('createAnnotationLayers', () => {
  it('returns an empty array when given no shapes', () => {
    expect(createAnnotationLayers([], 0)).toHaveLength(0);
  });

  it('returns a PolygonLayer for a rectangle with fillOpacity: 0 (not filled)', () => {
    const shapes: RenderedShape[] = [{ uid: 'r1', type: 'rectangle', x: 0, y: 0, width: 100, height: 50, fillOpacity: 0 }];
    const layers = createAnnotationLayers(shapes, 0);
    expect(layers).toHaveLength(1);
    expect(layers[0].props).toHaveProperty('filled', false);
  });

  it('returns a PolygonLayer that is filled when fillOpacity > 0', () => {
    const shapes: RenderedShape[] = [{ uid: 'r2', type: 'rectangle', x: 0, y: 0, width: 100, height: 50, fillOpacity: 0.5 }];
    const layers = createAnnotationLayers(shapes, 0);
    expect(layers[0].props).toHaveProperty('filled', true);
  });

  it('returns a LineLayer plus an arrowhead PolygonLayer for a line with markerEnd: Arrow', () => {
    const shapes: RenderedShape[] = [{ uid: 'l1', type: 'line', x1: 0, y1: 0, x2: 10, y2: 0, markerEnd: 'Arrow' }];
    const layers = createAnnotationLayers(shapes, 0);
    // LineLayer (shaft) + PolygonLayer (arrowhead)
    expect(layers).toHaveLength(2);
  });

  it('returns shaft + two arrowhead layers for markerStart and markerEnd', () => {
    const shapes: RenderedShape[] = [{ uid: 'l2', type: 'line', x1: 0, y1: 0, x2: 10, y2: 0, markerStart: 'Arrow', markerEnd: 'Arrow' }];
    const layers = createAnnotationLayers(shapes, 0);
    expect(layers).toHaveLength(3);
  });

  it('returns a PolygonLayer for an ellipse', () => {
    const shapes: RenderedShape[] = [{ uid: 'e1', type: 'ellipse', x1: 0, y1: 0, radiusX: 50, radiusY: 30 }];
    const layers = createAnnotationLayers(shapes, 0);
    expect(layers).toHaveLength(1);
    // 64-vertex polygon approximation
    expect(getPoints(layers[0], 'polygon')).toHaveLength(64);
  });

  it('returns a PolygonLayer for a polygon with 3+ points', () => {
    const shapes: RenderedShape[] = [{ uid: 'p1', type: 'polygon', points: [[0, 0], [10, 0], [5, 10]] }];
    const layers = createAnnotationLayers(shapes, 0);
    expect(layers).toHaveLength(1);
  });

  it('skips a polygon with fewer than 3 points', () => {
    const shapes: RenderedShape[] = [{ uid: 'p2', type: 'polygon', points: [[0, 0], [10, 0]] }];
    expect(createAnnotationLayers(shapes, 0)).toHaveLength(0);
  });

  it('returns a PathLayer for a polyline', () => {
    const shapes: RenderedShape[] = [{ uid: 'pl1', type: 'polyline', points: [[0, 0], [5, 5], [10, 0]] }];
    const layers = createAnnotationLayers(shapes, 0);
    expect(layers).toHaveLength(1);
  });

  it('returns PathLayer + arrowhead for polyline with markerEnd', () => {
    const shapes: RenderedShape[] = [{ uid: 'pl2', type: 'polyline', points: [[0, 0], [5, 5], [10, 0]], markerEnd: 'Arrow' }];
    const layers = createAnnotationLayers(shapes, 0);
    expect(layers).toHaveLength(2);
  });

  it('skips a polyline with fewer than 2 points', () => {
    const shapes: RenderedShape[] = [{ uid: 'pl3', type: 'polyline', points: [[0, 0]] }];
    expect(createAnnotationLayers(shapes, 0)).toHaveLength(0);
  });

  it('adds PathStyleExtension to a rectangle when strokeDashArray is set', () => {
    const shapes: RenderedShape[] = [{ uid: 'r3', type: 'rectangle', x: 0, y: 0, width: 10, height: 10, strokeDashArray: '10 5' }];
    const layers = createAnnotationLayers(shapes, 0);
    expect(layers[0].props.extensions).toHaveLength(1);
    expect(layers[0].props).toHaveProperty('getDashArray', [10, 5]);
  });

  it('uses a solid dash array (rather than removing PathStyleExtension) when strokeDashArray is "none"', () => {
    const shapes: RenderedShape[] = [{ uid: 'r4', type: 'rectangle', x: 0, y: 0, width: 10, height: 10, strokeDashArray: 'none' }];
    const layers = createAnnotationLayers(shapes, 0);
    expect(layers[0].props.extensions).toHaveLength(1);
    expect(layers[0].props).toHaveProperty('getDashArray', [0, 0]);
  });

  it('always adds PathStyleExtension to the outline layer, so that switching dash styles takes effect', () => {
    const shapes: RenderedShape[] = [
      { uid: 'r', type: 'rectangle', x: 0, y: 0, width: 10, height: 10 },
      { uid: 'l', type: 'line', x1: 0, y1: 0, x2: 10, y2: 10 },
      { uid: 'e', type: 'ellipse', x1: 0, y1: 0, radiusX: 5, radiusY: 3 },
      { uid: 'p', type: 'polygon', points: [[0, 0], [10, 0], [0, 10]] },
      { uid: 'pl', type: 'polyline', points: [[0, 0], [10, 0]] },
    ];
    [undefined, '8 4', '2 4'].forEach((strokeDashArray) => {
      const layers = createAnnotationLayers(shapes.map(s => ({ ...s, strokeDashArray })), 0);
      const expectedDash = strokeDashArray ? strokeDashArray.split(' ').map(Number) : [0, 0];
      expect(layers).toHaveLength(shapes.length);
      layers.forEach((layer) => {
        expect(layer.props.extensions).toHaveLength(1);
        expect(layer.props).toHaveProperty('getDashArray', expectedDash);
      });
    });
  });

  it('uses only the first two values of a longer dash pattern', () => {
    const shapes: RenderedShape[] = [{ uid: 'r5', type: 'rectangle', x: 0, y: 0, width: 10, height: 10, strokeDashArray: '10 20 30 10' }];
    const layers = createAnnotationLayers(shapes, 0);
    expect(layers[0].props).toHaveProperty('getDashArray', [10, 20]);
  });

  it('returns null when no vertices', () => {
    expect(createPreviewLayer({ type: 'rectangle', vertices: [] }, [5, 5])).toBeNull();
  });

  it('returns null when inProgress is null', () => {
    expect(createPreviewLayer(null, [5, 5])).toBeNull();
  });

  it('returns a PathLayer preview for rectangle with one vertex + hover', () => {
    const layer = createPreviewLayer({ type: 'rectangle', vertices: [[0, 0]] }, [10, 10]);
    expect(layer).not.toBeNull();
    expect(getPoints(layer, 'path')).toHaveLength(5); // 4 corners + close
  });

  it('returns a PathLayer preview for line with one vertex + hover', () => {
    const layer = createPreviewLayer({ type: 'line', vertices: [[0, 0]] }, [10, 5]);
    expect(layer).not.toBeNull();
    expect(getPoints(layer, 'path')).toHaveLength(2);
  });

  it('returns a PathLayer for polygon preview that closes back to start', () => {
    const layer = createPreviewLayer({ type: 'polygon', vertices: [[0, 0], [10, 0], [5, 10]] }, [3, 3]);
    expect(layer).not.toBeNull();
    const path = getPoints(layer, 'path');
    // vertices + cursor + close = 3 + 1 + 1 = 5
    expect(path).toHaveLength(5);
    // Last point closes to first vertex
    expect(path[path.length - 1]).toEqual([0, 0]);
  });

  it('returns a PathLayer for polyline preview without closing', () => {
    const layer = createPreviewLayer({ type: 'polyline', vertices: [[0, 0], [10, 0]] }, [15, 5]);
    expect(layer).not.toBeNull();
    const path = getPoints(layer, 'path');
    // vertices + cursor = 2 + 1 = 3 (no close)
    expect(path).toHaveLength(3);
  });

  it('scales arrowhead size with zoom (larger at negative zoom)', () => {
    // ARROW_SCREEN_PX=14, strokeWidth=1 so arrowScreenPx = max(14, 4) = 14
    // zoom=0 → arrowDataSize = 14 / 2^0 = 14
    // zoom=-3 → arrowDataSize = 14 / 2^(-3) = 14 * 8 = 112
    const shape: RenderedShape = { uid: 'l3', type: 'line', x1: 0, y1: 0, x2: 1000, y2: 0, markerEnd: 'Arrow' };

    const layersZoom0 = createAnnotationLayers([shape], 0);
    const layersZoomNeg3 = createAnnotationLayers([shape], -3);

    const arrowAt0 = layersZoom0[1]; // arrowhead PolygonLayer
    const arrowAtNeg3 = layersZoomNeg3[1];

    // The arrowhead data (polygon vertices) should be further from the tip at zoom=-3
    const [tip0, base0] = getPoints(arrowAt0, 'polygon');
    const [tip3, base3] = getPoints(arrowAtNeg3, 'polygon');

    const size0 = Math.abs(tip0[0] - base0[0]);
    const size3 = Math.abs(tip3[0] - base3[0]);
    expect(size3).toBeGreaterThan(size0);
  });
});
