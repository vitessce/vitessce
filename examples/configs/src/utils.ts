import {
  VitessceConfig, hconcat, vconcat,
} from '@vitessce/config';
import {
  ViewType as vt,
  DataType as dt,
  FileType as ft,
  CoordinationType as ct,
} from '@vitessce/constants';
import { Parser } from '@json2csv/plainjs';

export function makeIdsCsvDataUrl(ids: (string | number)[]) {
  const parser = new Parser({ fields: ['id'] });
  const csv = parser.parse(ids.map(id => ({ id })));
  return `data:text/csv,${encodeURIComponent(csv)}`;
}

/**
 * Make a data URL for an obsColors.csv file,
 * with an 'id' column and a 'color' column.
 * @param obsIdToColor Mapping from observation ID
 * to a hex color string, like { cell_1: '#ff0000' }.
 * @returns The data URL.
 */
export function makeColorsCsvDataUrl(obsIdToColor: Record<string, unknown>): string {
  const parser = new Parser({ fields: ['id', 'color'] });
  const csv = parser.parse(
    Object.entries(obsIdToColor).map(([id, color]) => ({ id, color })),
  );
  return `data:text/csv,${encodeURIComponent(csv)}`;
}

/**
 * Make a data URL for a JSON file, such as an annotationStory.json file.
 * @param obj The object to serialize as JSON.
 * @returns The data URL.
 */
export function makeJsonDataUrl(obj: Record<string, unknown>): string {
  return `data:application/json,${encodeURIComponent(JSON.stringify(obj))}`;
}

// Exported because used by the cypress tests: They route API requests to the fixtures instead.
export const urlPrefix = 'https://data-1.vitessce.io/0.0.31/master_release';

export function makeDatasetNameToJsonFiles(datasetPrefix: string) {
  return (name: string) => ({
    type: name,
    fileType: `${name}.json`,
    url: `${urlPrefix}/${datasetPrefix}/${datasetPrefix}.${name}.json`,
  });
}

export function getS3Url(datasetPrefix: string, name: string) {
  return `${urlPrefix}/${datasetPrefix}/${datasetPrefix}.${name}.json`;
}

export const vapi = {
  VitessceConfig,
  hconcat,
  vconcat,
  vt,
  dt,
  ft,
  ct,
};

/**
 * Make a config that shows one radiology image
 * in spatialBeta and layerControllerBeta views.
 * @param name The config and dataset name.
 * @param file The file definition.
 * @returns The view config.
 */
export function makeRadiologyConfig(
  name: string, file: Record<string, unknown>,
): Record<string, unknown> {
  return {
    version: '1.0.16',
    name,
    datasets: [{ uid: 'volume', name, files: [file] }],
    initStrategy: 'auto',
    coordinationSpace: {},
    layout: [
      {
        component: 'spatialBeta', x: 0, y: 0, w: 8, h: 12,
      },
      {
        component: 'layerControllerBeta', x: 8, y: 0, w: 4, h: 12,
      },
    ],
  };
}
