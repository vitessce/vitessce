import React from 'react';
import { Tooltip2D, TooltipContent } from '@vitessce/tooltip';
import { useComponentHover, useComponentViewInfo } from '@vitessce/vit-s';
import type { TooltipInfo } from '@vitessce/tooltip';
import type { HeatmapViewInfo } from './Heatmap.js';

type HeatmapTooltipSubscriberProps = {
  parentUuid: string;
  width: number;
  height: number;
  transpose: boolean | undefined;
  getObsInfo: ((obsId: string) => TooltipInfo | null | undefined) | null;
  getFeatureInfo: (featureId: string) => TooltipInfo | null;
  obsHighlight: string | null;
  featureHighlight: string | null;
  featureType: string;
  featureLabelsMap: Map<string, string> | null | undefined;
};

export default function HeatmapTooltipSubscriber(props: HeatmapTooltipSubscriberProps) {
  const {
    parentUuid,
    width, height, transpose,
    getObsInfo, getFeatureInfo,
    obsHighlight, featureHighlight,
    featureType,
    featureLabelsMap,
  } = props;

  const sourceUuid = useComponentHover();
  const viewInfo = useComponentViewInfo(parentUuid) as HeatmapViewInfo | undefined;

  const [cellInfo, cellCoord] = (obsHighlight && getObsInfo ? (
    [
      getObsInfo(obsHighlight),
      (viewInfo && viewInfo.projectFromId
        ? viewInfo.projectFromId(obsHighlight, null)[(transpose ? 0 : 1)]
        : null),
    ]
  ) : ([null, null]));

  const [geneInfo, geneCoord] = (featureHighlight && getFeatureInfo ? (
    [
      getFeatureInfo(featureHighlight),
      (viewInfo && viewInfo.projectFromId
        ? viewInfo.projectFromId(null, featureHighlight)[(transpose ? 1 : 0)]
        : null),
    ]
  ) : ([null, null]));

  const x = (transpose ? cellCoord : geneCoord);
  const y = (transpose ? geneCoord : cellCoord);

  return (
    (cellInfo || geneInfo ? (
      <Tooltip2D
        x={x}
        y={y}
        parentUuid={parentUuid}
        parentWidth={width}
        parentHeight={height}
        sourceUuid={sourceUuid}
      >
        <TooltipContent
          info={{ ...geneInfo, ...cellInfo }}
          featureType={featureType}
          featureLabelsMap={featureLabelsMap}
        />
      </Tooltip2D>
    ) : null)
  );
}
