import { LoaderResult } from '@vitessce/abstract';
import OmeZarrLoader from '../ome-loaders/OmeZarrLoader.js';
import { fetchZarrNgInfo } from './utils.js';

// Default contrast window (full value range) by data type.
const DTYPE_RANGES = {
  uint8: [0, 255],
  uint16: [0, 65535],
  uint32: [0, 4294967295],
  int8: [-128, 127],
  int16: [-32768, 32767],
  int32: [-2147483648, 2147483647],
  float32: [0, 1],
  float64: [0, 1],
};

/**
 * Default OME-NGFF `omero` channel metadata for an image without any:
 * one white channel per index of the `c` axis (or a single channel),
 * with the full value range of the data type as contrast window.
 * @param {object} vivLoader The loader returned by loadOmeZarr.
 * @returns {object} An `omero` object.
 */
export function makeDefaultOmero(vivLoader) {
  const { labels = [], shape = [], dtype = '' } = vivLoader?.data?.[0] ?? {};
  const cIndex = labels.indexOf('c');
  const numChannels = cIndex >= 0 ? shape[cIndex] : 1;
  const [min, max] = DTYPE_RANGES[String(dtype).toLowerCase()] ?? [0, 255];
  return {
    channels: Array.from({ length: numChannels }, (_, i) => ({
      label: `Channel ${i}`,
      color: 'FFFFFF',
      active: true,
      window: {
        min, max, start: min, end: max,
      },
    })),
  };
}

/**
 * Loader for image.ng-zarr: an OME-Zarr (v0.4 or v0.5) image read directly
 * by Neuroglancer as image layers (one per image channel).
 * The OME-Zarr metadata is loaded as for image.ome-zarr, so the image
 * channels (names, colors, contrast windows) are initialized the same way
 * and the layer controller can show them. Images without `omero` channel
 * metadata (e.g. many electron microscopy volumes) get default channels.
 */
export default class NgOmeZarrImageLoader extends OmeZarrLoader {
  async loadVivLoader() {
    const loader = await super.loadVivLoader();
    const { metadata } = loader;
    const isSpatialDataElement = Boolean(metadata.channels_metadata
      || metadata['image-label'] || metadata.spatialdata_attrs);
    if (!metadata.omero && !isSpatialDataElement) {
      return { ...loader, metadata: { ...metadata, omero: makeDefaultOmero(loader) } };
    }
    return loader;
  }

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
