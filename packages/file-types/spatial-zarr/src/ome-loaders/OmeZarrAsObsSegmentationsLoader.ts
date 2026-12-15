import { CoordinationLevel as CL } from '@vitessce/config';
import { AbstractTwoStepLoader, LoaderResult } from '@vitessce/abstract';
import { GLSL_COLORMAP_DEFAULT } from '@vitessce/gl';
import type { ZarrDataSource } from '@vitessce/zarr';
import type { z, obsSegmentationsOmeZarrSchema } from '@vitessce/schemas';
import type { ObsSegmentationsBitmask } from '@vitessce/types';
import { loadOmeZarrImage } from './OmeZarrLoader.js';
import type { OmeZarrImageData } from './OmeZarrLoader.js';

export type OmeZarrSegmentationsData = ObsSegmentationsBitmask & {
  obsSegmentations: OmeZarrImageData['image'];
};

export default class OmeZarrAsObsSegmentationsLoader extends AbstractTwoStepLoader<ZarrDataSource> {
  declare options: z.infer<typeof obsSegmentationsOmeZarrSchema> | undefined;

  async load(): Promise<LoaderResult<OmeZarrSegmentationsData>> {
    const obsTypesFromChannelNames = this.options?.obsTypesFromChannelNames;
    const result = await loadOmeZarrImage(
      this.dataSource.storeRoot, this.options, this.coordinationValues, this.url,
    );

    const imageWrapper = result.data.image.instance;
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
      featureValueColormap: GLSL_COLORMAP_DEFAULT,
      featureAggregationStrategy: null,
      ...(obsTypesFromChannelNames ? { obsType: channelObj.name } : {}),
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
      {
        obsSegmentationsType: 'bitmask' as const,
        obsSegmentations: result.data.image,
      },
      result.url,
      coordinationValues,
    );
  }
}
