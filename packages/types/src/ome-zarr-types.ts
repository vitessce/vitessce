import type { ZarrPixelSource } from '@hms-dbmi/viv';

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

// Vitessce normalizes OME-NGFF metadata of every version
// to the shape of OME-NGFF v0.6 when it is loaded.
// See https://ngff.openmicroscopy.org/specifications/0.6/index.html#axes-md
type Axis = {
  name: string;
  type?: string;
  unit?: string;
};

// See https://ngff.openmicroscopy.org/specifications/0.6/index.html#coordinate-systems-md
type CoordinateSystem = {
  name: string;
  axes: Axis[];
};

type CoordinateTransformation = {
  type: string;
  input?: { name?: string; path?: string | null };
  output?: { name?: string; path?: string | null };
  [key: string]: unknown;
};

// See https://ngff.openmicroscopy.org/specifications/0.6/index.html#multiscales-md
type Multiscale = {
  name?: string;
  coordinateSystems: CoordinateSystem[];
  datasets: { path: string; coordinateTransformations: CoordinateTransformation[] }[];
  coordinateTransformations?: CoordinateTransformation[];
  // OME-NGFF v0.4 and earlier (kept to identify SpatialData's format).
  version?: string;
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
