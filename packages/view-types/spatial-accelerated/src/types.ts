import type { AbstractImageWrapper, ResolutionLevel } from '@vitessce/types';
import type { CoordinationSettersFor, CoordinationValues } from '@vitessce/schemas';

export type Vec3 = [number, number, number];

/** Coordination values of one scope, keyed by coordination type. */
export type ScopeValues = Partial<CoordinationValues>;

/** Channel coordination values of an image layer, per channel scope. */
export type ChannelCoordinationValues = Record<string, ScopeValues | undefined>;

/** Image layer data, per layer scope. */
export type VolumeImages = Record<string, {
  image?: { instance?: AbstractImageWrapper; loaders?: { channels?: unknown }[] };
} | undefined>;

/** The image layer props of the spatialBeta view that the volume view reads. */
export type ImageLayerProps = {
  images?: VolumeImages;
  imageLayerScopes?: string[];
  /** [values, setters] by layer scope. */
  imageLayerCoordination?: [Record<string, ScopeValues | undefined>, ...unknown[]];
  imageChannelScopesByLayer?: Record<string, string[] | undefined>;
  /** [values, setters] by layer scope, then by channel scope. */
  imageChannelCoordination?: [
    Record<string, ChannelCoordinationValues | undefined>,
    Record<string, Record<string, Partial<CoordinationSettersFor<['spatialChannelWindow']>>>>?,
  ];
  spatialRenderingMode?: string | null;
};

/** A typed array of voxel values, as zarrita and geotiff decode them. */
export type NumericArray = Int8Array | Uint8Array | Uint8ClampedArray
  | Int16Array | Uint16Array | Int32Array | Uint32Array
  | Float32Array | Float64Array;

/** How a level reduces source planes into its Z bins. */
export type ZMode = 'native' | 'mean' | 'sample' | 'max';

/** The volumeZReduction option of the view. */
export type VolumeZReduction = 'auto' | 'none' | 'sample' | 'mean' | 'max';

/** A render level, planned from the source levels by planVolumeLevels. */
export type VolumeLevel = {
  /** Index of the source level that the level reads. */
  source: number;
  /** Number of planes in the source level. */
  sourceDepth: number;
  /** Readable voxels, ZYX, with Z in bins of zFactor planes. */
  dataShape: number[];
  /** Voxels that the shader addresses, ZYX. At least dataShape. */
  shape: number[];
  /** Voxel size relative to level 0, ZYX. */
  ratio: number[];
  zFactor: number;
  yFactor: number;
  xFactor: number;
  zMode: ZMode;
  /** The source plane that a sampled bin reads, relative to the bin. */
  zSampleOffset?: number;
  /** Levels coarser than the coarsest stored one, read from it. */
  isVirtual?: boolean;
  /** The single-brick level, loaded first for every channel. */
  isOverview?: boolean;
};

/** A region of one channel and timepoint: [start, end) ranges along Z, Y and X. */
export type Region = {
  t: number;
  c: number;
  z: [number, number];
  y: [number, number];
  x: [number, number];
};

/** The values of a region, with strides in ZYX order. */
export type RegionResult = {
  data: NumericArray;
  stride: number[];
};

export type ReadOptions = { signal?: AbortSignal };

/** Reads regions of the source levels, and lists the chunks a region reads. */
export type RegionReader = {
  (source: number, region: Region, options?: ReadOptions): Promise<RegionResult>;
  chunkKeys: (source: number, region: Region) => string[];
};

/** What the chunk cache stores: anything with decoded data. */
export type CachedChunk = { data: ArrayBufferView };

export type ChunkCache = {
  load: <T extends CachedChunk>(
    key: string, loader: (signal: AbortSignal) => Promise<T>, options?: ReadOptions,
  ) => Promise<T>;
  isReady: (key: string) => boolean;
  stats: () => { entries: number; bytes: number; loadedBytes: number };
  clear: () => void;
};

/** What reading a source level needs. */
export type SourceArray = Pick<ResolutionLevel, 'shape' | 'chunks' | 'data'>;

/** The fields of a render level that reading its bricks needs. */
export type BrickLevel = Pick<
  VolumeLevel, 'source' | 'sourceDepth' | 'dataShape' | 'shape' | 'zFactor' | 'zMode'
> & Partial<Pick<VolumeLevel, 'yFactor' | 'xFactor' | 'zSampleOffset'>>;

export type CreateRegionReader = (params: {
  arrays: SourceArray[];
  labels: string[];
  cache: Pick<ChunkCache, 'load'>;
}) => RegionReader;

/** A brick of a render level, as the page table addresses it. */
export type BrickAddress = {
  level: number;
  t?: number;
  c?: number;
  bx: number;
  by: number;
  bz: number;
};
