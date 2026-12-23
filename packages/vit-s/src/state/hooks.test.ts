import { createElement } from 'react';
import type { ReactNode } from 'react';
import { describe, it, expect, expectTypeOf } from 'vitest';
import { renderHook } from '@testing-library/react';
import {
  getParameterScope,
  getParameterScopeBy,
  getScopes,
  getScopesBy,
  createViewConfigStore,
  useComplexCoordinationSecondary,
  useCoordination,
  useMultiCoordinationScopesNonNull,
  useMultiCoordinationScopesSecondaryNonNull,
  ViewConfigProvider,
} from './hooks.js';
import type { ViewConfig } from '../view-config-types.js';

describe('vit-s/state/hooks.js', () => {
  describe('getParameterScope', () => {
    it('works', () => {
      expect(getParameterScope(
        'obsType',
        {
          obsType: 'A',
        },
      )).toEqual('A');
    });
  });
  describe('getParameterScopeBy', () => {
    it('works', () => {
      expect(getParameterScopeBy(
        'spatialTargetC',
        'spatialSegmentationLayer',
        'glomerulus',
        {
          spatialSegmentationLayer: ['glomerulus', 'tubule'],
        },
        {
          spatialSegmentationLayer: {
            spatialTargetC: {
              glomerulus: 'A',
              tubule: 'B',
            },
          },
        },
      )).toEqual('A');
    });
  });
  describe('getScopes', () => {
    it('works without metaCoordinationScopes', () => {
      expect(getScopes(
        {
          obsType: 'A',
        },
        undefined,
      )).toEqual({
        obsType: 'A',
      });
    });
    it('works with one metaCoordinationScopes', () => {
      expect(getScopes(
        {
          // meta match should take precedence
          metaCoordinationScopes: 'metaA',
          obsType: 'A',
        },
        {
          metaA: {
            obsType: 'B',
          },
        },
      )).toEqual({
        // meta match should take precedence
        metaCoordinationScopes: 'metaA',
        obsType: 'B',
      });
    });
    it('works with multiple metaCoordinationScopes', () => {
      expect(getScopes(
        {
          // first meta match should take precedence
          metaCoordinationScopes: ['metaA', 'metaB'],
          obsType: 'A',
        },
        {
          metaA: {
            featureType: 'D',
          },
          metaB: {
            obsType: 'C',
          },
        },
      )).toEqual({
        // first meta match should take precedence
        metaCoordinationScopes: ['metaA', 'metaB'],
        featureType: 'D',
        obsType: 'C',
      });
    });
  });
  describe('getScopesBy', () => {
    it('works with one metaCoordinationScopesBy', () => {
      expect(getScopesBy(
        {
          metaCoordinationScopesBy: 'metaA',
          spatialSegmentationLayer: ['abc', 'def'],
        },
        {
          spatialSegmentationLayer: {
            spatialTargetC: {
              glomerulus: 'ghi',
              tubule: 'jkl',
            },
          },
        },
        {
          metaA: {
            spatialSegmentationLayer: {
              spatialTargetC: {
                glomerulus: 'A',
                tubule: 'B',
              },
            },
          },
        },
      )).toEqual({
        spatialSegmentationLayer: {
          spatialTargetC: {
            glomerulus: 'A',
            tubule: 'B',
          },
        },
      });
    });
    it('works with multiple metaCoordinationScopes', () => {
      expect(getScopesBy(
        {
          metaCoordinationScopesBy: ['metaA', 'metaB'],
          spatialSegmentationLayer: ['abc', 'def'],
        },
        {
          spatialSegmentationLayer: {
            spatialTargetC: {
              glomerulus: 'ghi',
              tubule: 'jkl',
            },
          },
        },
        {
          metaA: {
            spatialSegmentationLayer: {
              spatialLayerOpacity: {
                glomerulus: 'C',
                tubule: 'D',
              },
            },
          },
          metaB: {
            spatialSegmentationLayer: {
              spatialTargetC: {
                glomerulus: 'A',
                tubule: 'B',
              },
            },
          },
        },
      )).toEqual({
        spatialSegmentationLayer: {
          spatialLayerOpacity: {
            glomerulus: 'C',
            tubule: 'D',
          },
          spatialTargetC: {
            glomerulus: 'A',
            tubule: 'B',
          },
        },
      });
    });
  });

  describe('mergeCoordination', () => {
    it('keeps a single meta-coordination scope of the view intact', () => {
      // A view config may name a single meta scope as a string.
      const config: ViewConfig = {
        version: '1.0.16',
        datasets: [],
        coordinationSpace: {
          metaCoordinationScopes: { META: { spatialZoom: 'A' } },
          spatialZoom: { A: 1 },
        },
        layout: [{
          uid: 'spatial',
          component: 'spatialBeta',
          coordinationScopes: { metaCoordinationScopes: 'META' },
          x: 0,
          y: 0,
        }],
      };
      const store = createViewConfigStore({}, config);
      store.getState().mergeCoordination({ spatialTargetX: 5 }, 'auto_', 'spatial');
      const { coordinationScopes } = store.getState().viewConfig.layout[0];
      const metaScopes = coordinationScopes?.metaCoordinationScopes;
      expect(metaScopes).toContain('META');
      expect(metaScopes).not.toContain('M');
    });
  });

  describe('useComplexCoordinationSecondary', () => {
    it('accepts single (string) scopes for the layers and channels', () => {
      const config: ViewConfig = {
        version: '1.0.16',
        datasets: [],
        coordinationSpace: {
          imageLayer: { L0: '__dummy__' },
          imageChannel: { C0: '__dummy__' },
          spatialTargetC: { C0: 2 },
        },
        layout: [],
      };
      const wrapper = ({ children }: { children?: ReactNode }) => createElement(
        ViewConfigProvider, { createStore: () => createViewConfigStore({}, config) }, children,
      );
      const { result } = renderHook(() => useComplexCoordinationSecondary(
        ['spatialTargetC'],
        { imageLayer: 'L0' },
        {
          imageLayer: { imageChannel: { L0: 'C0' } },
          imageChannel: { spatialTargetC: { C0: 'C0' } },
        },
        'imageLayer',
        'imageChannel',
      ), { wrapper });
      expect(result.current[0]).toEqual({ L0: { C0: { spatialTargetC: 2 } } });
    });
  });

  describe('useMultiCoordinationScopesNonNull', () => {
    // Another view uses spot and segmentation layers, but this view does not.
    const config: ViewConfig = {
      version: '1.0.16',
      datasets: [],
      coordinationSpace: {
        spotLayer: { S0: '__dummy__' },
        segmentationLayer: { L0: '__dummy__' },
        segmentationChannel: { C0: '__dummy__' },
      },
      layout: [],
    };
    const wrapper = ({ children }: { children?: ReactNode }) => createElement(
      ViewConfigProvider, { createStore: () => createViewConfigStore({}, config) }, children,
    );

    it('returns no scopes when the view has no scope for the parameter', () => {
      const { result } = renderHook(() => useMultiCoordinationScopesNonNull(
        'spotLayer', {},
      ), { wrapper });
      expect(result.current).toEqual([]);
    });

    it('returns no secondary scopes when the layer has no scope for the parameter', () => {
      const { result } = renderHook(() => useMultiCoordinationScopesSecondaryNonNull(
        'segmentationChannel', 'segmentationLayer',
        { segmentationLayer: 'L0', segmentationChannel: [] },
        { segmentationLayer: { segmentationChannel: {} } },
      ), { wrapper });
      expect(result.current).toEqual([['L0'], { L0: [] }]);
    });
  });

  describe('useCoordination', () => {
    it('returns values and setters typed by the coordination type schemas', () => {
      const config: ViewConfig = {
        version: '1.0.16',
        datasets: [],
        coordinationSpace: {
          obsType: { A: 'cell' },
          embeddingZoom: { A: null },
          myPluginType: { A: 3 },
        },
        layout: [],
      };
      const wrapper = ({ children }: { children?: ReactNode }) => createElement(
        ViewConfigProvider, { createStore: () => createViewConfigStore({}, config) }, children,
      );
      const { result } = renderHook(() => useCoordination(
        ['obsType', 'embeddingZoom', 'myPluginType'],
        { obsType: 'A', embeddingZoom: 'A', myPluginType: 'A' },
      ), { wrapper });
      const [values, setters] = result.current;
      expect(values).toEqual({ obsType: 'cell', embeddingZoom: null, myPluginType: 3 });
      expect(Object.keys(setters)).toEqual(['setObsType', 'setEmbeddingZoom', 'setMyPluginType']);
      expectTypeOf(values.obsType).toEqualTypeOf<string>();
      expectTypeOf(values.embeddingZoom).toEqualTypeOf<number | null>();
      // Coordination types registered by plugins have unknown values.
      expectTypeOf(values.myPluginType).toEqualTypeOf<unknown>();
      expectTypeOf(setters.setEmbeddingZoom).parameter(0).toEqualTypeOf<number | null>();
    });
  });
});
