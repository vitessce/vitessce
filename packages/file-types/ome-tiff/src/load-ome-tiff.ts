import { viv } from '@vitessce/gl';
import { headersToRecord } from '@vitessce/utils';
import { getNgffAxesForTiff, coordinateTransformationsToMatrix } from '@vitessce/spatial-utils';
import type { z, imageOmeTiffSchema } from '@vitessce/schemas';

export type OmeTiffOptions = z.infer<typeof imageOmeTiffSchema>;

/**
 * Fetch the offsets JSON file of an OME-TIFF, if the options name one.
 * @param options The file definition options.
 * @param requestInit The requestInit of the file definition.
 * @returns The IFD offsets, or null without an offsetsUrl.
 */
async function loadOffsets(
  options: OmeTiffOptions | undefined, requestInit: RequestInit | undefined,
): Promise<number[] | null> {
  const offsetsUrl = options?.offsetsUrl;
  if (offsetsUrl) {
    const res = await fetch(offsetsUrl, (requestInit || {}));
    if (res.ok) {
      const offsets: number[] = await res.json();
      return offsets;
    }
    throw new Error(`OME-TIFF offsets JSON file failed to load: ${res.status} from ${res.url}`);
  }
  return null;
}

/**
 * Load an OME-TIFF with Viv, and read the metadata that both
 * the image and the segmentation loaders need.
 * @param url The OME-TIFF URL.
 * @param options The file definition options.
 * @param requestInit The requestInit of the file definition.
 */
export async function loadOmeTiff(
  url: string | undefined,
  options: OmeTiffOptions | undefined,
  requestInit: RequestInit | undefined,
) {
  if (!url) {
    throw new Error('The OME-TIFF file definition requires a url.');
  }
  const offsets = await loadOffsets(options, requestInit);
  const loader = await viv.loadOmeTiff(url, {
    offsets: offsets ?? undefined,
    headers: headersToRecord(requestInit?.headers),
  });
  const {
    Name: imageName,
    Pixels: {
      Channels,
      DimensionOrder,
      PhysicalSizeX,
      PhysicalSizeXUnit,
      PhysicalSizeY,
      PhysicalSizeYUnit,
    },
  } = loader.metadata;
  const channels = Channels.map((channel, i) => channel.Name || `Channel ${i}`);
  const transformMatrix = coordinateTransformationsToMatrix(
    options?.coordinateTransformations, getNgffAxesForTiff(DimensionOrder),
  );
  const usePhysicalSizeScaling = Boolean(
    PhysicalSizeX
    && PhysicalSizeXUnit
    && PhysicalSizeY
    && PhysicalSizeYUnit,
  );
  return {
    url,
    loader,
    offsets,
    imageName: imageName || 'Image',
    channels,
    transformMatrix,
    usePhysicalSizeScaling,
  };
}
