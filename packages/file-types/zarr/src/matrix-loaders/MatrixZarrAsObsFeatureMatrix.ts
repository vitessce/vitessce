import { open as zarrOpen } from 'zarrita';
import type { Chunk, DataType } from 'zarrita';
import { createZarrArrayAdapter, getBytesPerElement } from '@vitessce/zarr-utils';
import { AbstractTwoStepLoader, LoaderResult, allocateDenseMatrix } from '@vitessce/abstract';
import type ZarrDataSource from '../ZarrDataSource.js';

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === 'string');
}

export default class MatrixZarrAsObsFeatureMatrixLoader
  extends AbstractTwoStepLoader<ZarrDataSource> {
  arr: Promise<Chunk<DataType>> | undefined;

  attrs: { rows: string[]; cols: string[] } | undefined;

  async loadAttrs(): Promise<{ rows: string[]; cols: string[] }> {
    if (!this.attrs) {
      const { rows, cols } = await this.dataSource.getJson('.zattrs');
      if (!isStringArray(rows) || !isStringArray(cols)) {
        throw new Error('Expected string arrays "rows" and "cols" in the matrix.zarr attributes.');
      }
      this.attrs = { rows, cols };
    }
    return this.attrs;
  }

  async loadArr(): Promise<Chunk<DataType>> {
    if (!this.arr) {
      const { storeRoot } = this.dataSource;
      const z = await zarrOpen(storeRoot, { kind: 'array' });
      this.arr = allocateDenseMatrix({
        source: `"${this.url?.split('?')[0]}"`,
        shape: z.shape,
        bytesPerElement: getBytesPerElement(z.dtype),
        // zarrita allocates the whole selection up front.
        allocate: () => createZarrArrayAdapter(z).getRaw([null, null]),
      });
    }
    return this.arr;
  }

  async load() {
    const [attrs, arr] = await Promise.all([this.loadAttrs(), this.loadArr()]);
    return new LoaderResult(
      { obsIndex: attrs.rows, featureIndex: attrs.cols, obsFeatureMatrix: arr },
      null,
    );
  }
}
