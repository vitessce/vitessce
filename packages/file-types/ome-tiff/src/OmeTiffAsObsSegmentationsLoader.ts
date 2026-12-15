import { AbstractTwoStepLoader, LoaderResult } from '@vitessce/abstract';
import {
  initializeRasterLayersAndChannels,
} from '@vitessce/spatial-utils';
import {
  ImageWrapper,
} from '@vitessce/image-utils';
import type { ObsSegmentationsBitmask } from '@vitessce/types';
import type { z, obsSegmentationsOmeTiffSchema } from '@vitessce/schemas';
import { CoordinationLevel as CL } from '@vitessce/config';
import type OmeTiffSource from './OmeTiffSource.js';
import { loadOmeTiff } from './load-ome-tiff.js';
import type { AutoImages } from './OmeTiffLoader.js';

type OmeTiffSegmentationsData = ObsSegmentationsBitmask & {
  obsSegmentations: {
    instance: ImageWrapper;
    loaders: AutoImages[1];
    meta: AutoImages[2];
  };
};

export default class OmeTiffAsObsSegmentationsLoader extends AbstractTwoStepLoader<OmeTiffSource> {
  autoImageCache: Promise<AutoImages> | undefined;

  declare options: z.infer<typeof obsSegmentationsOmeTiffSchema> | undefined;

  async load(): Promise<LoaderResult<OmeTiffSegmentationsData>> {
    const {
      url, loader, imageName, channels, transformMatrix, usePhysicalSizeScaling,
    } = await loadOmeTiff(this.url, this.options, this.requestInit);
    const obsTypesFromChannelNames = this.options?.obsTypesFromChannelNames;
    const imageWrapper = new ImageWrapper(loader, this.options ?? {});

    const image = {
      name: imageName,
      url,
      type: 'ome-tiff',
      // This load() method is the same as in ./OmeTiffLoader except we specify isBitmask here:
      metadata: {
        isBitmask: true,
        transform: {
          matrix: transformMatrix,
        },
      },
    };

    // Get image name and URL tuples.
    const urls = [{ url, name: image.name }];

    const channelObjects = imageWrapper.getChannelObjects();
    const channelCoordination = channelObjects.slice(0, 5).map((channelObj, i) => ({
      spatialTargetC: i,
      spatialChannelColor: (channelObj.defaultColor || channelObj.autoDefaultColor)?.slice(0, 3),
      spatialChannelVisible: true,
      spatialChannelOpacity: 1.0,
      spatialChannelWindow: channelObj.defaultWindow || null,
      // featureType: 'feature',
      // featureValueType: 'value',
      obsColorEncoding: 'spatialChannelColor',
      spatialSegmentationFilled: true,
      spatialSegmentationStrokeWidth: 1.0,
      obsHighlight: null,
      featureAggregationStrategy: null,
      ...(obsTypesFromChannelNames ? { obsType: channelObj.name } : {}),
    }));

    // Add a loaderCreator function for each image layer.
    const imagesWithLoaderCreators = [
      {
        ...image,
        loaderCreator: async () => ({ ...loader, channels }),
      },
    ];

    const renderLayers = null;

    // TODO: use options for initial selection of channels
    // which omit domain/slider ranges.
    if (!this.autoImageCache) {
      this.autoImageCache = initializeRasterLayersAndChannels(
        imagesWithLoaderCreators,
        renderLayers,
        usePhysicalSizeScaling,
      );
    }

    const [autoImageLayers, imageLayerLoaders, imageLayerMeta] = await this.autoImageCache;

    const coordinationValues = {
      // Old
      spatialSegmentationLayer: autoImageLayers,
      // New
      spatialTargetZ: imageWrapper.getDefaultTargetZ(),
      spatialTargetT: imageWrapper.getDefaultTargetT(),
      segmentationLayer: CL([
        {
          fileUid: this.coordinationValues?.fileUid || null,
          spatialLayerOpacity: 1.0,
          spatialLayerVisible: true,
          segmentationChannel: CL(channelCoordination),
        },
      ]),
    };

    return new LoaderResult(
      {
        obsSegmentationsType: 'bitmask',
        obsSegmentations: {
          loaders: imageLayerLoaders, // TODO: replace with imageWrapper
          meta: imageLayerMeta, // TODO: replace with imageWrapper
          instance: imageWrapper, // TODO: make this the root value of LoaderResult.image.
        },
      },
      urls,
      coordinationValues,
    );
  }
}
