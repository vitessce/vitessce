/* eslint-disable no-underscore-dangle */
import { DataFetchError } from '@vitessce/error';
import type { DataSourceParams, QueryClientLike } from '@vitessce/types';

export default class JsonSource {
  _data: unknown;

  queryClient: QueryClientLike | undefined;

  requestInit: RequestInit | undefined;

  url: string | undefined;

  constructor({ url, requestInit, queryClient }: DataSourceParams) {
    this.url = url;
    this.requestInit = requestInit;
    this.queryClient = queryClient;
  }

  async loadJson(): Promise<unknown> {
    if (this._data !== undefined) return this._data;
    if (!this.url) {
      throw new DataFetchError('loadJson failed: the file definition has no url.');
    }
    const response = await fetch(this.url, this.requestInit);
    if (!response.ok) {
      throw new DataFetchError(`loadJson failed for ${this.url}`);
    }
    this._data = await response.json();
    return this._data;
  }
}
