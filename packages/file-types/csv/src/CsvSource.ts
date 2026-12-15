/* eslint-disable no-underscore-dangle */
import { csvParse } from 'd3-dsv';
import type { DSVRowArray } from 'd3-dsv';
import { DataFetchError } from '@vitessce/error';
import type { DataSourceParams } from '@vitessce/types';

export default class CsvSource {
  _data: DSVRowArray | undefined;

  requestInit: RequestInit | undefined;

  url: string | undefined;

  constructor({ url, requestInit }: DataSourceParams) {
    this.url = url;
    this.requestInit = requestInit;
  }

  async loadCsv(): Promise<DSVRowArray> {
    if (this._data) return this._data;
    if (!this.url) {
      throw new DataFetchError('loadCsv failed: the file definition has no url.');
    }
    const response = await fetch(this.url, this.requestInit);
    if (!response.ok) {
      throw new DataFetchError(`loadCsv failed for ${this.url}`);
    }
    const responseText = await response.text();
    this._data = csvParse(responseText);
    return this._data;
  }
}
