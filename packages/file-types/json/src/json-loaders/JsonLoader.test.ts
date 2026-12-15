import {
  describe, it, expect, assert,
} from 'vitest';
import { LoaderResult } from '@vitessce/abstract';
import { JsonLoaderValidationError } from '@vitessce/error';
import CellsJsonAsObsLocationsLoader from '../legacy-loaders/CellsJsonAsObsLocations.js';
import JsonSource from '../JsonSource.js';
import cellsGoodFixture from '../legacy-loaders/schemas/fixtures/cells.good.json';
import cellsBadFixture from '../legacy-loaders/schemas/fixtures/cells.bad.json';

function createLoader(json: unknown) {
  const params = { type: 'obsLocations', fileType: 'obsLocations.cells.json', url: 'http://example.com/cells.json' };
  const source = new JsonSource(params);
  // Skip the fetch: the loader only reads the parsed JSON.
  // eslint-disable-next-line no-underscore-dangle
  source._data = json;
  return new CellsJsonAsObsLocationsLoader(source, params);
}

describe('loaders/JsonLoader', () => {
  describe('validation against JSON schema', () => {
    it('can validate against a schema when data looks good', () => {
      const loader = createLoader(cellsGoodFixture);
      expect(() => loader.validate(cellsGoodFixture)).not.toThrow();
    });

    it('can validate against a schema when data looks bad', async () => {
      const loader: CellsJsonAsObsLocationsLoader = createLoader(cellsBadFixture);
      let error: unknown;
      try {
        loader.validate(cellsBadFixture);
      } catch (e) {
        error = e;
      }
      assert(error instanceof JsonLoaderValidationError);
      expect(JSON.parse(error.message)[0].message).toEqual('Unrecognized key: "tsne"');
      await expect(loader.getSourceData()).rejects.toThrow(JsonLoaderValidationError);
    });
  });

  it('returns a LoaderResult each time the source data is loaded', async () => {
    const loader = createLoader(cellsGoodFixture);
    const first = await loader.getSourceData();
    const second = await loader.getSourceData();
    expect(first).toBeInstanceOf(LoaderResult);
    expect(second).toBeInstanceOf(LoaderResult);
    expect(second.data).toBe(first.data);
    expect(second.url).toEqual('http://example.com/cells.json');
    expect((await loader.load()).data).toEqual((await loader.load()).data);
  });
});
