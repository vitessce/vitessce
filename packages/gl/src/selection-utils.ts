import { COORDINATE_SYSTEM } from '@deck.gl/core'; // eslint-disable-line import/no-extraneous-dependencies
import SelectionLayer from './SelectionLayer.js';
import type { ObsLayer } from './SelectionLayer.js';

/**
 * Convert a DeckGL layer ID to a "base" layer ID for selection.
 * @param layerId The layer ID to convert.
 * @returns The base layer ID.
 */
function getBaseLayerId(layerId: string): string {
  return `base-${layerId}`;
}

const onSelectNoop = () => undefined;

/**
 * Construct DeckGL selection layers.
 * @param obsLayers Objects with properties
 * getObsCoords, obsIndex, obsQuadTree, onSelect.
 * @param onSelectionBusy Called with true
 * just before a drawn selection's blocking hit test and application begin,
 * and with false once they finish, so views can show a busy indicator.
 * @returns The array of DeckGL selection layers.
 */
export function getSelectionLayer(
  tool: string | null,
  zoom: number,
  layerId: string,
  obsLayers: ObsLayer[],
  flipY = false,
  onSelectionBusy: ((isBusy: boolean) => void) | null = null,
): SelectionLayer | [] {
  if (!tool) {
    return [];
  }

  const cellBaseLayerId = getBaseLayerId(layerId);
  const editHandlePointRadius = 5 / (zoom + 16);

  return new SelectionLayer({
    id: 'selection',
    flipY,
    obsLayers,
    onSelectionBusy,
    coordinateSystem: COORDINATE_SYSTEM.CARTESIAN,
    selectionType: tool,
    // This onSelect is no longer used since
    // the obsLayers each have their own onSelect.
    onSelect: onSelectNoop,
    layerIds: [cellBaseLayerId],
    getTentativeFillColor: () => [255, 255, 255, 95],
    getTentativeLineColor: () => [143, 143, 143, 255],
    getTentativeLineDashArray: () => [7, 4],
    lineWidthMinPixels: 2,
    lineWidthMaxPixels: 2,
    getEditHandlePointColor: () => [0xff, 0xff, 0xff, 0xff],
    getEditHandlePointRadius: () => editHandlePointRadius,
    editHandlePointRadiusScale: 1,
    editHandlePointRadiusMinPixels: editHandlePointRadius,
    editHandlePointRadiusMaxPixels: 2 * editHandlePointRadius,
  });
}
