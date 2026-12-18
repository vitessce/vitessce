import { describe, it, expect } from 'vitest';
import type { SetsTree } from '@vitessce/types';
import {
  getCentroidOverlaySpecs,
  buildCentroidOverlayLayers,
  isCentroidOverlayLayer,
  CENTROID_OVERLAY_SUFFIX,
} from './centroids-overlay.js';
import { getUnresolvedObsSetPaths, getObsSetAnnotationColumns } from './data-hook-ng-utils.js';
import type {
  NgAnnotationInfo, NgDimensions, SegmentationChannelValues, SegmentationLayerValues,
} from './types.js';

// One enum property (`phenotype`) holding the "Cell Types" categories.
const neuroglancerInfo: NgAnnotationInfo = {
  properties: [
    {
      id: 'phenotype', type: 'uint8', enum_labels: ['Tumor', 'Unknown'], enum_values: [0, 1],
    },
  ],
};
const obsSets: SetsTree = {
  version: '0.1.3',
  tree: [{
    name: 'Cell Types',
    children: [
      { name: 'Tumor', set: [['1', null], ['2', null]] },
      { name: 'Unknown', set: [['3', null]] },
    ],
  }],
};
const lassoSets: SetsTree = {
  version: '0.1.3',
  tree: [{
    name: 'My Selections',
    children: [{ name: 'Selection 1', set: [['2', null], ['3', null]] }],
  }],
};
const TUMOR = ['Cell Types', 'Tumor'];
const LASSO = ['My Selections', 'Selection 1'];

const makeArgs = (
  channel: Partial<SegmentationChannelValues>,
  layer: Partial<SegmentationLayerValues> = {},
): Parameters<typeof getCentroidOverlaySpecs>[0] => ({
  centroidSources: [{
    layerScope: 'A',
    channelScope: 'B',
    name: 'centroids-A',
    url: 'https://example.com/centroids',
    neuroglancerOptions: {},
    neuroglancerInfo,
  }],
  segmentationLayerCoordination: [{ A: layer }],
  segmentationChannelCoordination: [{
    A: {
      B: {
        obsColorEncoding: 'cellSetSelection', additionalObsSets: lassoSets, ...channel,
      },
    },
  }],
  obsSegmentationsSetsData: { A: { B: { obsSets } } },
  obsSetColumnsByName: {},
  // Cell id N -> mesh id N +  100.
  cellIdToMeshId: (cellId: string) => String(Number(cellId) + 100),
  theme: 'dark',
});

describe('getUnresolvedObsSetPaths', () => {
  it('returns only the selected paths without an enum annotation property', () => {
    const merged = { ...obsSets, tree: [...obsSets.tree, ...lassoSets.tree] };
    const selectedNamePaths = [TUMOR, LASSO];
    const columns = getObsSetAnnotationColumns(merged, neuroglancerInfo, {}, selectedNamePaths);
    expect(getUnresolvedObsSetPaths({ columns, obsSets: merged, selectedNamePaths }))
      .toEqual([LASSO]);
  });
});

describe('getCentroidOverlaySpecs', () => {
  it('maps the cells of unresolved (lasso) sets to mesh ids and the set color', () => {
    const specs = getCentroidOverlaySpecs(makeArgs({
      obsSetSelection: [TUMOR, LASSO],
      obsSetColor: [{ path: LASSO, color: [255, 0, 0] }],
    }));
    expect(specs).toHaveLength(1);
    expect(specs[0].name).toBe(`centroids-A${CENTROID_OVERLAY_SUFFIX}`);
    expect(specs[0].baseName).toBe('centroids-A');
    // Only the lasso cells (2, 3); Tumor is colored by the base layer's shader.
    expect([...specs[0].meshColors.entries()]).toEqual([['102', '#ff0000'], ['103', '#ff0000']]);
    expect(specs[0].shader).toContain('prop_color()');
  });

  it('returns no overlay when every selected set is resolved by the shader', () => {
    expect(getCentroidOverlaySpecs(makeArgs({ obsSetSelection: [TUMOR] }))).toEqual([]);
  });

  it('returns no overlay for other color encodings or an empty selection', () => {
    expect(getCentroidOverlaySpecs(makeArgs({
      obsColorEncoding: 'geneSelection', obsSetSelection: [LASSO],
    }))).toEqual([]);
    expect(getCentroidOverlaySpecs(makeArgs({ obsSetSelection: [] }))).toEqual([]);
  });

  it('gives later paths precedence, as for the meshes', () => {
    const lasso2: SetsTree = {
      ...lassoSets,
      tree: [{
        name: 'My Selections',
        children: [
          ...lassoSets.tree[0].children,
          { name: 'Selection 2', set: [['3', null]] },
        ],
      }],
    };
    const LASSO2 = ['My Selections', 'Selection 2'];
    const specs = getCentroidOverlaySpecs(makeArgs({
      additionalObsSets: lasso2,
      obsSetSelection: [LASSO, LASSO2],
      obsSetColor: [{ path: LASSO, color: [255, 0, 0] }, { path: LASSO2, color: [0, 0, 255] }],
    }));
    expect(specs[0].meshColors.get('102')).toBe('#ff0000');
    expect(specs[0].meshColors.get('103')).toBe('#0000ff');
  });

  it('leaves cells of a later shader-colored set to the base layer', () => {
    // Tumor (cells 1, 2) after the lasso (cells 2, 3): cell 2 shows the Tumor color.
    const specs = getCentroidOverlaySpecs(makeArgs({
      obsSetSelection: [LASSO, TUMOR],
      obsSetColor: [{ path: LASSO, color: [255, 0, 0] }],
    }));
    expect([...specs[0].meshColors.keys()]).toEqual(['103']);
  });
});

describe('buildCentroidOverlayLayers', () => {
  const dims: NgDimensions = { x: [1e-9, 'm'], y: [1e-9, 'm'], z: [1e-9, 'm'] };
  const specs = [{
    name: `c${CENTROID_OVERLAY_SUFFIX}`,
    baseName: 'c',
    shader: 'void main() {}',
    meshColors: new Map([['1', '#ff0000'], ['2', '#00ff00']]),
  }];

  it('builds a non-pickable local point annotation layer at the known positions', () => {
    const [layer] = buildCentroidOverlayLayers(
      specs,
      meshId => (meshId === '1' ? [1, 2, 3] : null),
      dims,
      () => true,
    );
    expect(layer.source).toEqual({ url: 'local://annotations', transform: { outputDimensions: dims } });
    expect(layer.annotationProperties).toEqual([{ id: 'color', type: 'rgb', default: '#ffffff' }]);
    // Mesh 2 has no known position yet, so it is skipped.
    expect(layer.annotations).toEqual([{
      type: 'point', id: 'm1', point: [1, 2, 3], props: ['#ff0000'],
    }]);
    expect(layer.pick).toBe(false);
    expect(layer.visible).toBe(true);
    expect(isCentroidOverlayLayer(layer)).toBe(true);
    expect(isCentroidOverlayLayer({ name: 'c' })).toBe(false);
  });

  it('follows the visibility of its base centroid layer', () => {
    const [layer] = buildCentroidOverlayLayers(specs, () => [0, 0, 0], dims, name => name !== 'c');
    expect(layer.visible).toBe(false);
  });
});
