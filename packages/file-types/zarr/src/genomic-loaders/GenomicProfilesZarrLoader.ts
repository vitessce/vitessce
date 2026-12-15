import { AbstractTwoStepLoader, LoaderResult } from '@vitessce/abstract';
import type ZarrDataSource from '../ZarrDataSource.js';

type GenomicProfilesData = {
  genomicProfiles: {
    storeRoot: ReturnType<ZarrDataSource['getStoreRoot']>;
    attrs: Record<string, unknown>;
  };
};

export default class GenomicProfilesZarrLoader extends AbstractTwoStepLoader<ZarrDataSource> {
  attrs: Record<string, unknown> | undefined;

  async loadAttrs(): Promise<Record<string, unknown>> {
    if (!this.attrs) {
      this.attrs = await this.dataSource.getJson('.zattrs');
    }
    return this.attrs;
  }

  async load(): Promise<LoaderResult<GenomicProfilesData>> {
    const { url, requestInit } = this;
    const storeRoot = this.dataSource.getStoreRoot('/');
    const attrs = await this.loadAttrs();
    return new LoaderResult(
      {
        genomicProfiles: {
          storeRoot,
          attrs,
        },
      },
      url,
      null,
      requestInit,
    );
  }
}
