import type { DataSourceParams } from '@vitessce/types';

export default class PrecomputedMeshSource {
  requestInit: RequestInit | undefined;

  url: string | undefined;

  constructor({ url, requestInit }: DataSourceParams) {
    this.url = url;
    this.requestInit = requestInit;
  }
}
