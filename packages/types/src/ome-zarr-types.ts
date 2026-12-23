import type { ZarrPixelSource } from '@hms-dbmi/viv';
import type { CoordinateTransformation, NgffAxis } from './ngff-types.js';

type Channel = {
  channelsVisible: boolean;
  color: string;
  label: string;
  window: {
    min?: number;
    max?: number;
    start: number;
    end: number;
  };
};

type Omero = {
  channels: Channel[];
  rdefs: {
    defaultT?: number;
    defaultZ?: number;
    model: string;
  };
  name?: string;
};

type Multiscale = {
  datasets: { path: string; coordinateTransformations?: CoordinateTransformation[] }[];
  axes?: string[] | NgffAxis[];
  version?: string;
  coordinateTransformations?: CoordinateTransformation[];
};

type SpatialDataTempAttrs = {
  spatialdata_attrs?: {
    version: '0.2';
  }
  channels_metadata?: {
    channels: { label: number }[];
  }
  'image-label'?: { version: string };
};

type RootAttrs = {
  omero: Omero;
  multiscales: Multiscale[];
} | SpatialDataTempAttrs;

export type LoadOmeZarrReturnValue<S extends string[]> = {
  data: ZarrPixelSource<S>[];
  metadata: RootAttrs;
};
