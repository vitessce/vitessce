/** A single URL, or the URLs of each file that was loaded. */
export type LoaderResultUrl = string | { url: string; name: string }[] | null;

export default class LoaderResult<LoaderDataType> {
  requestInit: RequestInit | null;

  coordinationValues: Record<string, unknown> | null;

  url: LoaderResultUrl | undefined;

  data: LoaderDataType;

  constructor(
    data: LoaderDataType,
    url: LoaderResultUrl | undefined,
    coordinationValues: Record<string, unknown> | null = null,
    requestInit: RequestInit | null = null,
  ) {
    this.data = data;
    this.url = url;
    this.coordinationValues = coordinationValues;
    this.requestInit = requestInit;
  }
}
