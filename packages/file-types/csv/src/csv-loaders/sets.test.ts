import { describe, it, expect } from 'vitest';
import { csvParse } from 'd3-dsv';
import CsvSource from '../CsvSource.js';
import ObsSetsCsvLoader from './ObsSetsCsv.js';
import SampleSetsCsvLoader from './SampleSetsCsv.js';

const CSV = `id,cluster,score
cell_1,A,0.5
cell_2,A,
cell_3,B,1`;

function makeSource() {
  const source = new CsvSource({ url: 'https://example.com/sets.csv', fileType: 'obsSets.csv' });
  // Skip the fetch: the loaders only read the parsed rows.
  // eslint-disable-next-line no-underscore-dangle
  source._data = csvParse(CSV);
  return source;
}

describe('csv sets loaders', () => {
  it('obsSets.csv reads scores from scoreColumn', async () => {
    const loader = new ObsSetsCsvLoader(makeSource(), {
      type: 'obsSets',
      fileType: 'obsSets.csv',
      url: 'https://example.com/sets.csv',
      options: {
        obsIndex: 'id',
        obsSets: [{ name: 'Clusters', column: 'cluster', scoreColumn: 'score' }],
      },
    });
    const { data, coordinationValues } = await loader.load();
    expect(data.obsIndex).toEqual(['cell_1', 'cell_2', 'cell_3']);
    expect(data.obsSets.tree[0].children).toEqual([
      { name: 'A', set: [['cell_1', 0.5], ['cell_2', null]] },
      { name: 'B', set: [['cell_3', 1]] },
    ]);
    expect(coordinationValues?.obsSetSelection).toEqual([['Clusters', 'A'], ['Clusters', 'B']]);
    // The parsed result is cached across loads.
    expect((await loader.load()).data).toBe(data);
  });

  it('sampleSets.csv reads scores from scoreColumn', async () => {
    const loader = new SampleSetsCsvLoader(makeSource(), {
      type: 'sampleSets',
      fileType: 'sampleSets.csv',
      url: 'https://example.com/sets.csv',
      options: {
        sampleIndex: 'id',
        sampleSets: [{ name: 'Clusters', column: 'cluster', scoreColumn: 'score' }],
      },
    });
    const { data } = await loader.load();
    expect(data.sampleSets.tree[0].children).toEqual([
      { name: 'A', set: [['cell_1', 0.5], ['cell_2', null]] },
      { name: 'B', set: [['cell_3', 1]] },
    ]);
  });
});
