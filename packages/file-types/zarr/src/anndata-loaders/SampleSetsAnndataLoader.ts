import { LoaderResult, AbstractTwoStepLoader } from '@vitessce/abstract';
import {
  initializeCellSetColor,
  lazyTreeToMembershipMap,
  dataToCellSetsTree,
  parseScore,
} from '@vitessce/sets-utils';
import type { z, sampleSetsAnndataSchema } from '@vitessce/schemas';
import type { ObsSetsMembership, SetsTree } from '@vitessce/types';
import type AnnDataSource from '../AnnDataSource.js';

/**
 * Loader for converting zarr into the cell sets json schema.
 */
export default class SampleSetsAnndataLoader extends AbstractTwoStepLoader<AnnDataSource> {
  declare options: z.infer<typeof sampleSetsAnndataSchema>;

  cachedResult: Promise<[string[], SetsTree]> | undefined;

  loadObsIndices(): Promise<string[][]> {
    const { options } = this;
    const obsIndexPromises = options
      .sampleSets
      .map(({ path }) => path)
      .map((pathOrPaths) => {
        if (Array.isArray(pathOrPaths)) {
          // The multi-level case, try using the first item to get the obsIndex.
          if (pathOrPaths.length > 0) {
            return this.dataSource.loadDataFrameIndex(pathOrPaths[0]);
          }
          // pathOrPaths should not be of length 0, but if so, fall back to the default obsIndex.
          return this.dataSource.loadDataFrameIndex();
        }
        // The single-level case.
        return this.dataSource.loadDataFrameIndex(pathOrPaths);
      });
    return Promise.all(obsIndexPromises);
  }

  async loadCellSetIds(): Promise<(string[] | string[][])[]> {
    const { options } = this;
    const cellSetZarrLocation = options.sampleSets.map(({ path }) => path);
    const columns = await this.dataSource.loadObsColumns(cellSetZarrLocation);
    // Every entry has a path, so no column is undefined.
    return columns.map(column => column ?? []);
  }

  async loadCellSetScores(): Promise<((number | null)[] | undefined)[]> {
    const { options } = this;
    const columns = await this.dataSource.loadObsColumns(
      options.sampleSets.map(({ scorePath }) => scorePath),
    );
    // Columns load as strings, so parse the scores.
    return columns.map(column => column?.map(
      value => parseScore(typeof value === 'string' ? value : undefined),
    ));
  }

  async load(): Promise<LoaderResult<{
    sampleIndex: string[];
    sampleSets: SetsTree;
    sampleSetsMembership: ObsSetsMembership;
  }>> {
    if (!this.cachedResult) {
      const { options } = this;
      this.cachedResult = Promise.all([
        this.dataSource.loadDataFrameIndex(),
        this.loadObsIndices(),
        this.loadCellSetIds(),
        this.loadCellSetScores(),
      ]).then((data): [string[], SetsTree] => ([
        data[0],
        dataToCellSetsTree([data[1], data[2], data[3]], options.sampleSets),
      ]));
    }
    const [obsIndex, obsSets] = await this.cachedResult;
    const obsSetsMembership = lazyTreeToMembershipMap(obsSets, obsIndex);
    const { tree } = obsSets;
    const newAutoSetSelectionParentName = tree[0].name;
    // Create a list of set paths to initally select.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const newAutoSetSelections = tree[0].children.map(node => [
      newAutoSetSelectionParentName,
      node.name,
    ]);
    // Create a list of cell set objects with color mappings.
    const newAutoSetColors = initializeCellSetColor(obsSets, []);
    const coordinationValues = {
      // sampleSetSelection: newAutoSetSelections,
      sampleSetColor: newAutoSetColors,
    };
    return new LoaderResult({
      sampleIndex: obsIndex,
      sampleSets: obsSets,
      sampleSetsMembership: obsSetsMembership,
    }, null, coordinationValues);
  }
}
