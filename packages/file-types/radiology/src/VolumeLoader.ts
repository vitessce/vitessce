import { AbstractTwoStepLoader, LoaderResult } from '@vitessce/abstract';
import { ImageWrapper } from '@vitessce/image-utils';
import { CoordinationLevel as CL } from '@vitessce/config';
import { log } from '@vitessce/globals';
import type { ImageOptions, VivLoaderType } from '@vitessce/types';
import {
  type Volume,
  getDisplayGeometry,
  getOutputDtype,
  toNgffMetadata,
  createSliceSource,
} from './volume.js';
import type { RadiologySource } from './RadiologySource.js';

type ImageData = { image: { instance: ImageWrapper }; featureIndex: string[] };

export type VolumeLoaderOptions = ImageOptions & { name?: string };

/**
 * Base loader for radiology volumes. Subclasses read their file format
 * into a Volume; this class turns it into an image for the spatial views.
 */
export abstract class VolumeLoader extends AbstractTwoStepLoader<RadiologySource> {
  declare options: VolumeLoaderOptions | undefined;

  result?: Promise<LoaderResult<ImageData>>;

  abstract loadVolume(): Promise<Volume>;

  async load() {
    if (!this.result) {
      this.result = this.loadVolume().then(volume => this.toLoaderResult({
        ...volume,
        name: this.options?.name ?? volume.name,
      }));
      // Allow a failed load to be retried.
      this.result.catch(() => { this.result = undefined; });
    }
    return this.result;
  }

  toLoaderResult(volume: Volume) {
    const geometry = getDisplayGeometry(volume.affine, [volume.width, volume.height, volume.depth]);
    if (geometry.isOblique) {
      log.warn(`${volume.name} is an oblique acquisition. Its rotation is ignored, so it may not align with other images.`);
    }
    const dtype = getOutputDtype(volume.rawDtype, volume.rawRange, volume.slope, volume.intercept);
    const vivLoader = {
      data: [createSliceSource(volume, geometry, dtype)],
      metadata: toNgffMetadata(volume, geometry),
    } as unknown as VivLoaderType;
    const imageWrapper = new ImageWrapper(vivLoader, this.options ?? {}, 'radiology');

    const coordinationValues = {
      spatialTargetZ: imageWrapper.getDefaultTargetZ(),
      spatialTargetT: imageWrapper.getDefaultTargetT(),
      imageLayer: CL([
        {
          fileUid: this.coordinationValues?.fileUid || null,
          spatialLayerOpacity: 1.0,
          spatialLayerVisible: true,
          photometricInterpretation: imageWrapper.getPhotometricInterpretation(),
          volumetricRenderingAlgorithm: 'maximumIntensityProjection',
          spatialTargetResolution: null,
          imageChannel: CL(imageWrapper.getChannelObjects().map((channel, i) => ({
            spatialTargetC: i,
            spatialChannelColor: channel.defaultColor,
            spatialChannelVisible: true,
            spatialChannelOpacity: 1.0,
            spatialChannelWindow: volume.window,
          }))),
        },
      ]),
    };

    return new LoaderResult<ImageData>(
      {
        image: { instance: imageWrapper },
        featureIndex: imageWrapper.getChannelNames(),
      },
      this.url ? [{ url: this.url, name: volume.name }] : null,
      coordinationValues,
    );
  }
}
