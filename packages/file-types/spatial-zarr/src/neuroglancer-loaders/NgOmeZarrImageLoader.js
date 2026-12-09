import { LoaderResult } from '@vitessce/abstract';
import OmeZarrLoader from '../ome-loaders/OmeZarrLoader.js';
import { fetchZarrNgInfo } from './utils.js';

/**
 * Loader for image.ng-zarr: an OME-Zarr (v0.4 or v0.5) image read directly
 * by Neuroglancer as image layers (one per image channel).
 * The OME-Zarr metadata is loaded as for image.ome-zarr, so the image
 * channels (names, colors, contrast windows) are initialized the same way
 * and the layer controller can show them.
 */
export default class NgOmeZarrImageLoader extends OmeZarrLoader {
  async load() {
    const result = await super.load();
    const { url, requestInit } = this;
    const imageWrapper = result.data.image.instance;
    const axisLabels = imageWrapper.vivLoader?.data?.[0]?.labels ?? [];

    if (!this.neuroglancerInfo) {
      this.neuroglancerInfo = fetchZarrNgInfo(url, requestInit);
    }
    const neuroglancerInfo = await this.neuroglancerInfo;

    return new LoaderResult(
      {
        ...result.data,
        // Neuroglancer datasource protocol for the image;
        // zarr:// auto-detects Zarr v2 (.zarray/.zattrs) and v3 (zarr.json).
        neuroglancerDataSource: 'zarr',
        neuroglancerOptions: this.options,
        // Neuroglancer exposes an OME channel axis `c` as the local
        // dimension `c'`; each image channel is shown as one image layer
        // positioned along it.
        neuroglancerHasChannelAxis: axisLabels.includes('c'),
        neuroglancerInfo,
      },
      url,
      result.coordinationValues,
    );
  }
}
