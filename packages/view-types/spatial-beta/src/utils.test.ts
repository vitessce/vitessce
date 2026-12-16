import { describe, it, expect } from 'vitest';
import { Matrix4 } from 'math.gl';
import { viv, withTransparentColor } from '@vitessce/gl';
import { getPhysicalSizeScalingMatrix } from '@vitessce/spatial-utils';
import type { RasterSource } from '@vitessce/spatial-utils';
import {
  getVolumeModelMatrix, isLayerVisible, getLayerLoaderTuple, getInitialSpatialTargets,
  getVivLayerExtensions, getHoverData,
} from './utils.js';

/**
 * Stand-in for a viv PixelSource. Only `meta.physicalSizes` is read.
 */
function fakeSource(x: number, y: number, z: number, unit = 'µm') {
  return {
    meta: {
      physicalSizes: {
        x: { size: x, unit },
        y: { size: y, unit },
        z: { size: z, unit },
      },
    },
  };
}

/**
 * Reproduce what viv's XR3DLayer vertex shader does with the matrices it is
 * given: `model * scale`, where `scale` is derived internally by VolumeLayer from
 * the same physicalSizes metadata. Returns the rendered extent of the volume.
 */
function renderedExtent(source: Pick<RasterSource, 'meta'>, modelMatrix: number[], shape: number[]) {
  const vivScale = getPhysicalSizeScalingMatrix(source);
  return new Matrix4(modelMatrix)
    .multiplyRight(vivScale)
    .transformPoint(shape);
}

describe('view-types/spatial-beta/utils', () => {
  describe('getVolumeModelMatrix', () => {
    // HuBMAP 3DIMC dataset HBM459.CGSD.533: 452x514x50 voxels at 1x1x2 um.
    const anisotropicZ = fakeSource(1, 1, 2);
    const shape = [452, 514, 50];
    // ImageWrapper.getModelMatrix() scales into absolute micrometers.
    const physicalModelMatrix = new Matrix4().scale([1, 1, 2]);

    it('renders the true physical extent instead of squaring the anisotropy', () => {
      const volumeModelMatrix = getVolumeModelMatrix(
        anisotropicZ, physicalModelMatrix,
      );
      expect(
        renderedExtent(anisotropicZ, volumeModelMatrix, shape),
      ).toEqual([452, 514, 100]);
    });

    it('regression: passing the physical model matrix straight through doubles z', () => {
      // This is what the beta spatial view did before the fix.
      expect(
        renderedExtent(anisotropicZ, physicalModelMatrix, shape),
      ).toEqual([452, 514, 200]);
    });

    it('is not z-specific', () => {
      // Same dataset, anisotropic in x instead.
      const anisotropicX = fakeSource(2, 1, 1);
      const modelMatrix = new Matrix4().scale([2, 1, 1]);
      const volumeModelMatrix = getVolumeModelMatrix(anisotropicX, modelMatrix);
      expect(
        renderedExtent(anisotropicX, volumeModelMatrix, shape),
      ).toEqual([904, 514, 50]);
    });

    it('is a no-op for isotropic voxels', () => {
      const isotropic = fakeSource(0.5, 0.5, 0.5);
      const modelMatrix = new Matrix4().scale([0.5, 0.5, 0.5]);
      // viv normalizes by the minimum, so its matrix is already the identity.
      expect(
        getVolumeModelMatrix(isotropic, modelMatrix),
      ).toEqual(modelMatrix);
    });

    it('accepts a PixelSource array and uses the full-resolution level', () => {
      const volumeModelMatrix = getVolumeModelMatrix(
        [anisotropicZ, anisotropicZ], physicalModelMatrix,
      );
      expect(
        renderedExtent(anisotropicZ, volumeModelMatrix, shape),
      ).toEqual([452, 514, 100]);
    });

    it('falls back to the identity when there is no model matrix', () => {
      // Missing physicalSizes: viv's matrix is the identity, so is ours.
      const noPhysicalSizes = { meta: {} };
      expect(
        getVolumeModelMatrix(noPhysicalSizes, undefined),
      ).toEqual(new Matrix4().identity());
    });
  });

  describe('isLayerVisible', () => {
    it('is visible when explicitly true', () => {
      expect(isLayerVisible(true)).toBe(true);
    });

    it('is hidden when explicitly false', () => {
      expect(isLayerVisible(false)).toBe(false);
    });

    it('is visible when unset, matching the layer controller default', () => {
      // ImageLayerController treats a non-boolean spatialLayerVisible as visible, so a layer
      // whose config omits it must not be skipped in 3D.
      expect(isLayerVisible(undefined)).toBe(true);
      expect(isLayerVisible(null)).toBe(true);
    });
  });

  describe('getLayerLoaderTuple', () => {
    it('wraps a single non-array loader in a new array whose contents are stable across calls', () => {
      // Regression test: getLayerLoaderTuple used to build a brand-new
      // wrapper array on every call even when the underlying loader was
      // unchanged (Array.isArray(loader) ? loader : [loader]).
      // A fresh wrapper array every render made viv re-run its full
      // volume-processing pipeline on every camera-driven re-render, not
      // just on real data changes. Callers now cache and compare via
      // isEqual(), so the contents (not the reference) must be stable.
      const data = { foo: 'bar' };
      const [, loaderA] = getLayerLoaderTuple(data, true);
      const [, loaderB] = getLayerLoaderTuple(data, true);
      expect(loaderA).toEqual(loaderB);
      expect(loaderA).toEqual([data]);
    });

    it('returns VolumeLayer with the raw array unwrapped for 3D multi-source data', () => {
      const data = [{ a: 1 }, { b: 2 }];
      const [Layer, loader] = getLayerLoaderTuple(data, true);
      expect(Layer).toBe(viv.VolumeLayer);
      expect(loader).toBe(data);
    });

    it('returns MultiscaleImageLayer for non-3D multi-source data', () => {
      const data = [{ a: 1 }, { b: 2 }];
      const [Layer] = getLayerLoaderTuple(data, false);
      expect(Layer).toBe(viv.MultiscaleImageLayer);
    });

    it('returns ImageLayer for non-3D single-source data', () => {
      const data = [{ a: 1 }];
      const [Layer, loader] = getLayerLoaderTuple(data, false);
      expect(Layer).toBe(viv.ImageLayer);
      expect(loader).toBe(data[0]);
    });
  });

  describe('getInitialSpatialTargets', () => {
    // A 100 x 100 x 10 image in a 100 x 100 view.
    const images = {
      layer: {
        image: {
          instance: {
            getData: () => [{ labels: ['t', 'c', 'z', 'y', 'x'], shape: [1, 1, 10, 100, 100] }],
            getModelMatrix: () => new Matrix4().identity(),
          },
        },
      },
    };

    it.each([
      [false, 0.1],
      [true, 1.5],
    ])('applies the zoom backoff once (3D: %s)', (is3dMode, zoomBackoff) => {
      const { initialZoom } = getInitialSpatialTargets({
        width: 100, height: 100, images, is3dMode, isReady: true,
      });
      expect(initialZoom).toBeCloseTo(-zoomBackoff);
    });
  });

  describe('getVivLayerExtensions', () => {
    const MIP = 'maximumIntensityProjection';
    const MINIP = 'minimumIntensityProjection';

    it('uses the transparent-color projections in 3D when zero is transparent', () => {
      const [mip] = getVivLayerExtensions(true, null, MIP, true);
      const [minip] = getVivLayerExtensions(true, null, MINIP, true);
      const { ColorPalette3DExtensions } = viv;
      expect(mip.constructor).toBe(
        withTransparentColor(ColorPalette3DExtensions.MaximumIntensityProjectionExtension),
      );
      expect(minip.constructor).toBe(
        withTransparentColor(ColorPalette3DExtensions.MinimumIntensityProjectionExtension),
      );
      expect(mip).toBeInstanceOf(ColorPalette3DExtensions.MaximumIntensityProjectionExtension);
      // The shader code still starts from viv's projection.
      const { MaximumIntensityProjectionExtension } = viv.ColorPalette3DExtensions;
      const vivMip = new MaximumIntensityProjectionExtension(undefined);
      /* eslint-disable no-underscore-dangle */
      expect(mip.rendering?._RENDER).toBe(vivMip.rendering._RENDER);
      expect(mip.rendering?._AFTER_RENDER.startsWith(vivMip.rendering._AFTER_RENDER)).toBe(true);
      expect(mip.rendering?._AFTER_RENDER).toContain('color.a = 0.0;');
      /* eslint-enable no-underscore-dangle */
    });

    it('returns extensions that deck.gl considers equal across renders', () => {
      // A new class per call would make deck.gl rebuild the layer's shaders.
      const [first] = getVivLayerExtensions(true, null, MIP, true);
      const [second] = getVivLayerExtensions(true, null, MIP, true);
      expect(first).not.toBe(second);
      expect(first.constructor).toBe(second.constructor);
      expect(first.equals(second)).toBe(true);
    });

    it('keeps viv\'s extensions when zero is not transparent', () => {
      const [mip] = getVivLayerExtensions(true, null, MIP, false);
      expect(mip.constructor)
        .toBe(viv.ColorPalette3DExtensions.MaximumIntensityProjectionExtension);
    });

    it('does not change additive or colormapped volumes, or 2D layers', () => {
      expect(getVivLayerExtensions(true, null, 'additive', true)[0].constructor)
        .toBe(viv.ColorPalette3DExtensions.AdditiveBlendExtension);
      expect(getVivLayerExtensions(true, 'viridis', MIP, true)[0].constructor)
        .toBe(viv.AdditiveColormap3DExtensions.MaximumIntensityProjectionExtension);
      expect(getVivLayerExtensions(false, null, MIP, true)[0].constructor)
        .toBe(viv.ColorPaletteExtension);
    });

    it('declares and sets the transparentColor uniform', () => {
      const [mip] = getVivLayerExtensions(true, null, MIP, true);
      const shaderProps: unknown[] = [];
      // deck.gl calls extension methods with the layer as `this`.
      const layer = {
        props: {
          colors: [[255, 0, 0]],
          channelsVisible: [true],
          selections: [{}],
          transparentColor: [0, 0, 255],
        },
        state: { model: { shaderInputs: { setProps: (p: unknown) => shaderProps.push(p) } } },
        getNumChannels: () => 1,
        getNumPlanes: () => 1,
      };
      // The test layer only has the members that the extension reads.
      const callWithLayer = <A extends unknown[], R>(
        method: (...args: A) => R, ...args: A
      ): R => Reflect.apply(method, layer, args);
      const { modules } = callWithLayer(mip.getShaders, mip);
      const module = modules.find((m: { name: string }) => m.name === 'transparentColor3D');
      expect(module.uniformTypes).toEqual({ transparentColor: 'vec3<f32>' });
      expect(module.fs).toContain('vec3 transparentColor;');
      callWithLayer(mip.draw, {}, mip);
      expect(shaderProps.at(-1)).toEqual({
        transparentColor3D: { transparentColor: [0, 0, 1] },
      });
    });
  });
});

describe('getHoverData', () => {
  it('returns the first polygon, spot, or point (index 0)', () => {
    expect(getHoverData({ index: 0 }, 'segmentation-polygon')).toEqual([0]);
    expect(getHoverData({ index: 0 }, 'spot')).toBe(0);
    expect(getHoverData({ index: 0 }, 'point')).toBe(0);
  });

  it('returns null when no object is picked', () => {
    expect(getHoverData({ index: -1 }, 'segmentation-polygon')).toBeNull();
    expect(getHoverData({ index: -1 }, 'spot')).toBeNull();
  });

  it('returns the first point of a tile of a tiled points layer', () => {
    const tile = {
      content: {
        src: {
          x: new Float32Array([5, 6]),
          y: new Float32Array([7, 8]),
          featureIndices: new Uint32Array([2, 3]),
        },
      },
      bbox: {
        left: 0, top: 0, right: 10, bottom: 10,
      },
      index: { z: 0 },
    };
    const hoverInfo = {
      index: 0, coordinate: [5, 7], sourceLayer: { id: 'Tiled-points' }, tile,
    };
    expect(getHoverData(hoverInfo, 'point')).toEqual({
      pointIndex: 0, x: 5, y: 7, featureIndex: 2,
    });
    expect(getHoverData({ ...hoverInfo, index: -1 }, 'point')).toBeNull();
  });

  it('returns the pixel values of each channel of a tiled image layer', () => {
    const tile = {
      // Two channels of a 2x2 tile.
      content: { data: [new Uint8Array([1, 2, 3, 4]), new Uint8Array([5, 6, 7, 8])], width: 2 },
      bbox: {
        left: 10, top: 20, right: 12, bottom: 22,
      },
      index: { z: 0 },
    };
    const hoverInfo = {
      index: -1, coordinate: [11.5, 21.5], sourceLayer: { id: 'Tiled-image' }, tile,
    };
    expect(getHoverData(hoverInfo, 'image')).toEqual([4, 8]);
  });
});
