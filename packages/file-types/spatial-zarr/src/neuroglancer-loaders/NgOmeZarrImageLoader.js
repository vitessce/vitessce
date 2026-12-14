import { LoaderResult } from '@vitessce/abstract';
import OmeZarrLoader from '../ome-loaders/OmeZarrLoader.js';
import { fetchZarrNgInfo } from './utils.js';
import { CoordinationLevel as CL } from '@vitessce/config';


async function fetchJson(url, requestInit) {
    try {
      const res = await fetch(url, requestInit);
      return res.ok ? await res.json() : null;
    } catch {
      return null;
    }
  }
  
  // Attributes of the Zarr group at `url`: v3 (zarr.json) or v2 (.zattrs).
  // OME-Zarr v0.5 nests them under `ome`.
  async function fetchGroupAttrs(url, requestInit) {
    const base = url.replace(/\/$/, '');
    const v3 = await fetchJson(`${base}/zarr.json`, requestInit);
    if (v3) return v3.attributes?.ome ?? v3.attributes ?? {};
    return (await fetchJson(`${base}/.zattrs`, requestInit)) ?? {};
  }


/**
 * Loader for image.ng-zarr: an OME-Zarr (v0.4 or v0.5) image read directly
 * by Neuroglancer as image layers (one per image channel).
  * With `omero` channel metadata, the OME-Zarr metadata is loaded as for
  * image.ome-zarr, so the image channels (names, colors, contrast windows)
  * are initialized the same way and the layer controller can show them.
  * Without it (e.g. many EM volumes), only what Neuroglancer needs is loaded.
 **/

export default class NgOmeZarrImageLoader extends OmeZarrLoader {
  async load() {
    const { url, requestInit } = this;

    if (!this.neuroglancerInfo) {
      this.neuroglancerInfo = fetchZarrNgInfo(url, requestInit);
    }
    const attrs = await fetchGroupAttrs(url, requestInit);
    const axisNames = (attrs.multiscales?.[0]?.axes ?? [])
      .map(ax => (typeof ax === 'string' ? ax : ax?.name));
    const neuroglancerData = {
      // Neuroglancer datasource protocol for the image;
      // zarr:// auto-detects Zarr v2 (.zarray/.zattrs) and v3 (zarr.json).
      neuroglancerDataSource: 'zarr',
      neuroglancerOptions: this.options,
      // Neuroglancer exposes an OME channel axis `c` as the local
      // dimension `c'`; each image channel is shown as one image layer
      // positioned along it.
      neuroglancerHasChannelAxis: axisNames.includes('c'),
      neuroglancerInfo: await this.neuroglancerInfo,
    };

    // Same condition under which OmeZarrLoader throws: no `omero` and not a
    // SpatialData element (those carry `channels_metadata` / `image-label`).
    const isSpatialDataElement = Boolean(attrs.channels_metadata
      || attrs['image-label'] || attrs.spatialdata_attrs);
    if (!attrs.omero && !isSpatialDataElement) {
      // Without channel metadata, default to a single channel (index 0);
      // more channels can be set in the config (imageChannel coordination).
      const coordinationValues = {
        imageLayer: CL([{
          fileUid: this.coordinationValues?.fileUid || null,
          spatialLayerOpacity: 1.0,
          spatialLayerVisible: true,
          imageChannel: CL([{
            spatialTargetC: 0,
            spatialChannelColor: [255, 255, 255],
            spatialChannelVisible: true,
            spatialChannelOpacity: 1.0,
            spatialChannelWindow: null,
          }]),
        }]),
      };
      return new LoaderResult({
        image: null,
        featureIndex: [],
        ...neuroglancerData }, url, coordinationValues);
    }

    const result = await super.load();
    return new LoaderResult(
      { ...result.data, ...neuroglancerData },
      url,
      result.coordinationValues,
    );
  }
}
