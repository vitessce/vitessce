import { CoordinationLevel as CL } from '@vitessce/config';
import { AbstractTwoStepLoader, LoaderResult } from '@vitessce/abstract';
import type { ZarrDataSource } from '@vitessce/zarr';
import type { z, obsSegmentationsSpatialdataSchema } from '@vitessce/schemas';
import { loadOmeZarrImage } from '../ome-loaders/OmeZarrLoader.js';
import type { OmeZarrSegmentationsData } from '../ome-loaders/OmeZarrAsObsSegmentationsLoader.js';

export default class SpatialDataLabelsLoader extends AbstractTwoStepLoader<ZarrDataSource> {
  declare options: z.infer<typeof obsSegmentationsSpatialdataSchema>;

  async load(): Promise<LoaderResult<OmeZarrSegmentationsData>> {
    const result = await loadOmeZarrImage(
      this.dataSource.getStoreRoot(this.options.path), this.options, this.coordinationValues,
      this.url,
    );
    const { image } = result.data;

    const imageWrapper = image.instance;
    const channelObjects = imageWrapper.getChannelObjects();
    const channelCoordination = channelObjects.slice(0, 7).map((channelObj, i) => ({
      spatialTargetC: i,
      // obsType: channelObj.name,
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
    }));

    const coordinationValues = {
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
      { obsSegmentations: image, obsSegmentationsType: 'bitmask' as const },
      result.url,
      coordinationValues,
    );
  }
}
