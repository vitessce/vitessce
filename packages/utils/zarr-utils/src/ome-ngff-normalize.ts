import { log } from '@vitessce/globals';
import { flattenOmeAttrs } from './ome-ngff-version.js';

// Vitessce uses the OME-NGFF v0.6 shape of `multiscales` metadata internally
// (named coordinate systems, as introduced by RFC-5). Metadata in earlier
// shapes is converted to the v0.6 shape when it is loaded:
// - v0.1, v0.2: no axes (TCZYX is assumed) and no transformations.
// - v0.3: axes as a list of names.
// - v0.4, v0.5: axes as objects; per-dataset scale/translation
//   transformations; optional multiscale-level scale/translation
//   transformations which apply to every dataset.
// - SpatialData's pre-v0.6 format ("0.4-dev-spatialdata",
//   "0.5-dev-spatialdata", ...): v0.4/v0.5 plus multiscale-level
//   transformations with `input` and `output` coordinate systems
//   which embed their `axes`.
// Reference: https://ngff.openmicroscopy.org/specifications/0.6/index.html

export type NgffAxis = {
  name: string;
  type?: string;
  unit?: string;
  [key: string]: unknown;
};

export type NgffCoordinateSystem = {
  name: string;
  axes: NgffAxis[];
};

export type NgffCoordinateSystemRef = {
  name?: string;
  path?: string | null;
};

export type NgffCoordinateTransformation = {
  type: string;
  input?: NgffCoordinateSystemRef;
  output?: NgffCoordinateSystemRef;
  // The other fields depend on the type, and are not validated.
  [key: string]: unknown;
};

export type NgffDataset = {
  path: string;
  coordinateTransformations: NgffCoordinateTransformation[];
};

export type NgffMultiscale = {
  name?: string;
  version?: string;
  coordinateSystems: NgffCoordinateSystem[];
  datasets: NgffDataset[];
  coordinateTransformations?: NgffCoordinateTransformation[];
  type?: string;
  metadata?: Record<string, unknown>;
};

// The metadata as stored, in the shape of any version. It is not validated,
// so these types declare only the fields that are read here.
type StoredCoordinateSystemRef = NgffCoordinateSystemRef & { axes?: unknown };

type StoredCoordinateTransformation = {
  type: string;
  input?: StoredCoordinateSystemRef;
  output?: StoredCoordinateSystemRef;
  transformations?: StoredCoordinateTransformation[];
  forward?: StoredCoordinateTransformation;
  inverse?: StoredCoordinateTransformation;
  [key: string]: unknown;
};

type StoredMultiscale = {
  coordinateSystems?: { name: string; axes?: unknown }[];
  axes?: unknown;
  datasets?: { path: string; coordinateTransformations?: StoredCoordinateTransformation[] }[];
  coordinateTransformations?: StoredCoordinateTransformation[];
  [key: string]: unknown;
};

// Axes assumed for v0.1 and v0.2, which do not declare axes.
const DEFAULT_AXIS_NAMES = ['t', 'c', 'z', 'y', 'x'];

function getDefaultAxisType(name: string): string {
  if (name === 't') return 'time';
  if (name === 'c') return 'channel';
  return 'space';
}

/**
 * Convert axes from any OME-NGFF version to a list of axis objects.
 * v0.3 axes are names; objects without a `type` get a type based on the name.
 * @param axes The axes, or undefined (v0.1 and v0.2).
 * @returns Axis objects.
 */
export function normalizeNgffAxes(axes: unknown): NgffAxis[] {
  const axesList: (string | NgffAxis)[] = Array.isArray(axes) ? axes : DEFAULT_AXIS_NAMES;
  return axesList.map((axis) => {
    if (typeof axis === 'string') {
      return { name: axis, type: getDefaultAxisType(axis) };
    }
    return { ...axis, type: axis.type ?? getDefaultAxisType(axis.name) };
  });
}

/**
 * Lowercase the axis names of a coordinate system, since downstream code
 * (viv selections, transforms, volume planning) expects t, c, z, y, x.
 * Some writers use T, C, Z, Y, X (e.g. Zebrahub ZSNS003). Names that would
 * collide once lowercased are left unchanged.
 * @param axes Axis objects.
 * @returns Axis objects with lowercased names.
 */
export function lowercaseNgffAxisNames(axes: NgffAxis[]): NgffAxis[] {
  const lowerNames = axes.map(axis => (
    typeof axis.name === 'string' ? axis.name.toLowerCase() : axis.name
  ));
  if (new Set(lowerNames).size !== new Set(axes.map(axis => axis.name)).size) {
    return axes;
  }
  return axes.map((axis, i) => ({ ...axis, name: lowerNames[i] }));
}

function isLocalRef<T extends NgffCoordinateSystemRef>(
  ref: T | undefined,
): ref is T & { name: string } {
  // A reference without a path names a coordinate system in the same group.
  // (With a path, it names one in another group, such as a child label image.)
  return typeof ref?.name === 'string' && (ref.path === undefined || ref.path === null);
}

function axesNamesEqual(a: NgffAxis[], b: NgffAxis[]): boolean {
  return a.length === b.length && a.every((axis, i) => axis.name === b[i].name);
}

/**
 * Collects the coordinate systems that SpatialData's pre-v0.6 format
 * declares inline, as `{ name, axes }` in the `input` and `output` of
 * each transformation, and replaces those with v0.6 `{ name }` references.
 */
function createCoordinateSystemCollector(initial: NgffCoordinateSystem[]) {
  const byName = new Map<string, NgffCoordinateSystem>(
    initial.map(cs => ([cs.name, cs])),
  );

  function register(
    ref: StoredCoordinateSystemRef | undefined,
  ): NgffCoordinateSystemRef | undefined {
    if (!ref || typeof ref !== 'object') return ref;
    if (!isLocalRef(ref) || !Array.isArray(ref.axes)) {
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
      const { axes: _axes, ...rest } = ref;
      return rest;
    }
    const axes = lowercaseNgffAxisNames(normalizeNgffAxes(ref.axes));
    let { name } = ref;
    const existing = byName.get(name);
    if (existing && !axesNamesEqual(existing.axes, axes)) {
      // SpatialData writes intermediate coordinate systems in nested
      // transformations whose names may be reused with other axes.
      // Give them a distinct name, so that each name has a single set of axes.
      name = `${name}[${axes.map(axis => axis.name).join(',')}]`;
    }
    if (!byName.has(name)) {
      byName.set(name, { name, axes });
    }
    return { name };
  }

  function convert(transform: StoredCoordinateTransformation): NgffCoordinateTransformation {
    const result: NgffCoordinateTransformation = { ...transform };
    if ('input' in transform) result.input = register(transform.input);
    if ('output' in transform) result.output = register(transform.output);
    if (Array.isArray(transform.transformations)) {
      result.transformations = transform.transformations.map(convert);
    }
    if (transform.forward) result.forward = convert(transform.forward);
    if (transform.inverse) result.inverse = convert(transform.inverse);
    return result;
  }

  return {
    convert,
    getCoordinateSystems: () => Array.from(byName.values()),
  };
}

/**
 * Compose a list of v0.4 scale/translation transformations into the single
 * dataset transformation allowed by v0.6: an identity, a scale,
 * or a sequence of a scale and a translation.
 * @param transforms v0.4 transformations, applied in order.
 * @param ndim Number of dimensions.
 * @returns A v0.6 transformation, without input/output.
 */
function composeScaleTranslation(
  transforms: StoredCoordinateTransformation[],
  ndim: number,
): NgffCoordinateTransformation {
  const scale = new Array<number>(ndim).fill(1);
  const translation = new Array<number>(ndim).fill(0);
  let hasScale = false;
  transforms.forEach((transform) => {
    if (transform?.type === 'scale' && Array.isArray(transform.scale)) {
      hasScale = true;
      for (let i = 0; i < ndim; i += 1) {
        const factor = transform.scale[i] ?? 1;
        scale[i] *= factor;
        translation[i] *= factor;
      }
    } else if (transform?.type === 'translation' && Array.isArray(transform.translation)) {
      for (let i = 0; i < ndim; i += 1) {
        translation[i] += transform.translation[i] ?? 0;
      }
    } else if (transform?.type !== 'identity') {
      log.warn(`OME-NGFF: ignoring a "${transform?.type}" transformation, since only scale and translation are allowed here before v0.6.`);
    }
  });
  if (translation.some(value => value !== 0)) {
    return {
      type: 'sequence',
      transformations: [
        { type: 'scale', scale },
        { type: 'translation', translation },
      ],
    };
  }
  if (hasScale) {
    return { type: 'scale', scale };
  }
  return { type: 'identity' };
}

/**
 * Convert one element of `multiscales` to the OME-NGFF v0.6 shape.
 * A multiscale which already declares `coordinateSystems` is kept
 * (with lowercased axis names).
 * @param multiscale An element of `multiscales`, from any version.
 * @returns The multiscale in the v0.6 shape.
 */
export function toNgffV06Multiscale(multiscale: StoredMultiscale | undefined): NgffMultiscale {
  if (Array.isArray(multiscale?.coordinateSystems)) {
    return {
      ...(multiscale as NgffMultiscale),
      coordinateSystems: multiscale.coordinateSystems.map(cs => ({
        ...cs,
        axes: lowercaseNgffAxisNames(normalizeNgffAxes(cs.axes)),
      })),
    };
  }

  const {
    axes: rawAxes,
    datasets: rawDatasets = [],
    coordinateTransformations: rawTransforms,
    // Note: we keep the `version` of v0.4 and earlier (no longer part of
    // each multiscale in v0.6), since it identifies SpatialData's format.
    ...rest
  } = multiscale ?? {};
  const axes = lowercaseNgffAxisNames(normalizeNgffAxes(rawAxes));
  const multiscaleTransforms = Array.isArray(rawTransforms) ? rawTransforms : [];

  // Transformations with an input and output coordinate system
  // (SpatialData's pre-v0.6 format) link the intrinsic coordinate system
  // to other coordinate systems, as in v0.6.
  // Those without (v0.4 and v0.5) apply to every dataset, so we compose
  // them with the dataset transformations.
  const linkingTransforms = multiscaleTransforms.filter(t => t?.input && t?.output);
  const datasetLevelTransforms = multiscaleTransforms.filter(t => !(t?.input && t?.output));

  // SpatialData names the intrinsic coordinate system after its axes
  // (e.g. "cyx"), and uses that name as the input of its transformations.
  const linkedInputName = linkingTransforms.find(t => isLocalRef(t.input))?.input?.name;
  const intrinsicName = typeof linkedInputName === 'string'
    ? linkedInputName
    : axes.map(axis => axis.name).join('');

  const collector = createCoordinateSystemCollector([{ name: intrinsicName, axes }]);
  const coordinateTransformations = linkingTransforms.map(collector.convert);

  const datasets: NgffDataset[] = rawDatasets.map(dataset => ({
    ...dataset,
    coordinateTransformations: [{
      ...composeScaleTranslation(
        [...(dataset.coordinateTransformations ?? []), ...datasetLevelTransforms],
        axes.length,
      ),
      input: { path: dataset.path },
      output: { name: intrinsicName },
    }],
  }));

  return {
    ...rest,
    coordinateSystems: collector.getCoordinateSystems(),
    datasets,
    ...(coordinateTransformations.length > 0 ? { coordinateTransformations } : {}),
  };
}

/**
 * Normalize the root attributes of an OME-Zarr image group:
 * hoist the contents of the `ome` key (v0.5+) to the root,
 * and convert every multiscale to the OME-NGFF v0.6 shape.
 * @param rootAttrs Root attributes, as stored.
 * @returns Normalized root attributes.
 */
export function normalizeOmeNgffAttrs<T extends Record<string, unknown>>(rootAttrs: T): T {
  const flatAttrs = flattenOmeAttrs(rootAttrs);
  if (!Array.isArray(flatAttrs?.multiscales)) return flatAttrs;
  return {
    ...flatAttrs,
    multiscales: flatAttrs.multiscales.map(toNgffV06Multiscale),
  };
}

/**
 * Name of the "intrinsic" coordinate system: the output of the dataset
 * transformations. Without datasets (e.g. for SpatialData points and shapes,
 * see normalizeSpatialDataElementTransformations), the first coordinate system.
 * @param multiscale A multiscale (or element) in the v0.6 shape.
 * @returns The name, if any.
 */
export function getIntrinsicCoordinateSystemName(
  multiscale: Partial<NgffMultiscale> | undefined,
): string | undefined {
  const datasetOutput = multiscale?.datasets?.[0]?.coordinateTransformations?.[0]?.output?.name;
  return datasetOutput ?? multiscale?.coordinateSystems?.[0]?.name;
}

/**
 * The intrinsic coordinate system, whose axes correspond to the array dimensions.
 * @param multiscale A multiscale (or element) in the v0.6 shape.
 * @returns The coordinate system, if any.
 */
export function getIntrinsicCoordinateSystem(
  multiscale: Partial<NgffMultiscale> | undefined,
): NgffCoordinateSystem | undefined {
  const name = getIntrinsicCoordinateSystemName(multiscale);
  return multiscale?.coordinateSystems?.find(cs => cs.name === name);
}

/**
 * Convert the axes and transformations of a SpatialData points or shapes
 * element, which are not multiscale images, to the v0.6 shape:
 * the intrinsic coordinate system comes first in `coordinateSystems`.
 * @param element The `axes` and `coordinateTransformations`
 * from the element's attributes.
 * @returns The coordinate systems and transformations in the v0.6 shape.
 */
export function normalizeSpatialDataElementTransformations(
  element: { axes?: unknown; coordinateTransformations?: unknown },
): Pick<NgffMultiscale, 'coordinateSystems' | 'coordinateTransformations'> {
  const { axes: rawAxes, coordinateTransformations: rawTransforms } = element;
  // SpatialData points and shapes have only spatial axes.
  const axes = lowercaseNgffAxisNames(
    normalizeNgffAxes(rawAxes).map(axis => ({ ...axis, type: 'space' })),
  );
  const transforms: StoredCoordinateTransformation[] = Array.isArray(rawTransforms)
    ? rawTransforms
    : [];
  const linkedInputName = transforms.find(t => isLocalRef(t?.input))?.input?.name;
  const intrinsicName = typeof linkedInputName === 'string'
    ? linkedInputName
    : axes.map(axis => axis.name).join('');
  const collector = createCoordinateSystemCollector([{ name: intrinsicName, axes }]);
  const coordinateTransformations = transforms.map(collector.convert);
  return {
    coordinateSystems: collector.getCoordinateSystems(),
    coordinateTransformations,
  };
}

/**
 * Whether the (flattened) root attributes of an image group belong to
 * a SpatialData images or labels element. Older SpatialData objects do not
 * include `spatialdata_attrs`, but mark their OME-NGFF version strings
 * (e.g. "0.4-dev-spatialdata").
 * @param attrs Flattened or normalized root attributes.
 * @returns True for SpatialData elements.
 */
export function isSpatialDataRasterElement(
  attrs: {
    version?: unknown;
    'image-label'?: { version?: unknown };
    multiscales?: { version?: unknown }[];
    [key: string]: unknown;
  } | null | undefined,
): boolean {
  if (!attrs) return false;
  if ('spatialdata_attrs' in attrs || 'channels_metadata' in attrs) return true;
  const versions = [
    attrs.version,
    attrs['image-label']?.version,
    attrs.multiscales?.[0]?.version,
  ];
  return versions.some(version => typeof version === 'string' && version.includes('spatialdata'));
}
