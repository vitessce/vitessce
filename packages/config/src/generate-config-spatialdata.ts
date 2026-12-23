import { normalizeOmeNgffAttrs, getIntrinsicCoordinateSystemName } from '@vitessce/zarr-utils';
import type { NgffMultiscale } from '@vitessce/zarr-utils';
import { hconcat, vconcat } from './VitessceConfig.js';
import { AbstractAutoConfig } from './generate-config-helpers.js';
import type { VitessceConfig, VitessceConfigDataset } from './VitessceConfig.js';

/**
 * Get the name of the first coordinate system (other than the intrinsic one)
 * that the transformations of a SpatialData image or labels element link to.
 * @param attrs Attributes of a SpatialData element.
 * @returns The coordinate system name.
 */
function getFirstLinkedCoordinateSystem(
  attrs: Record<string, unknown> | undefined,
): string | undefined {
  // Images and labels, in the OME-NGFF v0.6 shape.
  const { multiscales } = normalizeOmeNgffAttrs(attrs ?? {}) as { multiscales?: NgffMultiscale[] };
  const multiscale = multiscales?.[0];
  if (!multiscale) return undefined;
  const intrinsicName = getIntrinsicCoordinateSystemName(multiscale);
  const names = (multiscale.coordinateTransformations ?? [])
    .flatMap(ct => [ct.input, ct.output])
    .filter(ref => ref && !ref.path)
    .map(ref => ref?.name);
  return names.find(name => name !== intrinsicName);
}

export class SpatialDataAutoConfig extends AbstractAutoConfig {
  getOptions() {
    const zmetadata = this.zmetadata ?? [];
    type ElementOptions = { path: string; coordinateSystem: unknown };
    const options: {
      image?: ElementOptions;
      obsSegmentations?: ElementOptions;
      obsFeatureMatrix?: { path: string };
      obsSets?: Record<string, unknown>;
    } = {};

    const availableElements = zmetadata.filter(({ path }) => {
      const relPath = path.substring(1);
      return relPath.match(/^(tables|table|images|labels|shapes|points)\/([^/]*)$/);
    });

    availableElements.forEach(({ path, attrs }) => {
      const relPath = path.substring(1);

      const firstCoordinateSystem = getFirstLinkedCoordinateSystem(attrs);

      // Handle image elements.
      if (relPath.match(/^(images)\/([^/]*)$/)) {
        options.image = {
          path: relPath,
          coordinateSystem: firstCoordinateSystem,
          // TODO: support a fileUid property in the schema?
        };
      }
      // Handle labels elements.
      if (relPath.match(/^(labels)\/([^/]*)$/)) {
        options.obsSegmentations = {
          path: relPath,
          coordinateSystem: firstCoordinateSystem,
          // TODO: support a fileUid property in the schema?
        };

        // TODO: check which table annotates these labels.
      }

      // Handle shapes elements.
      if (relPath.match(/^(shapes)\/([^/]*)$/)) {
        // TODO: check if shapes are circles or polygons
        // to determine which Vitessce data type to use.
        options.obsSegmentations = {
          path: relPath,
          coordinateSystem: firstCoordinateSystem,
        };

        // TODO: check which table annotates these shapes.
      }

      // Handle point elements.
      /* TODO: uncomment once points are more scalable
      if (relPath.match(/^(points)\/([^/]*)$/)) {
        options.obsPoints = {
          path: relPath,
          coordinateSystem: firstCoordinateSystem,
        };

        // TODO: check which table annotates these shapes.
      }
      */

      // Handle table elements.
      if (relPath.match(/^(tables|table)\/([^/]*)$/)) {
        // Identify all sub-paths within this table element.
        const tableEls = zmetadata.filter(({ path: subpath }) => subpath.startsWith(path));

        // Check if the table contains an X array.
        const hasX = tableEls.find(el => el.path === `${path}/X`);
        if (hasX) {
          options.obsFeatureMatrix = {
            path: hasX.path.substring(1),
            // region: null,
          };
        }

        // Check if the table contains an obs dataframe.
        /* TODO: uncomment once logic for checking num. unique categories
        const hasObs = tableEls.find(el => el.path === `${path}/obs`);
        if (hasObs) {
          const columnOrder = hasObs.attrs?.['column-order'];
          // Use the columns of this dataframe to configure the obsSets.
          options.obsSets = {
            // region: null,
            tablePath: relPath,
            obsSets: columnOrder.map(c => ({
              // TODO: determine whether this column is string/categorical.
              // TODO: determine whether this column contains too many
              // categories to make sense to consider a cell set.
              path: `${hasObs.path.substring(1)}/${c}`,
              name: c,
            })),
          };
        }
        */
      }
    });

    return options;
  }

  addFiles(vc: VitessceConfig, dataset: VitessceConfigDataset) {
    const { url, fileType } = this;
    dataset.addFile({
      url,
      fileType,
      options: this.getOptions(),
      // TODO: coordination values?
    });
  }

  // eslint-disable-next-line class-methods-use-this
  addViews(vc: VitessceConfig, dataset: VitessceConfigDataset) {
    const options = this.getOptions();

    // Add spatialBeta/layerControllerBeta views.
    const spatialView = vc.addView(dataset, 'spatialBeta');
    const lcView = vc.addView(dataset, 'layerControllerBeta');

    const controlViews = [lcView];
    // If obsSets are present, add obsSets view.
    if (options.obsSets) {
      const obsSets = vc.addView(dataset, 'obsSets');
      controlViews.push(obsSets);
    }
    // If obsFeatureMatrix is present, add featureList view.
    if (options.obsFeatureMatrix) {
      const featureList = vc.addView(dataset, 'featureList');
      controlViews.push(featureList);
    }

    // TODO: set up coordination stuff here?

    // Layout.
    vc.layout(hconcat(spatialView, vconcat(...controlViews)));
  }
}
