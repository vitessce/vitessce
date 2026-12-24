import React from 'react';
import { Tooltip2D, TooltipContent } from '@vitessce/tooltip';
import { useComponentHover } from '@vitessce/vit-s';
import { capitalize } from '@vitessce/utils';
import { projectToScreen } from './utils.js';
import type {
  ByChannel, ObsSetsData, SegmentationChannelCoordination,
} from './types.js';

type TooltipChildProps = {
  x: number;
  y: number;
  parentUuid: string;
  sourceUuid: string | null | undefined;
  width: number;
  height: number;
  info: Record<string, string>;
  tooltipsVisible: boolean;
  tooltipCrosshairsVisible: boolean;
  featureType?: string | null;
  featureLabelsMap?: Map<string, string> | null;
};

function TooltipChild(props: TooltipChildProps) {
  const {
    x, y, parentUuid, sourceUuid, width, height, info,
    tooltipsVisible, tooltipCrosshairsVisible, featureType, featureLabelsMap,
  } = props;
  const visible = parentUuid === sourceUuid ? tooltipsVisible : tooltipCrosshairsVisible;
  return (visible ? (
    <Tooltip2D
      x={x}
      y={y}
      parentUuid={parentUuid}
      sourceUuid={sourceUuid}
      parentWidth={width}
      parentHeight={height}
    >
      <TooltipContent info={info} featureType={featureType} featureLabelsMap={featureLabelsMap} />
    </Tooltip2D>
  ) : null);
}

function getObsInfo(
  obsSetsData: Pick<ObsSetsData, 'obsSetsMembership'> | null | undefined,
  obsType: string | null | undefined,
  obsId: string,
): Record<string, string> {
  let result: Record<string, string> = { [`${capitalize(obsType)} ID`]: obsId };
  const obsMembership = obsSetsData?.obsSetsMembership?.get(obsId) || [];
  result = {
    ...result,
    ...Object.fromEntries(
      obsMembership.flatMap((path, membershipIndex) => path.slice(1).map((pathEl, elLevel) => [
        // Disambiguate keys when an obsId belongs to more than one group sharing
        // the same top-level tree root (path[0]) -- otherwise multiple memberships
        // generate identical keys ("Pair Types L1"/"L2") and Object.fromEntries
        // silently drops all but the last one.
        `${path[0]}${obsMembership.length > 1 ? ` #${membershipIndex + 1}` : ''}${path.length > 2 ? ` L${elLevel + 1}` : ''}`,
        pathEl,
      ])),
    ),
  };
  return result;
}

type NeuroglancerTooltipSubscriberProps = {
  parentUuid: string;
  width: number;
  height: number;
  hoverCoord: number[] | null;
  getViewProjectionMat?: () => ArrayLike<number> | null | undefined;
  getObsPosition?: (obsId: string) => number[] | null | undefined;
  obsHighlight?: string | null;
  featureType?: string | null;
  featureLabelsMap?: Map<string, string> | null;
  segmentationLayerScopes?: string[];
  segmentationChannelScopesByLayer?: Record<string, string[]>;
  segmentationChannelCoordination?: SegmentationChannelCoordination;
  obsSegmentationsSetsData?: ByChannel<ObsSetsData>;
};

export default function NeuroglancerTooltipSubscriber(props: NeuroglancerTooltipSubscriberProps) {
  const {
    parentUuid,
    width,
    height,
    hoverCoord,
    getViewProjectionMat,
    getObsPosition,
    obsHighlight: viewObsHighlight,
    featureType,
    featureLabelsMap,
    segmentationLayerScopes,
    segmentationChannelScopesByLayer,
    segmentationChannelCoordination,
    obsSegmentationsSetsData,
  } = props;

  const sourceUuid = useComponentHover();
  // NG has no per-id positions, so tooltips
  // are anchored at the projected hover coordinate in the hovered view only.
  const isSource = sourceUuid === parentUuid;
  const mat = getViewProjectionMat?.();
  let yOffset = -30;

  return (
    <>
      {segmentationLayerScopes?.flatMap(layerScope => (
        segmentationChannelScopesByLayer?.[layerScope]?.map((channelScope) => {
          const {
            obsType, obsHighlight: channelObsHighlight,
            tooltipsVisible, tooltipCrosshairsVisible, spatialChannelVisible,
          } = segmentationChannelCoordination?.[0]?.[layerScope]?.[channelScope] ?? {};

          const showTooltip = tooltipsVisible ?? true;
          const showCrosshair = tooltipCrosshairsVisible ?? true;
          // NG drives the view-level obsHighlight
          const obsHighlight = channelObsHighlight ?? viewObsHighlight;
          if (
            !obsHighlight
                        || spatialChannelVisible === false
                        || (!showTooltip && !showCrosshair)
          ) return null;
          const obsInfo = getObsInfo(
            obsSegmentationsSetsData?.[layerScope]?.[channelScope], obsType, String(obsHighlight),
          );
          // Hovered view: cursor position. Other views: highlighted cell's centroid (crosshair),
          // same split as spatialBeta's getXY (hover info vs obsLocations).
          const coord = isSource ? hoverCoord : getObsPosition?.(obsHighlight);
          const xy = coord ? projectToScreen(mat, coord, width, height) : null;
          if (!xy) return null;

          /* eslint-disable no-return-assign */
          return (
            <TooltipChild
              key={`${layerScope}-${channelScope}`}
              parentUuid={parentUuid}
              sourceUuid={sourceUuid}
              tooltipsVisible={showTooltip}
              tooltipCrosshairsVisible={showCrosshair}
              width={width}
              height={height}
              info={obsInfo}
              x={xy[0]}
              // Stack offset only applies to tooltips; crosshairs must sit on the point.
              y={isSource ? xy[1] + (yOffset += (20 + 15 * Object.keys(obsInfo).length)) : xy[1]}
              featureType={featureType}
              featureLabelsMap={featureLabelsMap}
            />
          );
        })
      ))}
    </>
  );
}
