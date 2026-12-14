import type { LoaderParams } from '@vitessce/types';
import LoaderResult from './LoaderResult.js';


/**
 * A loader ancestor class containing a default constructor
 * and a stub for the required load() method.
 */
export default class AbstractLoader {
  coordinationValues: Record<string, unknown> | undefined;

  options: unknown;

  requestInit: RequestInit | undefined;

  url: string | undefined;

  type: string;

  fileType: string;

  constructor({
    type,
    fileType,
    url,
    requestInit,
    options,
    coordinationValues,
  }: LoaderParams) {
    this.fileType = fileType;
    this.type = type;
    this.url = url;
    this.requestInit = requestInit;
    this.options = options;
    this.coordinationValues = coordinationValues;
  }

  // eslint-disable-next-line class-methods-use-this
  async load(): Promise<LoaderResult<unknown>> {
    return Promise.resolve(
      new LoaderResult(true, null),
    );
  }
}
