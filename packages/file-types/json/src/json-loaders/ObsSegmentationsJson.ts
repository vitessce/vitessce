import { LoaderResult } from '@vitessce/abstract';
import { CoordinationLevel as CL } from '@vitessce/config';
import { z } from '@vitessce/schemas';
import type { ObsSegmentationsPolygons } from '@vitessce/types';
import JsonLoader from './JsonLoader.js';

// Maps each observation ID to its polygon, as a list of vertices.
// Checks only that each polygon is an array: a full check of every vertex
// would be slow for large files.
const obsSegmentationsJsonSchema = z.record(
  z.string(),
  z.custom<number[][]>(polygon => Array.isArray(polygon)),
);

type ObsSegmentationsJsonData = ObsSegmentationsPolygons & { obsIndex: string[] };

export default class ObsSegmentationsJsonLoader extends JsonLoader<
  typeof obsSegmentationsJsonSchema
> {
  schema = obsSegmentationsJsonSchema;

  cachedResult: ObsSegmentationsJsonData | undefined;

  loadFromCache(data: z.input<typeof obsSegmentationsJsonSchema>): ObsSegmentationsJsonData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const obsIndex = Object.keys(data);
    const obsPolygons = Object.values(data);
    const obsSegmentations = {
      data: obsPolygons,
      shape: [obsPolygons.length, obsPolygons[0].length],
    };
    this.cachedResult = { obsIndex, obsSegmentations, obsSegmentationsType: 'polygon' };
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<ObsSegmentationsJsonData>> {
    const payload = await this.getSourceData();

    const channelCoordination = [{
      // obsType: null,
      spatialChannelColor: [255, 255, 255],
      spatialChannelVisible: true,
      spatialChannelOpacity: 1.0,
      spatialChannelWindow: null,
      // featureType: 'feature',
      // featureValueType: 'value',
      obsColorEncoding: 'spatialChannelColor',
      spatialSegmentationFilled: true,
      spatialSegmentationStrokeWidth: 1.0,
      obsHighlight: null,
      featureAggregationStrategy: null,
    }];

    const coordinationValues = {
      // spatialTargetZ: imageWrapper.getDefaultTargetZ(),
      // spatialTargetT: imageWrapper.getDefaultTargetT(),
      segmentationLayer: CL([
        {
          fileUid: this.coordinationValues?.fileUid || null,
          spatialLayerOpacity: 1.0,
          spatialLayerVisible: true,
          segmentationChannel: CL(channelCoordination),
        },
      ]),
    };

    const { data, url } = payload;
    const result = this.loadFromCache(data);
    return new LoaderResult(
      result,
      url,
      coordinationValues,
    );
  }
}
