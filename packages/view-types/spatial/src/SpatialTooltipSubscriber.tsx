import React from 'react';
import { Tooltip2D, TooltipContent } from '@vitessce/tooltip';
import type { TooltipInfo } from '@vitessce/tooltip';
import { useComponentHover, useComponentViewInfo } from '@vitessce/vit-s';
import type { ViewInfo } from '@vitessce/scatterplot';
import { HOVER_MODE } from './utils.js';
import type { HoverMode } from './utils.js';

type SpatialTooltipSubscriberProps = {
  parentUuid: string;
  obsHighlight?: string | null;
  width: number;
  height: number;
  getObsInfo: (obsId: string, hoverMode: HoverMode | null) => TooltipInfo | null | undefined;
  hoverData: (string | number)[] | null;
  hoverCoord: number[] | null;
  hoverMode: HoverMode | null;
  useHoverInfoForTooltip: boolean;
  getObsIdFromHoverData: (hoverData: (string | number)[] | null) => string | null;
  featureType?: string | null;
  featureLabelsMap?: Map<string, string> | null;
};

export default function SpatialTooltipSubscriber(props: SpatialTooltipSubscriberProps) {
  const {
    parentUuid,
    obsHighlight,
    width,
    height,
    getObsInfo,
    hoverData,
    hoverCoord,
    hoverMode,
    useHoverInfoForTooltip,
    getObsIdFromHoverData,
    featureType,
    featureLabelsMap,
  } = props;

  const sourceUuid = useComponentHover();
  // The spatial view sets its view info in AbstractSpatialOrScatterplot.viewInfoDidUpdate.
  const viewInfo = useComponentViewInfo(parentUuid) as ViewInfo | undefined;

  let cellInfo: TooltipInfo | null | undefined = null;
  let x: number | null = null;
  let y: number | null = null;
  if (hoverMode === HOVER_MODE.MOLECULE_LAYER && hoverData && hoverCoord) {
    // Molecule is hovered, use mouse hover info to position the tooltip.
    const obsId = getObsIdFromHoverData(hoverData);
    if (obsId) {
      [cellInfo, x, y] = [
        getObsInfo(obsId, hoverMode),
        ...(hoverCoord || [null, null]),
      ];
    }
  } else if (
    useHoverInfoForTooltip && getObsIdFromHoverData
    && hoverData && parentUuid === sourceUuid
  ) {
    // No observation centroid coordinates were provided, so use
    // the mouse hover info to position the tooltip.
    const obsId = getObsIdFromHoverData(hoverData);
    if (obsId) {
      [cellInfo, x, y] = [
        getObsInfo(obsId, hoverMode), ...(hoverCoord || [null, null]),
      ];
    }
  } else if (
    !useHoverInfoForTooltip && getObsInfo && obsHighlight
  ) {
    // Observation centroid coordinates were provided, so use
    // those coordinates to position the tooltip.
    const obsId = obsHighlight;
    [cellInfo, x, y] = [
      getObsInfo(obsId, hoverMode),
      ...(viewInfo && viewInfo.projectFromId ? viewInfo.projectFromId(obsId) : [null, null]),
    ];
  }

  return (
    (cellInfo ? (
      <Tooltip2D
        x={x}
        y={y}
        parentUuid={parentUuid}
        sourceUuid={sourceUuid}
        parentWidth={width}
        parentHeight={height}
      >
        <TooltipContent
          info={cellInfo}
          featureType={featureType}
          featureLabelsMap={featureLabelsMap}
        />
      </Tooltip2D>
    ) : null)
  );
}
