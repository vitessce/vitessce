import {
  initializeRasterLayersAndChannels,
} from '@vitessce/spatial-utils';
import { ImageWrapper } from '@vitessce/image-utils';
import { AbstractTwoStepLoader, LoaderResult } from '@vitessce/abstract';
import type { ImageData } from '@vitessce/types';
import { CoordinationLevel as CL } from '@vitessce/config';
import { getDebugMode, log } from '@vitessce/globals';
import type OmeTiffSource from './OmeTiffSource.js';
import { loadOmeTiff } from './load-ome-tiff.js';
import type { OmeTiffOptions } from './load-ome-tiff.js';

const OFFSETS_DOCS_URL = 'https://vitessce.io/docs/data-troubleshooting/#ome-tiff-offsets';
const PYRAMID_DOCS_URL = 'https://vitessce.io/docs/data-troubleshooting/#multi-resolution-pyramidal-representation';

export type AutoImages = Awaited<ReturnType<typeof initializeRasterLayersAndChannels>>;

type OmeTiffImageData = ImageData & {
  image: {
    instance: ImageWrapper;
    loaders: AutoImages[1];
    meta: AutoImages[2];
  };
};

export default class OmeTiffLoader extends AbstractTwoStepLoader<OmeTiffSource> {
  autoImageCache: Promise<AutoImages> | undefined;

  declare options: OmeTiffOptions | undefined;

  async load(): Promise<LoaderResult<OmeTiffImageData>> {
    const {
      url, loader, offsets, imageName, channels, transformMatrix, usePhysicalSizeScaling,
    } = await loadOmeTiff(this.url, this.options, this.requestInit);
    const imageWrapper = new ImageWrapper(loader, this.options ?? {});

    // Check size of lowest resolution.
    // TODO: does this multiResolutionStats logic still work when image is not pyramidal?
    const multiResolutionStats = imageWrapper.getMultiResolutionStats();
    const lowestResolutionStats = multiResolutionStats.at(-1);
    if (!lowestResolutionStats?.canLoad) {
      throw new Error(`The lowest resolution of this image exceeds texture size limits or the browser max heap size. Please use an image pyramid with lower resolution levels. See documentation at ${PYRAMID_DOCS_URL}`);
    }

    // Check that offsets are provided.
    if (!offsets) {
      // Offsets are missing.
      if (getDebugMode()) {
        throw new Error(`In debug mode, OME-TIFF offsets JSON file is required. See documentation at ${OFFSETS_DOCS_URL}`);
      } else {
        log.error(`OME-TIFF offsets JSON file is missing, which can increase loading times and degrade performance. See documentation at ${OFFSETS_DOCS_URL}`);
      }
    }

    const image = {
      name: imageName,
      url,
      type: 'ome-tiff',
      metadata: {
        transform: {
          matrix: transformMatrix,
        },
      },
    };

    // Get image name and URL tuples.
    const urls = [
      { url, name: image.name },
    ];

    const channelObjects = imageWrapper.getChannelObjects();
    // TODO: Cube has 6 channels and slicing does not show it --  do we need this slice here?
    const channelCoordination = channelObjects.slice(0, 6).map((channelObj, i) => ({
      spatialTargetC: i,
      spatialChannelColor: (channelObj.defaultColor || channelObj.autoDefaultColor)?.slice(0, 3),
      spatialChannelVisible: true,
      spatialChannelOpacity: 1.0,
      spatialChannelWindow: channelObj.defaultWindow || null,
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
      spatialImageLayer: autoImageLayers,
      // New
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
          imageChannel: CL(channelCoordination),
        },
      ]),
    };

    return new LoaderResult(
      {
        image: {
          loaders: imageLayerLoaders, // TODO: replace with imageWrapper
          meta: imageLayerMeta, // TODO: replace with imageWrapper
          instance: imageWrapper, // TODO: make this the root value of LoaderResult.image.
        },
        featureIndex: imageWrapper.getChannelNames(),
      },
      urls,
      coordinationValues,
    );
  }
}
