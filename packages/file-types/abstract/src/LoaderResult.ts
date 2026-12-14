export default class LoaderResult<LoaderDataType> {
  requestInit: RequestInit | null;

  coordinationValues: Record<string, unknown> | null;

  url: string | Record<string, unknown>[] | null;

  data: LoaderDataType;

  /**
   * @param url Single URL or array of { url, name } objects.
   */
  constructor(data: LoaderDataType, url: Record<string, unknown>[] | string | null, coordinationValues: Record<string, unknown> | null = null, requestInit: RequestInit | null = null) {
    this.data = data;
    this.url = url;
    this.coordinationValues = coordinationValues;
    this.requestInit = requestInit;
  }
}
