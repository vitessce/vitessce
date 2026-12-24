import { describe, it, expect } from 'vitest';
import { Spatial } from './Spatial.js';
import type { SpatialProps } from './Spatial.js';

const props: SpatialProps = {
  uuid: 'spatial',
  theme: 'dark',
  viewState: { zoom: 0, target: [0, 0, 0] },
  setViewState: () => undefined,
  cellSelection: [],
  cellColors: new Map(),
  setCellSelection: () => undefined,
  setHoverInfo: () => undefined,
};

describe('Spatial', () => {
  it('updates the neighborhoods layer when only its layer definition changes', () => {
    const spatial = new Spatial(props);
    expect(spatial.neighborhoodsLayer).toBeNull();
    // The instance is not mounted, so set the next props directly.
    Object.assign(spatial, { props: { ...props, neighborhoodLayerDefs: { visible: true } } });
    spatial.forceUpdate = () => undefined;
    spatial.componentDidUpdate(props);
    expect(spatial.neighborhoodsLayer?.props.visible).toBe(true);
  });
});
