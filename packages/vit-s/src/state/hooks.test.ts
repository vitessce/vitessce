import { createElement } from 'react';
import type { ReactNode } from 'react';
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import {
  getParameterScope,
  getParameterScopeBy,
  getScopes,
  getScopesBy,
  createViewConfigStore,
  useComplexCoordinationSecondary,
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
});
