import type { LoaderResult } from '@vitessce/abstract';
import type { z } from '@vitessce/schemas';
import { neighborhoodsSchema } from './schemas/neighborhoods.js';
import JsonLoader from '../json-loaders/JsonLoader.js';

export default class NeighborhoodsJsonLoader extends JsonLoader<typeof neighborhoodsSchema> {
  schema = neighborhoodsSchema;

  async load(): Promise<LoaderResult<z.input<typeof neighborhoodsSchema>>> {
    return this.getSourceData();
  }
}
