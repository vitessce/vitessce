import { CoordinationLevel as CL } from '@vitessce/config';
import { LoaderResult } from '@vitessce/abstract';
import CsvLoader from './CsvLoader.js';

export default class ObsSpotsCsvLoader extends CsvLoader {
  coordinationValues: any;

  options: { obsIndex: any; obsSpots: [any, any]; };

  cachedResult: any;

  loadFromCache(data) {
    if (this.cachedResult) {
      return this.cachedResult;
    }
    const { obsIndex: indexCol, obsSpots: [xCol, yCol] } = this.options;
    const obsIndex = data.map(d => String(d[indexCol]));
    const obsLocationsX = Float32Array.from(data.map(d => d[xCol]));
    const obsLocationsY = Float32Array.from(data.map(d => d[yCol]));
    const obsSpots = {
      data: [obsLocationsX, obsLocationsY],
      shape: [2, obsLocationsX.length],
    };
    this.cachedResult = { obsIndex, obsSpots };
    return this.cachedResult;
  }

  async load() {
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
