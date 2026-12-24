import { CoordinationLevel as CL } from '@vitessce/config';
import { LoaderResult } from '@vitessce/abstract';
import type { z, obsSpotsCsvSchema } from '@vitessce/schemas';
import type { ObsSpotsData } from '@vitessce/types';
import type { DSVRowArray } from 'd3-dsv';
import CsvLoader from './CsvLoader.js';

export default class ObsSpotsCsvLoader extends CsvLoader<
  z.infer<typeof obsSpotsCsvSchema>, ObsSpotsData
> {
  loadFromCache(data: DSVRowArray): ObsSpotsData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { obsIndex: indexCol, obsSpots: [xCol, yCol] } = this.options;
    const obsIndex = data.map(d => String(d[indexCol]));
    const obsLocationsX = Float32Array.from(data, d => Number(d[xCol]));
    const obsLocationsY = Float32Array.from(data, d => Number(d[yCol]));
    const obsSpots = {
      data: [obsLocationsX, obsLocationsY],
      shape: [2, obsLocationsX.length],
    };
    this.cachedResult = { obsIndex, obsSpots };
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<ObsSpotsData>> {
    const payload = await this.getSourceData();

    const coordinationValues = {
      spotLayer: CL({
        obsType: this.coordinationValues?.obsType ?? 'spot',
        // obsColorEncoding: 'spatialLayerColor',
        // spatialLayerColor: [255, 255, 255],
        spatialLayerVisible: true,
        spatialLayerOpacity: 1.0,
        spatialSpotRadius: 10.0,
        spatialSpotShape: null,
        featureAggregationStrategy: null,
        // TODO: spatialSpotRadiusUnit: 'µm' or 'um'
        // after resolving https://github.com/vitessce/vitessce/issues/1760
        // featureValueColormapRange: [0, 1],
        // obsHighlight: null,
        // obsSetColor: null,
        // obsSetSelection: null,
        // additionalObsSets: null,
      }),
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
