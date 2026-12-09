import { AbstractTwoStepLoader, LoaderResult } from '@vitessce/abstract';
import { fetchZarrNgInfo } from './utils.js';

/**
* Loader for obsSegmentations.ng-zarr: a segmentation (label) volume stored
* as Zarr / OME-Zarr (v0.4 or v0.5), read directly by Neuroglancer.
* Meshes for 3D rendering are added as a separate obsSegmentations.ng-precomputed file.
*/
export default class NgZarrSegmentationsDataLoader extends AbstractTwoStepLoader {
  async load() {
    const { url, requestInit, options } = this;

    if (!this.neuroglancerInfo) {
      this.neuroglancerInfo = fetchZarrNgInfo(url, requestInit);
    }
    const neuroglancerInfo = await this.neuroglancerInfo;

    return new LoaderResult(
      {
        obsIndex: null,
        obsSegmentations: {},
        obsSegmentationsType: 'mesh',
        // Neuroglancer datasource protocol for the volume;
        // zarr:// auto-detects Zarr v2 (.zarray/.zattrs) and v3 (zarr.json).
        neuroglancerDataSource: 'zarr',
        neuroglancerOptions: options,
        // The volume's first scale, in the shape of a precomputed `info`
        // (scales[0].size, scales[0].resolution in nm), derived from the
        // Zarr / OME-Zarr metadata.
        neuroglancerInfo,
      },
      url,
    );
  }
}
