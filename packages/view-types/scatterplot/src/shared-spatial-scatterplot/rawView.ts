// A deck.gl View that accepts a raw viewMatrix with no angle math of its
// own. Every built-in View (OrbitView, MapView, ...) unconditionally
// recomputes its own viewMatrix and overrides whatever is passed in. The
// base Viewport class, however, already accepts viewMatrix directly
// (viewports/viewport.ts _initMatrices) with no interpretation -- this
// View is the thinnest possible wrapper exposing that pass-through
// behavior. controller={false} is required by the caller; ControllerType
// is only present to satisfy View's abstract contract and is never
// actually instantiated.

import type { NumericArray } from 'math.gl';
import { deck } from '@vitessce/gl';
import type { DeckTransitionProps } from './AbstractSpatialOrScatterplot.js';

const { View, Viewport, OrbitController } = deck;

type RawViewState = DeckTransitionProps & {
  viewMatrix: NumericArray;
  fovy: number;
  near: number;
  far: number;
};

export class RawView extends View<RawViewState> {
  static displayName = 'RawView';

  // eslint-disable-next-line class-methods-use-this
  getViewportType() {
    return Viewport;
  }

  // eslint-disable-next-line class-methods-use-this
  get ControllerType() {
    return OrbitController;
  }
}
