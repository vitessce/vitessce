import { LoaderResult } from '@vitessce/abstract';
import { DEFAULT_CELLS_LAYER } from '@vitessce/constants-internal';
import type { z } from '@vitessce/schemas';
import type { ObsSegmentationsPolygons } from '@vitessce/types';
import { cellsSchema } from './schemas/cells.js';
import JsonLoader from '../json-loaders/JsonLoader.js';

type CellsJsonObsSegmentations = {
  obsIndex: string[];
  obsSegmentations: ObsSegmentationsPolygons['obsSegmentations'];
};

/**
 *
 * @param x x
 * @param y y
 * @param r radius
 */
export function square(x: number, y: number, r: number) {
  return [[x, y + r], [x + r, y], [x, y - r], [x - r, y]];
}

export default class CellsJsonAsObsSegmentationsLoader extends JsonLoader<typeof cellsSchema> {
  schema = cellsSchema;

  cachedResult: CellsJsonObsSegmentations | null | undefined;

  loadFromCache(data: z.input<typeof cellsSchema>): CellsJsonObsSegmentations | null {
    if (this.cachedResult !== undefined) {
      return this.cachedResult;
    }
    const obsIndex = Object.keys(data);
    const cellObjs = Object.values(data);
    if (cellObjs.length > 0 && !Array.isArray(cellObjs[0].poly) && !Array.isArray(cellObjs[0].xy)) {
      // This cells.json file does not have segmentations.
      this.cachedResult = null;
    } else {
      let cellPolygons: number[][][];
      if (!Array.isArray(cellObjs[0].poly) || !cellObjs[0].poly?.length) {
        // This cells.json file has xy positions but not segmentation polygons.
        const radius = 50;
        // If you want to use a different radius value,
        // then create the polygons upstream and pass them in via .poly
        cellPolygons = cellObjs.map(({ xy = [NaN, NaN] }) => square(xy[0], xy[1], radius));
      } else {
        cellPolygons = cellObjs.map(cellObj => cellObj.poly ?? []);
      }
      const obsSegmentations = {
        data: cellPolygons,
        shape: [cellPolygons.length, cellPolygons[0].length],
      };
      this.cachedResult = { obsIndex, obsSegmentations };
    }
    return this.cachedResult;
  }

  async load(): Promise<LoaderResult<
    (CellsJsonObsSegmentations & { obsSegmentationsType: 'polygon' }) | { obsSegmentationsType: 'polygon' }
  >> {
    const { data, url } = await this.getSourceData();
    const result = this.loadFromCache(data);
    const coordinationValues = {
      spatialSegmentationLayer: DEFAULT_CELLS_LAYER,
    };
    return new LoaderResult({
      ...result,
      obsSegmentationsType: 'polygon',
    }, url, coordinationValues);
  }
}
