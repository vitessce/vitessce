import React, { useMemo } from 'react';
import type { Theme } from '@vitessce/utils';
import SegmentationChannelController from './SegmentationChannelController.js';
import type {
  SegmentationChannelSetters,
  SegmentationChannelValues,
  SegmentationLayerValues,
} from './coordination-parameters.js';

export default function SegmentationLayerController(props: {
  theme: Theme;
  layerScope: string;
  layerCoordination: SegmentationLayerValues;
  channelScopes: string[] | undefined;
  channelCoordination: Record<string, SegmentationChannelValues>;
  setChannelCoordination: Record<string, SegmentationChannelSetters>;
}) {
  const {
    theme,
    layerScope,
    layerCoordination,
    channelScopes,
    channelCoordination,
    setChannelCoordination,
  } = props;

  // TODO: support per-layer visibility and opacity controls?
  const { spatialLayerLabel } = layerCoordination;

  const reversedChannelScopes = useMemo(() => (
    [...(channelScopes || [])].reverse()
  ), [channelScopes]);

  return (
    <>
      {reversedChannelScopes.map((cScope) => {
        const {
          obsType,
          spatialChannelVisible,
          spatialChannelOpacity,
          spatialChannelColor: color,
          spatialSegmentationFilled: filled,
          spatialSegmentationStrokeWidth: strokeWidth,
          obsColorEncoding,
          featureSelection,
          featureAggregationStrategy,
          featureValueColormap,
          featureValueColormapRange,
          tooltipsVisible,
          tooltipCrosshairsVisible,
          legendVisible,
        } = channelCoordination[cScope];
        const {
          setSpatialChannelVisible,
          setSpatialChannelOpacity,
          setSpatialChannelColor: setColor,
          setSpatialSegmentationFilled: setFilled,
          setSpatialSegmentationStrokeWidth: setStrokeWidth,
          setObsColorEncoding,
          setFeatureAggregationStrategy,
          setFeatureValueColormap,
          setFeatureValueColormapRange,
          setTooltipsVisible,
          setTooltipCrosshairsVisible,
          setLegendVisible,
        } = setChannelCoordination[cScope];

        const obsTypeName = spatialLayerLabel ?? obsType;

        return (
          <SegmentationChannelController
            key={`${layerScope}-${cScope}`}
            theme={theme}
            label={obsTypeName}
            opacity={spatialChannelOpacity}
            setOpacity={setSpatialChannelOpacity}
            visible={spatialChannelVisible}
            setVisible={setSpatialChannelVisible}
            color={color}
            setColor={setColor}
            filled={filled}
            setFilled={setFilled}
            strokeWidth={strokeWidth}
            setStrokeWidth={setStrokeWidth}
            obsColorEncoding={obsColorEncoding}
            featureSelection={featureSelection}
            featureAggregationStrategy={featureAggregationStrategy}
            setFeatureAggregationStrategy={setFeatureAggregationStrategy}
            featureValueColormap={featureValueColormap}
            featureValueColormapRange={featureValueColormapRange}
            setObsColorEncoding={setObsColorEncoding}
            setFeatureValueColormap={setFeatureValueColormap}
            setFeatureValueColormapRange={setFeatureValueColormapRange}
            tooltipsVisible={tooltipsVisible}
            setTooltipsVisible={setTooltipsVisible}
            tooltipCrosshairsVisible={tooltipCrosshairsVisible}
            setTooltipCrosshairsVisible={setTooltipCrosshairsVisible}
            legendVisible={legendVisible}
            setLegendVisible={setLegendVisible}
          />
        );
      })}
    </>
  );
}
