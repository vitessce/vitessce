/* eslint-disable no-return-assign */
import React from 'react';
import { Tooltip2D, TooltipContent } from '@vitessce/tooltip';
import type { TooltipInfo } from '@vitessce/tooltip';
import { useComponentHover, useComponentViewInfo } from '@vitessce/vit-s';
import type { ViewInfo } from '@vitessce/scatterplot';
import type { MatrixResult } from '@vitessce/types';
import { capitalize } from '@vitessce/utils';
import { filterObsMembershipForTooltip } from '@vitessce/sets-utils';
import type {
  ByChannel,
  ByLayer,
  ImageLayerCoordination,
  ObsLocationsData,
  ObsSetsData,
  PointLayerCoordination,
  PointsLayerData,
  SegmentationChannelCoordination,
  SpotLayerCoordination,
  SpotsLayerData,
} from './types.js';

type TooltipChildProps = {
  x: number | null;
  y: number | null;
  parentUuid: string;
  sourceUuid?: string | null;
  width: number;
  height: number;
  info: TooltipInfo;
  tooltipsVisible?: boolean;
  tooltipCrosshairsVisible?: boolean;
  featureType?: string | null;
  featureLabelsMap?: Map<string, string> | null;
};

function TooltipChild(props: TooltipChildProps) {
  const {
    x, y,
    parentUuid,
    sourceUuid,
    width, height,
    info,
    tooltipsVisible,
    tooltipCrosshairsVisible,
    featureType,
    featureLabelsMap,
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
      <TooltipContent
        info={info}
        featureType={featureType}
        featureLabelsMap={featureLabelsMap}
      />
    </Tooltip2D>
  ) : null);
}

function getXY(
  obsHighlight: string,
  viewInfo: ViewInfo | undefined,
  obsIndex: string[] | null | undefined,
  obsLocations: MatrixResult | null | undefined,
  useHoverInfoForTooltip: boolean,
  projectedHoverCoord: number[] | null | undefined,
): [number, number] | null {
  const hasObsCoordinates = useHoverInfoForTooltip ? true : (obsIndex && obsLocations);
  if (!hasObsCoordinates) return null;
  const obsI = obsIndex?.indexOf(obsHighlight) ?? -1;
  if (obsIndex && obsI < 0) return null;
  const obsCoord = [obsLocations?.data[0][obsI] || 0, obsLocations?.data[1][obsI] || 0, 0];
  const xy = useHoverInfoForTooltip ? projectedHoverCoord : viewInfo?.project(obsCoord);
  // Without a projection, there is no position for the tooltip.
  if (!xy) return null;
  return [xy[0], xy[1]];
}

function getObsInfo(
  obsSetsData: ObsSetsData | undefined,
  obsType: string | undefined,
  obsId: string,
  obsSetSelection: string[][] | null | undefined,
  tooltipObsSetsMode: 'all' | 'selected' | undefined,
): TooltipInfo {
  let result: TooltipInfo = {
    [`${capitalize(obsType)} ID`]: obsId,
  };
  if (obsSetsData?.obsSetsMembership) {
    const obsMembership = obsSetsData.obsSetsMembership.get(obsId) || [];
    if (obsMembership) {
      result = {
        ...result,
        ...Object.fromEntries(
          filterObsMembershipForTooltip(
            obsMembership, obsSetSelection ?? null, tooltipObsSetsMode,
          ).flatMap(path => path.slice(1).map((pathEl, elLevel) => [
            `${path[0]}${path.length > 2 ? ` L${elLevel + 1}` : ''}`,
            pathEl,
          ])),
        ),
      };
    }
  }
  return result;
}

type SpatialTooltipSubscriberProps = {
  parentUuid: string;
  width: number;
  height: number;
  hoverCoord: number[] | null;
  featureType?: string | null;
  featureLabelsMap?: Map<string, string> | null;

  // Points
  obsPoints?: ByLayer<PointsLayerData>;
  pointLayerScopes?: string[];
  pointLayerCoordination?: PointLayerCoordination;

  // Spots
  obsSpots?: ByLayer<SpotsLayerData>;
  spotLayerScopes?: string[];
  spotLayerCoordination?: SpotLayerCoordination;

  // Segmentations
  obsSegmentationsLocations?: ByChannel<ObsLocationsData>;
  segmentationLayerScopes?: string[];
  segmentationChannelScopesByLayer?: Record<string, string[]>;
  segmentationChannelCoordination?: SegmentationChannelCoordination;
  obsSegmentationsSetsData?: ByChannel<ObsSetsData>;

  // Images
  imageLayerScopes?: string[];
  imageLayerCoordination?: ImageLayerCoordination;
};

export default function SpatialTooltipSubscriber(props: SpatialTooltipSubscriberProps) {
  const {
    parentUuid,
    width,
    height,
    hoverCoord,
    featureType,
    featureLabelsMap,

    // Points
    obsPoints,
    pointLayerScopes,
    pointLayerCoordination,

    // Spots
    obsSpots,
    spotLayerScopes,
    spotLayerCoordination,

    // Segmentations
    obsSegmentationsLocations,
    segmentationLayerScopes,
    segmentationChannelScopesByLayer,
    segmentationChannelCoordination,
    obsSegmentationsSetsData,

    // Images
    imageLayerScopes,
    imageLayerCoordination,
  } = props;

  const sourceUuid = useComponentHover();
  // The spatial view sets its view info in AbstractSpatialOrScatterplot.viewInfoDidUpdate.
  const viewInfo = useComponentViewInfo(parentUuid) as ViewInfo | undefined;

  // Should hover position be used for tooltips?
  // If there are centroids for each observation, then we can use those
  // to position tooltips. However if there are not centroids,
  // the other option is to use the mouse location.
  const useHoverInfoForTooltip = sourceUuid === parentUuid && !!hoverCoord;
  const projectedHoverCoord = useHoverInfoForTooltip && hoverCoord
    ? viewInfo?.project(hoverCoord)
    : null;

  let yOffset = -30;

  return (
    <>
      {projectedHoverCoord && imageLayerScopes?.map((layerScope) => {
        const {
          pixelHighlight, tooltipsVisible, spatialLayerVisible,
        } = imageLayerCoordination?.[0]?.[layerScope] || {};
        return (tooltipsVisible && pixelHighlight && spatialLayerVisible ? (
          <TooltipChild
            key={layerScope}
            parentUuid={parentUuid}
            sourceUuid={sourceUuid}
            width={width}
            height={height}
            info={{
              'Pixel Value': JSON.stringify(pixelHighlight),
            }}
            x={projectedHoverCoord[0]}
            y={projectedHoverCoord[1] + (yOffset += 30)}
            featureType={featureType}
            featureLabelsMap={featureLabelsMap}
          />
        ) : null);
      })}
      {segmentationLayerScopes?.flatMap(layerScope => (
        segmentationChannelScopesByLayer?.[layerScope]?.map((channelScope) => {
          const {
            obsType, obsHighlight, tooltipsVisible, tooltipCrosshairsVisible, spatialChannelVisible,
            obsSetSelection, tooltipObsSetsMode,
          } = segmentationChannelCoordination?.[0]
            ?.[layerScope]?.[channelScope] || {};
          if (
            !obsHighlight
            || !spatialChannelVisible
            || (!tooltipsVisible && !tooltipCrosshairsVisible)
          ) return null;
          const obsSetsData = obsSegmentationsSetsData?.[layerScope]?.[channelScope];
          const obsInfo = getObsInfo(
            obsSetsData, obsType, obsHighlight, obsSetSelection, tooltipObsSetsMode,
          );
          const { obsIndex, obsLocations } = obsSegmentationsLocations
            ?.[layerScope]?.[channelScope] || {};
          const xy = getXY(
            obsHighlight, viewInfo, obsIndex, obsLocations,
            useHoverInfoForTooltip, projectedHoverCoord,
          );
          if (!xy) return null;
          const [x, y] = xy;
          return (
            <TooltipChild
              key={`${layerScope}-${channelScope}`}
              parentUuid={parentUuid}
              sourceUuid={sourceUuid}
              tooltipsVisible={tooltipsVisible}
              tooltipCrosshairsVisible={tooltipCrosshairsVisible}
              width={width}
              height={height}
              info={obsInfo}
              x={x}
              y={y + (yOffset += (20 + 15 * Object.keys(obsInfo).length))}
              featureType={featureType}
              featureLabelsMap={featureLabelsMap}
            />
          );
        })
      ))}
      {spotLayerScopes?.map((layerScope) => {
        const {
          obsType, obsHighlight, tooltipsVisible, tooltipCrosshairsVisible, spatialLayerVisible,
        } = spotLayerCoordination?.[0]?.[layerScope] || {};
        if (
          !obsHighlight
          || !spatialLayerVisible
          || (!tooltipsVisible && !tooltipCrosshairsVisible)
        ) return null;
        const { obsIndex, obsSpots: obsLocations } = obsSpots?.[layerScope] || {};
        const xy = getXY(
          obsHighlight, viewInfo, obsIndex, obsLocations,
          useHoverInfoForTooltip, projectedHoverCoord,
        );
        if (!xy) return null;
        const [x, y] = xy;
        return (
          <TooltipChild
            key={layerScope}
            parentUuid={parentUuid}
            sourceUuid={sourceUuid}
            tooltipsVisible={tooltipsVisible}
            tooltipCrosshairsVisible={tooltipCrosshairsVisible}
            width={width}
            height={height}
            info={{
              [`${capitalize(obsType)} ID`]: obsHighlight,
            }}
            x={x}
            y={y + (yOffset += 30)}
            featureType={featureType}
            featureLabelsMap={featureLabelsMap}
          />
        );
      })}
      {pointLayerScopes?.map((layerScope) => {
        const {
          obsType, obsHighlight, tooltipsVisible, tooltipCrosshairsVisible, spatialLayerVisible,
        } = pointLayerCoordination?.[0]?.[layerScope] || {};
        if (
          !obsHighlight
          || !spatialLayerVisible
          || (!tooltipsVisible && !tooltipCrosshairsVisible)
        ) return null;
        const { obsIndex, obsPoints: obsLocations } = obsPoints?.[layerScope] || {};
        const xy = getXY(
          obsHighlight, viewInfo, obsIndex, obsLocations,
          useHoverInfoForTooltip, projectedHoverCoord,
        );
        if (!xy) return null;
        const [x, y] = xy;
        return (
          <TooltipChild
            key={layerScope}
            parentUuid={parentUuid}
            sourceUuid={sourceUuid}
            tooltipsVisible={tooltipsVisible}
            tooltipCrosshairsVisible={tooltipCrosshairsVisible}
            width={width}
            height={height}
            info={{
              [`${capitalize(obsType)} ID`]: obsHighlight,
            }}
            x={x}
            y={y + (yOffset += 30)}
            featureType={featureType}
            featureLabelsMap={featureLabelsMap}
          />
        );
      })}
    </>
  );
}
