import { describe, it, expect } from 'vitest';
import { cloneDeep } from 'lodash-es';
import type { ViewConfigView } from '@vitessce/vit-s';
import {
  hasAnnotationControllerView,
  addAnnotationControllerView,
  removeAnnotationControllerView,
  hasAnyAnnotationStory,
  isAnyAnnotationEditing,
  enableAnnotationEditing,
  disableAnnotationEditing,
} from './cvh-utils.js';

type TestConfig = Parameters<typeof addAnnotationControllerView>[0] & {
  layout: ViewConfigView[];
  coordinationSpace: Record<string, Record<string, unknown> | undefined>;
};

function makeConfig(): TestConfig {
  return {
    version: '1.0.18',
    name: 'Test',
    coordinationSpace: { annotationStory: { S: null } },
    layout: [
      { uid: 'spatial', component: 'spatial', coordinationScopes: { annotationStory: 'S' }, x: 0, y: 0, w: 6, h: 12 },
      { uid: 'layers', component: 'layerController', x: 6, y: 0, w: 3, h: 6 },
      { uid: 'sets', component: 'obsSets', x: 6, y: 6, w: 6, h: 6 },
      { uid: 'genes', component: 'featureList', x: 9, y: 0, w: 3, h: 6 },
    ],
  };
}

function isWholeNumberInGrid(view: ViewConfigView) {
  const {
    x, y, w = NaN, h = NaN,
  } = view;
  return [x, y, w, h].every(Number.isInteger)
    && x >= 0 && w >= 1 && x + w <= 12
    && y >= 0 && h >= 1 && y + h <= 12;
}

// The right edge of a view (NaN when the view has no width).
function getRight(view: ViewConfigView) {
  return view.x + (view.w ?? NaN);
}

function overlaps(a: ViewConfigView, b: ViewConfigView) {
  const bottomA = a.y + (a.h ?? NaN);
  const bottomB = b.y + (b.h ?? NaN);
  return a.x < getRight(b) && b.x < getRight(a) && a.y < bottomB && b.y < bottomA;
}

function getView(layout: ViewConfigView[], predicate: (view: ViewConfigView) => boolean) {
  const view = layout.find(predicate);
  if (!view) {
    throw new Error('The layout does not contain the view.');
  }
  return view;
}

describe('hasAnnotationControllerView', () => {
  it('detects whether an annotationController view exists', () => {
    const config = makeConfig();
    expect(hasAnnotationControllerView(config)).toBe(false);
    expect(hasAnnotationControllerView(addAnnotationControllerView(config))).toBe(true);
    expect(hasAnnotationControllerView({})).toBe(false);
  });
});

describe('addAnnotationControllerView', () => {
  it('appends a full-height annotationController on the right', () => {
    const result = addAnnotationControllerView(makeConfig());
    expect(result.layout.at(-1)).toEqual({
      uid: 'annotation-controller',
      component: 'annotationController',
      coordinationScopes: { annotationStory: 'S' },
      x: 9,
      y: 0,
      w: 3,
      h: 12,
    });
  });

  it('matches the height of the tallest column of views', () => {
    const config = {
      layout: [
        { uid: 'a', component: 'spatial', x: 0, y: 0, w: 6, h: 4 },
        { uid: 'b', component: 'obsSets', x: 6, y: 0, w: 6, h: 3 },
        { uid: 'c', component: 'featureList', x: 6, y: 3, w: 6, h: 5 },
      ],
    };
    expect(addAnnotationControllerView(config).layout.at(-1)?.h).toEqual(8);
  });

  it('uses the full grid height when the layout is empty', () => {
    expect(addAnnotationControllerView({ layout: [] }).layout.at(-1)?.h).toEqual(12);
  });

  it('fits all views into the grid without overlaps', () => {
    const { layout } = addAnnotationControllerView(makeConfig(), { width: 4 });
    layout.forEach(view => expect(isWholeNumberInGrid(view)).toBe(true));
    layout.forEach((a, i) => layout.slice(i + 1).forEach(b => expect(overlaps(a, b)).toBe(false)));
    // Adjacent views remain adjacent.
    const spatial = getView(layout, v => v.uid === 'spatial');
    const layers = getView(layout, v => v.uid === 'layers');
    expect(getRight(spatial)).toEqual(layers.x);
  });

  it('keeps every view at least one column wide', () => {
    const config = {
      layout: Array.from({ length: 12 }, (_, i) => ({ uid: `v${i}`, component: 'description', x: i, y: 0, w: 1, h: 12 })),
    };
    const { layout } = addAnnotationControllerView(config);
    layout.forEach(view => expect(view.w).toBeGreaterThanOrEqual(1));
    layout.forEach(view => expect(getRight(view)).toBeLessThanOrEqual(12));
  });

  it('gives views without a width a width of one column', () => {
    const { layout } = addAnnotationControllerView({
      layout: [{ uid: 'a', component: 'spatial', x: 0, y: 0 }],
    });
    expect(layout[0]).toMatchObject({ x: 0, w: 1 });
  });

  it('uses a unique uid and does not modify the input config', () => {
    const config = makeConfig();
    config.layout[0].uid = 'annotation-controller';
    const before = cloneDeep(config);
    const result = addAnnotationControllerView(config);
    expect(result.layout.at(-1)?.uid).toEqual('annotation-controller-1');
    expect(config).toEqual(before);
  });

  it('sets props.closeButtonVisible only when provided', () => {
    expect(addAnnotationControllerView(makeConfig()).layout.at(-1)).not.toHaveProperty('props');
    const result = addAnnotationControllerView(makeConfig(), { closeButtonVisible: false });
    expect(result.layout.at(-1)?.props).toEqual({ closeButtonVisible: false });
  });

  it('rejects invalid widths', () => {
    expect(() => addAnnotationControllerView(makeConfig(), { width: 0 })).toThrow();
    expect(() => addAnnotationControllerView(makeConfig(), { width: 12 })).toThrow();
    expect(() => addAnnotationControllerView(makeConfig(), { width: 2.5 })).toThrow();
  });
});

describe('removeAnnotationControllerView', () => {
  it('removes the annotationController and fills the full grid width', () => {
    const withController = addAnnotationControllerView(makeConfig(), { width: 4 });
    const { layout } = removeAnnotationControllerView(withController);
    expect(hasAnnotationControllerView({ layout })).toBe(false);
    expect(layout.map(v => v.uid)).toEqual(['spatial', 'layers', 'sets', 'genes']);
    layout.forEach(view => expect(isWholeNumberInGrid(view)).toBe(true));
    layout.forEach((a, i) => layout.slice(i + 1).forEach(b => expect(overlaps(a, b)).toBe(false)));
    expect(Math.min(...layout.map(v => v.x))).toEqual(0);
    expect(Math.max(...layout.map(getRight))).toEqual(12);
    // Adjacent views remain adjacent.
    const spatial = getView(layout, v => v.uid === 'spatial');
    const layers = getView(layout, v => v.uid === 'layers');
    expect(getRight(spatial)).toEqual(layers.x);
  });

  it('fills the space of an annotationController that is not on the right side', () => {
    const config = {
      layout: [
        { uid: 'ac', component: 'annotationController', x: 0, y: 0, w: 4, h: 12 },
        { uid: 'a', component: 'spatial', x: 4, y: 0, w: 4, h: 12 },
        { uid: 'b', component: 'obsSets', x: 8, y: 0, w: 4, h: 12 },
      ],
    };
    const { layout } = removeAnnotationControllerView(config);
    expect(layout).toEqual([
      { uid: 'a', component: 'spatial', x: 0, y: 0, w: 6, h: 12 },
      { uid: 'b', component: 'obsSets', x: 6, y: 0, w: 6, h: 12 },
    ]);
  });

  it('does not modify the input config', () => {
    const config = addAnnotationControllerView(makeConfig());
    const before = cloneDeep(config);
    removeAnnotationControllerView(config);
    expect(config).toEqual(before);
  });

  it('handles configs without other views', () => {
    const config = addAnnotationControllerView({ layout: [] });
    expect(removeAnnotationControllerView(config).layout).toEqual([]);
    expect(removeAnnotationControllerView({}).layout).toEqual([]);
  });
});

describe('hasAnyAnnotationStory', () => {
  const emptyStory = { uid: 'story', frames: [] };
  const story = { uid: 'story', frames: [{ uid: 'frame', layout: [] }] };

  it('is false when there are no non-empty stories', () => {
    expect(hasAnyAnnotationStory({})).toBe(false);
    expect(hasAnyAnnotationStory(makeConfig())).toBe(false);
    expect(hasAnyAnnotationStory({
      coordinationSpace: { annotationStory: { S: emptyStory } },
      layout: [{
        uid: 'v', component: 'spatial', coordinationValues: { annotationStory: emptyStory }, x: 0, y: 0,
      }],
    })).toBe(false);
  });

  it('detects a non-empty story in a coordination scope', () => {
    expect(hasAnyAnnotationStory({
      coordinationSpace: { annotationStory: { S: null, T: story } },
      layout: [],
    })).toBe(true);
  });

  it('detects a non-empty story defined directly by a view', () => {
    expect(hasAnyAnnotationStory({
      layout: [{
        uid: 'v', component: 'spatial', coordinationValues: { annotationStory: story }, x: 0, y: 0,
      }],
    })).toBe(true);
  });
});

describe('isAnyAnnotationEditing', () => {
  it('is false by default', () => {
    expect(isAnyAnnotationEditing(makeConfig())).toBe(false);
    expect(isAnyAnnotationEditing({})).toBe(false);
  });

  it('detects true values in coordination scopes and view-level values', () => {
    const config = makeConfig();
    config.coordinationSpace.annotationEditable = { A: false, B: true };
    expect(isAnyAnnotationEditing(config)).toBe(true);
    const config2 = makeConfig();
    config2.layout[0].coordinationValues = { annotationEditable: true };
    expect(isAnyAnnotationEditing(config2)).toBe(true);
  });
});

describe('enableAnnotationEditing and disableAnnotationEditing', () => {
  it('throws when there is no annotationController', () => {
    expect(() => enableAnnotationEditing(makeConfig())).toThrow(/addAnnotationControllerView/);
    expect(() => disableAnnotationEditing(makeConfig())).toThrow(/addAnnotationControllerView/);
  });

  it('defines a shared scope for the annotationController and other unmapped views', () => {
    const config = addAnnotationControllerView(makeConfig());
    const before = cloneDeep(config);
    const result = enableAnnotationEditing(config);
    expect(config).toEqual(before);
    expect(result.coordinationSpace.annotationEditable).toEqual({ A: true });
    const controller = getView(result.layout, v => v.component === 'annotationController');
    const spatial = getView(result.layout, v => v.uid === 'spatial');
    expect(controller.coordinationScopes?.annotationEditable).toEqual('A');
    expect(spatial.coordinationScopes?.annotationEditable).toEqual('A');
    // Views which do not support annotationEditable are not modified.
    expect(getView(result.layout, v => v.uid === 'sets').coordinationScopes).toBeUndefined();
    expect(isAnyAnnotationEditing(result)).toBe(true);

    const disabled = disableAnnotationEditing(result);
    expect(disabled.coordinationSpace.annotationEditable).toEqual({ A: false });
    expect(isAnyAnnotationEditing(disabled)).toBe(false);
  });

  it('sets all existing scopes and view-level values', () => {
    const config = addAnnotationControllerView(makeConfig());
    config.coordinationSpace = {
      ...config.coordinationSpace, annotationEditable: { A: false, B: false },
    };
    const controller = getView(config.layout, v => v.component === 'annotationController');
    controller.coordinationScopes = { ...controller.coordinationScopes, annotationEditable: 'B' };
    config.layout[0].coordinationValues = { annotationEditable: false };
    const result = enableAnnotationEditing(config);
    expect(result.coordinationSpace.annotationEditable).toEqual({ A: true, B: true });
    expect(result.layout[0].coordinationValues?.annotationEditable).toBe(true);
  });

  it('reuses the scope of the annotationController for other unmapped views', () => {
    const config = addAnnotationControllerView(makeConfig());
    config.coordinationSpace = { ...config.coordinationSpace, annotationEditable: { E: false } };
    const controller = getView(config.layout, v => v.component === 'annotationController');
    controller.coordinationScopes = { ...controller.coordinationScopes, annotationEditable: 'E' };
    const result = enableAnnotationEditing(config);
    expect(getView(result.layout, v => v.uid === 'spatial').coordinationScopes?.annotationEditable).toEqual('E');
    expect(result.coordinationSpace.annotationEditable).toEqual({ E: true });
  });
});
