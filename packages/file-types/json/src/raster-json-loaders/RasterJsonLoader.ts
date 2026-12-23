import { viv } from '@vitessce/gl';
import { log } from '@vitessce/globals';
import {
  initializeRasterLayersAndChannels,
  loadOmeZarr,
  guessTileSize,
  ZarritaPixelSource,
} from '@vitessce/spatial-utils';
import { headersToRecord } from '@vitessce/utils';
import type { LoaderParams, QueryClientLike } from '@vitessce/types';
import { open as zarrOpen } from 'zarrita';
import { zarrOpenRoot } from '@vitessce/zarr-utils';
import { rasterJsonSchema as rasterSchema, z } from '@vitessce/schemas';
import JsonLoader from '../json-loaders/JsonLoader.js';
import type JsonSource from '../JsonSource.js';

type RasterImage = z.input<typeof rasterSchema>['images'][number];

// The part of the OME-NGFF omero metadata that names the image and its channels.
const omeroSchema = z.object({
  name: z.string().optional(),
  channels: z.array(z.object({
    // SpatialData writes integer labels, which are named as in ImageWrapper.
    label: z.union([
      z.string(),
      z.number().transform(label => `Channel ${label}`),
    ]).optional(),
  })),
});

type VivLabels = ConstructorParameters<typeof ZarritaPixelSource>[1];

export type AutoImages = Awaited<ReturnType<typeof initializeRasterLayersAndChannels>>;

/**
 * Whether the dimension labels end with y and x, as Viv requires.
 * @param labels The dimension labels.
 */
function isVivLabels(labels: string[]): labels is VivLabels {
  return labels.at(-2) === 'y' && labels.at(-1) === 'x';
}

async function initLoader(imageData: RasterImage, queryClient: QueryClientLike | undefined) {
  try {
    const {
      type, url, metadata, requestInit,
    } = imageData;

    switch (type) {
      case 'zarr': {
        // Bioformats-Zarr case
        const { dimensions = [], isPyramid, transform } = metadata || {};
        const labels = dimensions.map(d => d.field);
        if (!isVivLabels(labels)) {
          throw new Error(`The last two dimensions of a zarr image must be y and x, but they are: ${labels.join(', ')}`);
        }
        let source;
        const root = await zarrOpenRoot(url, null, { requestInit });

        if (isPyramid) {
          const metadataUrl = `${url}${url.slice(-1) === '/' ? '' : '/'}.zmetadata`;
          const response = await fetch(metadataUrl);
          if (!response.ok) throw new Error(`Failed to fetch metadata: ${response.status}`);

          const { metadata: zarrMetadata }: { metadata: Record<string, unknown> } = (
            await response.json()
          );
          const paths = Object.keys(zarrMetadata)
            .filter(metaKey => metaKey.includes('.zarray'))
            .map(arrMetaKeys => arrMetaKeys.slice(0, -7));
          const data = await Promise.all(
            paths.map(path => zarrOpen(root.resolve(path), { kind: 'array' })),
          );
          const tileSize = guessTileSize(data[0]);
          source = data.map(d => new ZarritaPixelSource(d, labels, tileSize));
        } else {
          const data = await zarrOpen(root, { kind: 'array' });
          source = new ZarritaPixelSource(data, labels, guessTileSize(data));
        }

        return {
          data: source,
          metadata: { dimensions, transform },
          channels: (dimensions.find(d => d.field === 'channel') || dimensions[0]).values,
        };
      }

      case 'ome-tiff': {
        let offsets: number[] | undefined;
        // Fetch offsets for ome-tiff if needed.
        if (metadata?.omeTiffOffsetsUrl) {
          try {
            const res = await fetch(metadata.omeTiffOffsetsUrl, requestInit || {});
            if (!res.ok) throw new Error(`Offsets not found: ${res.status} from ${res.url}`);
            offsets = await res.json();
          } catch (err) {
            log.error('Error loading OME-TIFF offsets:', err);
            throw err;
          }
        }
        const loader = await viv.loadOmeTiff(url, {
          offsets,
          headers: headersToRecord(requestInit?.headers),
        });
        const { Pixels: { Channels } } = loader.metadata;
        const channels = Channels.map((channel, i) => channel.Name || `Channel ${i}`);
        return { ...loader, channels };
      }

      case 'ome-zarr': {
        // OME-NGFF case
        // Reference: https://github.com/vitessce/vitessce-python/issues/242#issuecomment-1517930964
        const root = await zarrOpenRoot(url, null, { requestInit, queryClient });
        const loader = await loadOmeZarr(root);
        // `omero` is optional in OME-NGFF: without it, one channel per index
        // of the c axis (or a single channel).
        const { labels, shape } = loader.data[0];
        const numChannels = labels.includes('c') ? shape[labels.indexOf('c')] : 1;
        const omero = omeroSchema.optional().parse(loader.metadata.omero);
        const channels = omero?.channels.map(c => c.label)
          ?? Array.from({ length: numChannels }, () => undefined);
        return {
          name: omero?.name || 'Image',
          channels: channels.map((label, i) => label || `Channel ${i}`),
          ...loader,
        };
      }

      default: {
        const errorMessage = `Image type (${type}) is not supported`;
        log.error(errorMessage);
        throw new Error(errorMessage);
      }
    }
  } catch (error) {
    log.error('Error in initLoader:', error);
    throw error;
  }
}

/**
 * The base class of the raster.json loaders, which differ in the layers they keep.
 */
export default class RasterLoader extends JsonLoader<typeof rasterSchema> {
  schema = rasterSchema;

  autoImageCache: Promise<AutoImages> | undefined;

  queryClient: QueryClientLike | undefined;

  constructor(dataSource: JsonSource, params: LoaderParams) {
    const { queryClient } = dataSource;
    const { url, options } = params;
    if (!url && options) {
      // eslint-disable-next-line no-param-reassign
      dataSource.url = URL.createObjectURL(new Blob([JSON.stringify(options)]));
    }
    super(dataSource, params);
    this.queryClient = queryClient;
  }

  /**
   * Load every image of the raster.json file.
   * @returns The image layer coordination values, the loaders and metadata
   * of each image, and the image name and URL tuples.
   */
  async loadRaster() {
    const { data: raster } = await this.getSourceData();
    const { images, renderLayers, usePhysicalSizeScaling = false } = raster;

    // Get image name and URL tuples.
    const urls = images
      .filter(image => !image.url.includes('zarr'))
      .map(image => ({ url: image.url, name: image.name }));

    // Add a loaderCreator function for each image layer.
    const imagesWithLoaderCreators = images.map(image => ({
      ...image,
      loaderCreator: async () => initLoader(image, this.queryClient),
    }));

    // TODO: use options for initial selection of channels
    // which omit domain/slider ranges.
    if (!this.autoImageCache) {
      this.autoImageCache = initializeRasterLayersAndChannels(
        imagesWithLoaderCreators,
        renderLayers ?? null,
        usePhysicalSizeScaling,
      );
    }

    const [autoImageLayers, loaders, meta] = await this.autoImageCache;
    return {
      autoImageLayers, loaders, meta, urls,
    };
  }
}
