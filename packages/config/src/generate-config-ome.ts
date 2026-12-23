import { hconcat } from './VitessceConfig.js';
import { AbstractAutoConfig } from './generate-config-helpers.js';
import type { VitessceConfig, VitessceConfigDataset } from './VitessceConfig.js';

// TODO: split into separate classes for OME-TIFF and OME-Zarr?
// TODO: split into separate classes for image and obsSegmentations?
export class OmeAutoConfig extends AbstractAutoConfig {
  addFiles(vc: VitessceConfig, dataset: VitessceConfigDataset) {
    const { url, fileType } = this;
    dataset.addFile({
      url,
      fileType,
      // TODO: options?
      // TODO: coordination values?
    });
  }

  // eslint-disable-next-line class-methods-use-this
  addViews(vc: VitessceConfig, dataset: VitessceConfigDataset) {
    // Add spatialBeta/layerControllerBeta views.
    const spatialView = vc.addView(dataset, 'spatialBeta');
    const lcView = vc.addView(dataset, 'layerControllerBeta');

    // Layout.
    vc.layout(hconcat(spatialView, lcView));
  }
}
