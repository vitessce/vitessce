import React from 'react';
import { Tooltip2D, TooltipContent } from '@vitessce/tooltip';
import type { TooltipInfo } from '@vitessce/tooltip';
import { useComponentHover, useComponentViewInfo } from '@vitessce/vit-s';
import type { ViewInfo } from './shared-spatial-scatterplot/AbstractSpatialOrScatterplot.js';

type ScatterplotTooltipSubscriberProps = {
  parentUuid: string;
  obsHighlight?: string | null;
  width: number;
  height: number;
  getObsInfo?: ((obsId: string) => TooltipInfo | null | undefined) | null;
  featureType?: string | null;
  featureLabelsMap?: Map<string, string> | null;
};

export default function ScatterplotTooltipSubscriber(props: ScatterplotTooltipSubscriberProps) {
  const {
    parentUuid,
    obsHighlight,
    width,
    height,
    getObsInfo,
    featureType,
    featureLabelsMap,
  } = props;

  const sourceUuid = useComponentHover();
  // The scatterplot sets its view info in AbstractSpatialOrScatterplot.viewInfoDidUpdate.
  const viewInfo = useComponentViewInfo(parentUuid) as ViewInfo | undefined;

  const cellInfo = (obsHighlight && getObsInfo ? getObsInfo(obsHighlight) : null);
  const [x, y] = (obsHighlight && getObsInfo && viewInfo?.projectFromId
    ? viewInfo.projectFromId(obsHighlight)
    : [null, null]);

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
