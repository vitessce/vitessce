export default class PrecomputedMeshSource {
  requestInit: any;

  url: any;

  constructor({ url, requestInit }) {
    this.url = url;
    this.requestInit = requestInit;
  }
}
