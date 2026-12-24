import {
  initializeRasterLayersAndChannels,
  coordinateTransformationsToMatrix,
  getNgffAxes,
  hexToRgb,
  normalizeCoordinateTransformations,
  loadOmeZarr,
} from '@vitessce/spatial-utils';
import {
  ImageWrapper,
} from '@vitessce/image-utils';
import {
  LoaderResult,
  AbstractTwoStepLoader,
} from '@vitessce/abstract';
import { CoordinationLevel as CL } from '@vitessce/config';
import type { ZarrDataSource } from '@vitessce/zarr';
import type { z, imageOmeZarrSchema } from '@vitessce/schemas';
import type { ImageData, ImageOptions } from '@vitessce/types';
import type { AsyncReadable, Location } from 'zarrita';
import {
  checkOptional, isAxisList, isDatasetList, isRecord, isTransformationList,
} from '../utils.js';

type AutoImages = Awaited<ReturnType<typeof initializeRasterLayersAndChannels>>;

export type OmeZarrImageData = ImageData & {
  image: {
    instance: ImageWrapper;
    loaders: AutoImages[1];
    meta: AutoImages[2];
    storeUrl: string | undefined;
  };
};

type ChannelObject = {
  selection: Record<string, number>;
  slider: number[];
  color: number[];
};

/**
 * Load an OME-Zarr image as image data.
 * @param storeRoot The location of the OME-Zarr image.
 * @param options The options of the file definition.
 * @param fileCoordinationValues The coordination values of the file definition.
 * @param storeUrl The URL of the OME-Zarr store, for views that read it directly (Neuroglancer).
 */
export async function loadOmeZarrImage(
  storeRoot: Location<AsyncReadable>,
  options: ImageOptions | undefined,
  fileCoordinationValues: Record<string, unknown> | undefined,
  storeUrl: string | undefined,
): Promise<LoaderResult<OmeZarrImageData>> {
  // const zattrs = await this.dataSource.getJson('.zattrs', storeRoot);
  const coordinateTransformationsFromOptions = options?.coordinateTransformations;

  const loader = await loadOmeZarr(storeRoot);
  const imageWrapper = new ImageWrapper(loader, options ?? {});

  const { data } = loader;
  // The wrapper's metadata: OME-NGFF images without `omero` metadata
  // have default channel metadata added.
  const metadata: Record<string, unknown> = {
    ...loader.metadata, ...imageWrapper.vivLoader.metadata,
  };
  const {
    omero,
    multiscales,
    channels_metadata: spatialDataChannels,
    'image-label': imageLabel,
    spatialdata_attrs: spatialDataAttrs,
  } = metadata;

  // `spatialdata_attrs` at the root marks a SpatialData element zarr.
  const isSpatialDataElement = !!spatialDataChannels
    || !!imageLabel
    || !!spatialDataAttrs;
  // Treat a SpatialData element with no channel metadata of any kind
  // as a labels element. Newer SpatialData labels (v0.5) omit
  // `image-label` entirely and carry only `spatialdata_attrs` + `multiscales`.
  const isLabels = !!imageLabel
    || (isSpatialDataElement && !omero && !spatialDataChannels);

  const firstMultiscales: unknown = Array.isArray(multiscales) ? multiscales[0] : undefined;
  if (!isRecord(firstMultiscales)) {
    throw new Error('Multiscales array must exist and have at least one element');
  }

  const datasets = checkOptional(firstMultiscales.datasets, isDatasetList, 'multiscales datasets to be an array');
  const coordinateTransformationsFromFile = checkOptional(
    firstMultiscales.coordinateTransformations, isTransformationList,
    'multiscales coordinateTransformations to be an array of transformations',
  );
  const { name: imageName } = firstMultiscales;

  // Axes in v0.4 format.
  const axes = getNgffAxes(checkOptional(firstMultiscales.axes, isAxisList, 'multiscales axes to be an array'));

  // SpatialData uses the new coordinateTransformations spec.
  // Reference: https://github.com/ome/ngff/pull/138

  // This new spec is very flexible, so here we will attepmpt to convert it back to the old spec.
  const normCoordinateTransformationsFromFile = normalizeCoordinateTransformations(
    coordinateTransformationsFromFile, datasets,
  );

  const transformMatrixFromOptions = coordinateTransformationsToMatrix(
    coordinateTransformationsFromOptions, axes,
  );
  const transformMatrixFromFile = coordinateTransformationsToMatrix(
    normCoordinateTransformationsFromFile, axes,
  );

  const transformMatrix = transformMatrixFromFile.multiplyLeft(transformMatrixFromOptions);

  const filterSelection = (sel: Record<string, number>) => {
    // Remove selection keys for which there is no dimension.
    if (data.length > 0) {
      const nextSel: Record<string, number> = {};
      // eslint-disable-next-line prefer-destructuring
      const labels = data[0].labels;
      Object.keys(sel).forEach((key) => {
        if (labels.includes(key)) {
          nextSel[key] = sel[key];
        }
      });
      return nextSel;
    }
    return sel;
  };

  let channelObjects: ChannelObject[];
  let channelLabels: unknown[] = [];
  let initialTargetT = 0;
  let initialTargetZ = 0;
  if (isLabels) {
    channelObjects = [{
      selection: filterSelection({ z: initialTargetZ, t: initialTargetT, c: 0 }),
      slider: [0, 255],
      color: [255, 255, 255],
    }];
    channelLabels = ['labels'];
  } else if (spatialDataChannels) {
    // TODO: Consider removing support for `channels_metadata` once OME-NGFF loosens
    // requirements for channel metadata fields such as `window` and `color`.
    // (Unclear if we will need to keep this around for backwards compatibility with
    // those SpatialData objects generated in the meantime though.)
    // References:
    // - https://github.com/ome/ngff/issues/192
    // - https://github.com/ome/ome-zarr-py/pull/261
    const channels: unknown = isRecord(spatialDataChannels)
      ? spatialDataChannels.channels
      : undefined;
    if (!Array.isArray(channels)) {
      throw new Error('Expected channels_metadata.channels to be an array.');
    }
    channelObjects = channels.map((channel, i) => ({
      selection: filterSelection({ z: initialTargetZ, t: initialTargetT, c: i }),
      slider: [0, 255],
      color: [255, 255, 255],
    }));
    channelLabels = channels.map((c: unknown) => (isRecord(c) ? c.label : undefined));
  } else {
    const channels: unknown = isRecord(omero) ? omero.channels : undefined;
    if (!isRecord(omero) || !Array.isArray(channels)) {
      throw new Error('Expected omero.channels to be an array.');
    }
    const { rdefs } = omero;
    if (isRecord(rdefs) && typeof rdefs.defaultT === 'number') {
      initialTargetT = rdefs.defaultT;
    }
    if (isRecord(rdefs) && typeof rdefs.defaultZ === 'number') {
      initialTargetZ = rdefs.defaultZ;
    }
    channelObjects = channels.map((channel: unknown, i) => {
      const window = isRecord(channel) ? channel.window : undefined;
      const color = isRecord(channel) ? channel.color : undefined;
      return {
        selection: filterSelection({ z: initialTargetZ, t: initialTargetT, c: i }),
        slider: (isRecord(window) && typeof window.start === 'number' && typeof window.end === 'number')
          ? [window.start, window.end]
          : [0, 255],
        color: typeof color === 'string' ? hexToRgb(color) : [255, 255, 255],
      };
    });
    channelLabels = channels.map((c: unknown) => (isRecord(c) ? c.label : undefined));
  }

  const imagesWithLoaderCreators = [
    {
      name: typeof imageName === 'string' && imageName ? imageName : 'Image',
      channels: channelObjects,
      ...(transformMatrix ? {
        metadata: {
          transform: {
            matrix: transformMatrix,
          },
        },
      } : {}),
      loaderCreator: async () => ({ ...loader, channels: channelLabels }),
    },
  ];

  // TODO: use options for initial selection of channels
  // which omit domain/slider ranges.
  const [
    autoImageLayers, imageLayerLoaders, imageLayerMeta,
  ] = await initializeRasterLayersAndChannels(
    imagesWithLoaderCreators, null, false,
  );

  const channelObjects2 = imageWrapper.getChannelObjects();
  const channelCoordination = channelObjects2.slice(0, 5).map((channelObj, i) => ({
    spatialTargetC: i,
    spatialChannelColor: (channelObj.defaultColor || channelObj.autoDefaultColor)?.slice(0, 3),
    spatialChannelVisible: true,
    spatialChannelOpacity: 1.0,
    spatialChannelWindow: channelObj.defaultWindow || null,
  }));

  const coordinationValues = {
    // Old
    spatialImageLayer: autoImageLayers,
    // New
    spatialTargetZ: imageWrapper.getDefaultTargetZ(),
    spatialTargetT: imageWrapper.getDefaultTargetT(),
    imageLayer: CL([
      {
        fileUid: fileCoordinationValues?.fileUid || null,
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
        // Not returned as the LoaderResult url, which is offered as a download.
        storeUrl,
      },
      featureIndex: imageWrapper.getChannelNames(),
    },
    null,
    coordinationValues,
  );
}

export default class OmeZarrLoader extends AbstractTwoStepLoader<ZarrDataSource> {
  declare options: z.infer<typeof imageOmeZarrSchema> | undefined;

  async load(): Promise<LoaderResult<OmeZarrImageData>> {
    return loadOmeZarrImage(
      this.dataSource.storeRoot, this.options, this.coordinationValues, this.url,
    );
  }
}
