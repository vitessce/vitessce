import { viv } from '@vitessce/gl';
import { Matrix4 } from 'math.gl';

type TypedArray = Parameters<typeof viv.getChannelStats>[0];
type Selection = Record<string, number>;

// The parts of a Viv PixelSource used here.
export type RasterSource = {
  labels: string[];
  shape: number[];
  getRaster(params: { selection: Selection }): Promise<{ data: TypedArray }>;
  meta?: { physicalSizes?: Partial<Record<string, { size: number; unit: string }>> };
};
type Loader = RasterSource | RasterSource[];

type SelectionStats = {
  domain: [number, number];
  slider: [number, number];
  q1: number;
  q3: number;
};

// Returns an rgb string for display, and changes the color (arr)
// to use a grey for light theme + white color or if the colormap is on.
export const toRgbUIString = (
  on: boolean, arr: number[] | null | undefined, theme: string,
) => {
  const color = on || (theme !== 'dark' && arr?.every(i => i === 255))
    ? [220, 220, 220]
    : arr;
  return `rgb(${color})`;
};

/**
 * Ensure that the channel selection object does not have
 * extra dimension keys, as this will cause Viv functions
 * to throw errors about not being able to access the data.
 * @param selection Mapping from dimension label to slice index.
 * @returns The filtered selection.
 */
export function filterSelection(loader: Loader, selection: Selection): Selection {
  if (!selection) {
    return selection;
  }
  const data = Array.isArray(loader) ? loader[loader.length - 1] : loader;
  const { labels } = data;
  return Object.fromEntries(Object.entries(selection).filter(([key]) => labels.includes(key)));
}

// Viv computes NaN or wrong quartiles when the data contains NaN values,
// such as the background of float images, so those values are dropped.
function getChannelStats(data: TypedArray) {
  return viv.getChannelStats(data.filter(Number.isFinite));
}

async function getSingleSelectionStats2D(
  { loader, selection }: { loader: Loader; selection: Selection },
): Promise<SelectionStats> {
  const data = Array.isArray(loader) ? loader[loader.length - 1] : loader;
  const filteredSelection = filterSelection(loader, selection);
  const raster = await data.getRaster({ selection: filteredSelection });
  const selectionStats = getChannelStats(raster.data);
  const {
    domain: [min, max], contrastLimits: [start, end], q1, q3,
  } = selectionStats;
  return {
    domain: [min, max], slider: [start, end], q1, q3,
  };
}

async function getSingleSelectionStats3D(
  { loader, selection }: { loader: Loader; selection: Selection },
): Promise<SelectionStats> {
  const lowResSource = Array.isArray(loader) ? loader[loader.length - 1] : loader;
  const filteredSelection = filterSelection(lowResSource, selection);
  const { shape, labels } = lowResSource;
  const sizeZ = shape[labels.indexOf('z')];
  const raster0 = await lowResSource.getRaster({
    selection: { ...filteredSelection, z: 0 },
  });
  const rasterMid = await lowResSource.getRaster({
    selection: { ...filteredSelection, z: Math.floor(sizeZ / 2) },
  });
  const rasterTop = await lowResSource.getRaster({
    selection: { ...filteredSelection, z: Math.max(0, sizeZ - 1) },
  });
  const stats0 = getChannelStats(raster0.data);
  const statsMid = getChannelStats(rasterMid.data);
  const statsTop = getChannelStats(rasterTop.data);
  return {
    domain: [
      Math.min(stats0.domain[0], statsMid.domain[0], statsTop.domain[0]),
      Math.max(stats0.domain[1], statsMid.domain[1], statsTop.domain[1]),
    ],
    slider: [
      Math.min(
        stats0.contrastLimits[0],
        statsMid.contrastLimits[0],
        statsTop.contrastLimits[0],
      ),
      Math.max(
        stats0.contrastLimits[1],
        statsMid.contrastLimits[1],
        statsTop.contrastLimits[1],
      ),
    ],
    q1: Math.min(stats0.q1, statsMid.q1, statsTop.q1),
    q3: Math.max(stats0.q3, statsMid.q3, statsTop.q3),
  };
}

/**
 * Get bounding cube for a given loader i.e [[0, width], [0, height], [0, depth]]
 * @param loader PixelSource|PixelSource[]
 * @param selection Selection for stats.
 * @param use3d Whether or not to get 3d stats.
 * @returns The domains, sliders and quartiles of each selection.
 */
export const getSingleSelectionStats = async (
  { loader, selection, use3d }: { loader: Loader; selection: Selection; use3d: boolean },
): Promise<SelectionStats> => {
  const getStats = use3d
    ? getSingleSelectionStats3D
    : getSingleSelectionStats2D;
  return getStats({ loader, selection });
};

export const getMultiSelectionStats = async (
  { loader, selections, use3d }: { loader: Loader; selections: Selection[]; use3d: boolean },
) => {
  const stats = await Promise.all(
    selections.map(selection => getSingleSelectionStats({ loader, selection, use3d })),
  );
  const domains = stats.map(stat => stat.domain);
  const sliders = stats.map(stat => stat.slider);
  const q1s = stats.map(stat => stat.q1);
  const q3s = stats.map(stat => stat.q3);
  return { domains, sliders, q1s, q3s };
};

/**
 * Get physical size scaling Matrix4
 * @param loader PixelSource
 * @returns matrix
 */
export function getPhysicalSizeScalingMatrix(loader: Pick<RasterSource, 'meta'>): Matrix4 {
  const { x, y, z } = loader?.meta?.physicalSizes ?? {};
  if (x?.size && y?.size && z?.size) {
    const min = Math.min(z.size, x.size, y.size);
    const ratio = [x.size / min, y.size / min, z.size / min];
    return new Matrix4().scale(ratio);
  }
  return new Matrix4().identity();
}

/**
 * Get bounding cube for a given loader
 * @param loader PixelSource|PixelSource[]
 * @returns [0, width], [0, height], [0, depth]]
 */
export function getBoundingCube(loader: Loader): [number, number][] {
  const source = Array.isArray(loader) ? loader[0] : loader;
  const { shape, labels } = source;
  const physicalSizeScalingMatrix = getPhysicalSizeScalingMatrix(source);
  const xSlice: [number, number] = [0, physicalSizeScalingMatrix[0] * shape[labels.indexOf('x')]];
  const ySlice: [number, number] = [0, physicalSizeScalingMatrix[5] * shape[labels.indexOf('y')]];
  const zSlice: [number, number] = [
    0,
    physicalSizeScalingMatrix[10] * shape[labels.indexOf('z')],
  ];
  return [xSlice, ySlice, zSlice];
}

export function abbreviateNumber(value: number): string {
  // Return an abbreviated representation of value, in 5 characters or less.

  const maxLength = 5;
  let maxNaiveDigits = maxLength;

  /* eslint-disable no-plusplus */
  if (!Number.isInteger(value)) {
    --maxNaiveDigits;
  } // Wasted on "."
  if (value < 1) {
    --maxNaiveDigits;
  } // Wasted on "0."
  /* eslint-disable no-plusplus */

  const naive = Intl.NumberFormat('en-US', {
    maximumSignificantDigits: maxNaiveDigits,
    useGrouping: false,
  }).format(value);
  if (naive.length <= maxLength) return naive;

  // "e+9" consumes 3 characters, so if we even had two significant digits,
  // it would take take us to six characters, including the decimal point.
  return value.toExponential(0);
}
