import type { TiffPixelSource, loadOmeTiff } from '@hms-dbmi/viv';

/** The OME-XML image metadata, as Viv's loadOmeTiff parses it. */
type OmeTiffMetadata = Awaited<ReturnType<typeof loadOmeTiff>>['metadata'];

export type LoadOmeTiffReturnValue<S extends string[]> = {
  data: TiffPixelSource<S>[];
  metadata: OmeTiffMetadata;
};
