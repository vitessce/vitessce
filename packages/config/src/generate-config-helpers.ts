import type { VitessceConfig, VitessceConfigDataset } from './VitessceConfig.js';

/** An entry of the (possibly consolidated) metadata of a Zarr store. */
export type ZmetadataEntry = {
  path: string;
  kind: string;
  attrs: Record<string, unknown>;
};

export type ParsedStore = {
  url: string;
  fileType: string;
  zmetadata: ZmetadataEntry[] | null;
};

export abstract class AbstractAutoConfig {
  zmetadata: ZmetadataEntry[] | null;

  fileType: string;

  url: string;

  constructor(parsedStore: ParsedStore) {
    const { url, fileType, zmetadata } = parsedStore;
    this.url = url;
    this.fileType = fileType;
    this.zmetadata = zmetadata;
  }

  abstract addFiles(vc: VitessceConfig, dataset: VitessceConfigDataset): void;

  abstract addViews(
    vc: VitessceConfig, dataset: VitessceConfigDataset, layoutOption: string | null,
  ): void;
}
