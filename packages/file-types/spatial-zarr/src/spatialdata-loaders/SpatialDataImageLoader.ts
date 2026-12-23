import { AbstractTwoStepLoader } from '@vitessce/abstract';
import type { LoaderResult } from '@vitessce/abstract';
import type { ZarrDataSource } from '@vitessce/zarr';
import type { z, imageSpatialdataSchema } from '@vitessce/schemas';
import { loadOmeZarrImage } from '../ome-loaders/OmeZarrLoader.js';
import type { OmeZarrImageData } from '../ome-loaders/OmeZarrLoader.js';

export default class SpatialDataImageLoader extends AbstractTwoStepLoader<ZarrDataSource> {
  declare options: z.infer<typeof imageSpatialdataSchema>;

  async load(): Promise<LoaderResult<OmeZarrImageData>> {
    // Re-use the OME-Zarr image loading, but change the store root to point
    // to the specified OME-NGFF image within the SpatialData store.
    return loadOmeZarrImage(
      this.dataSource.getStoreRoot(this.options.path), this.options, this.coordinationValues,
      this.url,
    );
  }
}
