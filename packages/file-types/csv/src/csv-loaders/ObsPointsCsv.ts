import { CoordinationLevel as CL } from '@vitessce/config';
import { LoaderResult } from '@vitessce/abstract';
import type { z, obsPointsCsvSchema } from '@vitessce/schemas';
import type { ObsPointsData } from '@vitessce/types';
import type { DSVRowArray } from 'd3-dsv';
import CsvLoader from './CsvLoader.js';

type ObsPointsCsvData = ObsPointsData & { obsPointsTilingType: 'full' };

export default class ObsPointsCsvLoader extends CsvLoader<
  z.infer<typeof obsPointsCsvSchema>, ObsPointsCsvData
> {
  loadFromCache(data: DSVRowArray): ObsPointsCsvData {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { obsIndex: indexCol, obsPoints: [xCol, yCol] } = this.options;
    const obsIndex = data.map(d => String(d[indexCol]));
    const obsLocationsX = Float32Array.from(data, d => Number(d[xCol]));
    const obsLocationsY = Float32Array.from(data, d => Number(d[yCol]));
    const obsPoints = {
      data: [obsLocationsX, obsLocationsY],
      shape: [2, obsLocationsX.length],
    };
    this.cachedResult = { obsIndex, obsPoints, obsPointsTilingType: 'full' };
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<ObsPointsCsvData>> {
    const payload = await this.getSourceData();

    const coordinationValues = {
      pointLayer: CL({
        obsType: this.coordinationValues?.obsType ?? 'point',
        // obsColorEncoding: 'spatialLayerColor',
        // spatialLayerColor: [255, 255, 255],
        spatialLayerVisible: true,
        spatialLayerOpacity: 1.0,
        // TODO: support a point radius?
        // featureValueColormapRange: [0, 1],
        // obsHighlight: null,
        // obsSetColor: null,
        // obsSetSelection: null,
        // additionalObsSets: null,
        // obsLabelsType: null,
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
