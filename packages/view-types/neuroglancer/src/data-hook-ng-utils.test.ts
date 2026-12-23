import { describe, it, expect } from 'vitest';
import type { ImageType } from '@vitessce/types';
import {
  getSegmentationCentroidSources,
  getCentroidShaderParams,
  resolveViewerDimensions,
  DEFAULT_NG_DIMENSIONS,
  DEFAULT_NG_PROPS,
  sanitizeNgCameraState,
  getNgVolumeRendering,
  toNgImageChannelLayer,
  isNgReadableImage,
  hasNgChannelAxis,
  getNgInfoFromImageWrapper,
} from './data-hook-ng-utils.js';
import { getPointsShader } from './shader-utils.js';
import type { NgDimensions, NgImageWrapper, ObsLocationsData } from './types.js';

describe('getSegmentationCentroidSources', () => {
  const ngLocations = (url: string): ObsLocationsData => ({
    obsIndex: null,
    obsLocations: null,
    obsLocationsTilingType: 'neuroglancer',
    neuroglancerOptions: { segmentIdProp: 'mesh_id' },
    neuroglancerInfo: { lower_bound: [0, 0, 0], upper_bound: [1, 1, 1] },
    neuroglancerUrl: url,
  });

  it('returns one source per segmentation channel with Neuroglancer obsLocations', () => {
    const sources = getSegmentationCentroidSources({
      segmentationLayerScopes: ['segA', 'segB'],
      segmentationChannelScopesByLayer: { segA: ['ch0'], segB: ['ch0'] },
      obsSegmentationsLocationsData: {
        segA: { ch0: ngLocations('https://example.com/cells') },
        // e.g., no obsLocations file for this obsType.
        segB: { ch0: null },
      },
    });
    expect(sources).toEqual([{
      layerScope: 'segA',
      channelScope: 'ch0',
      name: 'obsLocations-segA-ch0',
      url: 'https://example.com/cells',
      neuroglancerOptions: { segmentIdProp: 'mesh_id' },
      neuroglancerInfo: { lower_bound: [0, 0, 0], upper_bound: [1, 1, 1] },
    }]);
  });

  it('ignores obsLocations from non-Neuroglancer file types', () => {
    const sources = getSegmentationCentroidSources({
      segmentationLayerScopes: ['segA'],
      segmentationChannelScopesByLayer: { segA: ['ch0'] },
      obsSegmentationsLocationsData: {
        segA: { ch0: { obsIndex: ['1'], obsLocations: { data: [[0], [0]] } } },
      },
    });
    expect(sources).toEqual([]);
  });

  it('returns an empty array when there are no segmentations', () => {
    expect(getSegmentationCentroidSources({
      segmentationLayerScopes: [],
      segmentationChannelScopesByLayer: {},
      obsSegmentationsLocationsData: {},
    })).toEqual([]);
  });
});

describe('getCentroidShaderParams', () => {
  it('derives the shader parameters from the segmentation layer/channel', () => {
    const params = getCentroidShaderParams(
      { spatialLayerOpacity: 0.5 },
      {
        spatialChannelOpacity: 0.5,
        spatialChannelColor: [255, 0, 0],
        obsColorEncoding: 'spatialChannelColor',
      },
    );
    expect(params.spatialLayerOpacity).toBe(0.25);
    expect(params.obsColorEncoding).toBe('spatialLayerColor');
    expect(params.spatialLayerColor).toEqual([255, 0, 0]);
    expect(params.pointsAreSegmentationCentroids).toBe(true);
  });

  it('passes other color encodings through', () => {
    const params = getCentroidShaderParams({}, {
      obsColorEncoding: 'geneSelection',
      featureValueColormap: 'plasma',
      featureValueColormapRange: [0, 1],
    });
    expect(params.spatialLayerOpacity).toBe(1.0);
    expect(params.obsColorEncoding).toBe('geneSelection');
    expect(params.featureValueColormap).toBe('plasma');
    expect(params.featureValueColormapRange).toEqual([0, 1]);
    // Non-obsSet encodings keep showing only the selected features.
    expect(params.featureFilterMode).toBe('featureSelection');
  });

  it('draws unselected obsSet centroids unless "Hide unselected" is on, as for meshes', () => {
    const shown = getCentroidShaderParams({}, {
      obsColorEncoding: 'cellSetSelection', spatialLayerOpacityUnselected: 0.25,
    });
    expect(shown.featureFilterMode).toBe(null);
    expect(shown.spatialLayerOpacityUnselected).toBe(1.0);
    // Unset unselected opacity behaves like the meshes (shown, grey).
    expect(getCentroidShaderParams({}, { obsColorEncoding: 'cellSetSelection' })
      .featureFilterMode).toBe(null);

    const hidden = getCentroidShaderParams({}, {
      obsColorEncoding: 'cellSetSelection', spatialLayerOpacityUnselected: 0,
    });
    expect(hidden.featureFilterMode).toBe('featureSelection');
    expect(hidden.spatialLayerOpacityUnselected).toBe(undefined);
  });

  it('yields a shader that keeps (grey) or discards unselected obsSet centroids', () => {
    const obsSetRules = [{ prop: 'phenotype', codes: [3], color: [255, 0, 0] }];
    const shaderFor = (spatialLayerOpacityUnselected: number) => getPointsShader({
      theme: 'dark',
      ...getCentroidShaderParams({}, {
        obsColorEncoding: 'cellSetSelection', spatialLayerOpacityUnselected,
      }),
      obsSetRules,
    });
    const shown = shaderFor(0.25);
    expect(shown).not.toContain('discard');
    // Unselected: default dark-theme grey [50, 50, 50], full opacity.
    expect(shown).toContain('isSelected ? 1.0000 : 1.0000');
    expect(shaderFor(0)).toContain('if (!isSelected) { discard; }');
    // Empty selection: all grey vs. all hidden.
    const emptyFor = (v: number) => getPointsShader({
      theme: 'dark',
      ...getCentroidShaderParams({}, {
        obsColorEncoding: 'cellSetSelection', spatialLayerOpacityUnselected: v,
      }),
      obsSetRules: [],
    });
    expect(emptyFor(0.25)).not.toContain('discard');
    expect(emptyFor(0)).toBe('void main() { discard; }');
  });
});

describe('resolveViewerDimensions', () => {
  const um: NgDimensions = { x: [1e-6, 'm'], y: [1e-6, 'm'], z: [1e-6, 'm'] };
  const nm: NgDimensions = { x: [1e-9, 'm'], y: [1e-9, 'm'], z: [1e-9, 'm'] };

  it('uses the first annotation source that declares outputDimensions', () => {
    expect(resolveViewerDimensions([
      { name: 'obsPoints-A', neuroglancerOptions: {} },
      { name: 'obsLocations-B-C', neuroglancerOptions: { transform: { outputDimensions: um } } },
      { name: 'obsPoints-D', neuroglancerOptions: { transform: { outputDimensions: nm } } },
    ])).toEqual(um);
  });

  it('prefers a valid override and falls back to the default', () => {
    const sources = [{ name: 'obsPoints-A', neuroglancerOptions: { transform: { outputDimensions: um } } }];
    expect(resolveViewerDimensions(sources, nm)).toEqual(nm);
    expect(resolveViewerDimensions([], null)).toEqual(DEFAULT_NG_DIMENSIONS);
  });
});

describe('sanitizeNgCameraState', () => {
  it('keeps valid fields as-is', () => {
    const cam = {
      position: [1, 2, 3],
      projectionOrientation: [0.1, 0.2, 0.3, 0.9],
      projectionScale: 2700000,
    };
    expect(sanitizeNgCameraState(cam)).toEqual(cam);
  });

  it('replaces invalid orientation/scales with defaults and drops invalid position', () => {
    expect(sanitizeNgCameraState({
      position: [],
      projectionOrientation: [],
      projectionScale: -1,
      crossSectionScale: Number.NaN,
    })).toEqual({
      projectionOrientation: DEFAULT_NG_PROPS.projectionOrientation,
      projectionScale: DEFAULT_NG_PROPS.projectionScale,
      crossSectionScale: DEFAULT_NG_PROPS.crossSectionScale,
    });
  });

  it('uses caller-provided fallbacks', () => {
    expect(sanitizeNgCameraState(
      { projectionOrientation: [0, 0, 0, 0] },
      { projectionOrientation: [1, 0, 0, 0] },
    )).toEqual({ projectionOrientation: [1, 0, 0, 0] });
  });

  it('returns {} for missing input and skips undefined values', () => {
    expect(sanitizeNgCameraState(undefined)).toEqual({});
    expect(sanitizeNgCameraState({ foo: undefined })).toEqual({});
  });
});
describe('getNgVolumeRendering', () => {
  it('maps the volumetric rendering algorithm in 3D mode', () => {
    expect(getNgVolumeRendering('3D', 'maximumIntensityProjection')).toBe('max');
    expect(getNgVolumeRendering('3D', 'additive')).toBe('on');
  });
  it('gives no volume rendering otherwise', () => {
    expect(getNgVolumeRendering('2D', 'maximumIntensityProjection')).toBeUndefined();
    expect(getNgVolumeRendering('3D', null)).toBeUndefined();
    expect(getNgVolumeRendering(null, null)).toBeUndefined();
  });
});

describe('toNgImageChannelLayer', () => {
  const base = { name: 'img', url: 'https://example.com/a.zarr', channelIndex: 0 };
  it('sets the volume rendering mode and additive blending', () => {
    const layer = toNgImageChannelLayer({ ...base, volumeRendering: 'max' });
    expect(layer.volumeRendering).toBe('max');
    expect(layer.blend).toBe('additive');
    expect(toNgImageChannelLayer(base).volumeRendering).toBeUndefined();
  });
  it('applies the opacity also in volume rendering', () => {
    const layer = toNgImageChannelLayer({ ...base, opacity: 0.5 });
    expect(layer.opacity).toBe(0.5);
    expect(layer.shaderControls).toMatchObject({ volumeOpacity: 0.5 });
  });
  it('enables the zero-transparent shader branch', () => {
    expect(toNgImageChannelLayer({ ...base, zeroTransparent: true }).shader).toMatch(/^#define ZERO_TRANSPARENT\n/);
    expect(toNgImageChannelLayer(base).shader).not.toContain('#define ZERO_TRANSPARENT');
  });
});

// Minimal stand-in for an ImageWrapper of an OME-Zarr image.
function fakeImageWrapper({
  type = 'ome-zarr', metadata = {}, labels = ['z', 'y', 'x'], shape = [10, 20, 30],
}: {
  type?: ImageType | Error;
  metadata?: unknown;
  labels?: string[];
  shape?: number[];
} = {}): NgImageWrapper {
  return {
    getType: () => {
      if (type instanceof Error) throw type;
      return type;
    },
    getChannelIndex: () => 0,
    vivLoader: { metadata, data: [{ labels, shape }] },
  };
}

describe('isNgReadableImage', () => {
  const url = 'https://example.com/image.ome.zarr';
  it('accepts OME-Zarr images with a supported (or no) OME-NGFF version', () => {
    expect(isNgReadableImage(fakeImageWrapper({ metadata: { multiscales: [{ version: '0.4' }] } }), url)).toBe(true);
    expect(isNgReadableImage(fakeImageWrapper({ metadata: { version: '0.5', multiscales: [{}] } }), url)).toBe(true);
    const unversioned = fakeImageWrapper({ metadata: { multiscales: [{}] } });
    expect(isNgReadableImage(unversioned, url)).toBe(true);
  });
  it('rejects other formats, zipped stores and unsupported versions', () => {
    expect(isNgReadableImage(fakeImageWrapper({ type: 'ome-tiff' }), url)).toBe(false);
    const unknown = fakeImageWrapper({ type: new Error('Unknown image type.') });
    expect(isNgReadableImage(unknown, url)).toBe(false);
    expect(isNgReadableImage(fakeImageWrapper(), 'https://example.com/image.ome.zarr.zip')).toBe(false);
    expect(isNgReadableImage(fakeImageWrapper({ metadata: { version: '0.5-dev-spatialdata' } }), url)).toBe(false);
    expect(isNgReadableImage(undefined, url)).toBe(false);
  });
});

describe('hasNgChannelAxis', () => {
  it('detects a c axis', () => {
    expect(hasNgChannelAxis(fakeImageWrapper({ labels: ['c', 'z', 'y', 'x'] }))).toBe(true);
    expect(hasNgChannelAxis(fakeImageWrapper())).toBe(false);
  });
});

describe('getNgInfoFromImageWrapper', () => {
  // OME-NGFF metadata of every version is normalized to the v0.6 shape when it is loaded.
  const scale = { type: 'scale', scale: [1, 5.24, 4, 0.004] };
  const translation = { type: 'translation', translation: [0, 2.62, 2, 0.002] };
  it.each([
    ['scale', scale],
    ['sequence', { type: 'sequence', transformations: [scale, translation] }],
  ])('converts the first scale to x, y, z sizes and nm resolutions (%s)', (_type, transformation) => {
    const info = getNgInfoFromImageWrapper(fakeImageWrapper({
      labels: ['c', 'z', 'y', 'x'],
      shape: [2, 6368, 1600, 12000],
      metadata: {
        multiscales: [{
          coordinateSystems: [{
            name: 'czyx',
            axes: [
              { name: 'c', type: 'channel' },
              { name: 'z', type: 'space', unit: 'nanometer' },
              { name: 'y', type: 'space', unit: 'nanometer' },
              { name: 'x', type: 'space', unit: 'micrometer' },
            ],
          }],
          datasets: [{
            path: 's0',
            coordinateTransformations: [
              { ...transformation, input: { path: 's0' }, output: { name: 'czyx' } },
            ],
          }],
        }],
      },
    }));
    expect(info?.scales?.[0].size).toEqual([12000, 1600, 6368]);
    expect(info?.scales?.[0].resolution).toEqual([4, 4, 5.24]);
  });
  it('uses resolution 1 without OME axes, and null without data', () => {
    const info = getNgInfoFromImageWrapper(fakeImageWrapper());
    expect(info?.scales?.[0].resolution).toEqual([1, 1, 1]);
    expect(getNgInfoFromImageWrapper(undefined)).toBeNull();
  });
});
