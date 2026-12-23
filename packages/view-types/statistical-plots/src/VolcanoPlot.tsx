/* eslint-disable indent */
/* eslint-disable camelcase */
import React, { useMemo, useEffect, useRef } from 'react';
import { scaleLinear } from 'd3-scale';
import { axisBottom, axisLeft } from 'd3-axis';
import { extent as d3_extent } from 'd3-array';
import { select } from 'd3-selection';
import { capitalize, getDefaultForegroundColor } from '@vitessce/utils';
import type { Theme } from '@vitessce/utils';
import { colorArrayToString } from '@vitessce/sets-utils';
import type { FeatureStatsData, SetColor } from '@vitessce/types';
import { getColorScale, useFilteredVolcanoData } from './utils.js';

type VolcanoPlotProps = {
  theme: Theme;
  width: number | undefined;
  height: number | undefined;
  obsType: string;
  featureType: string;
  obsSetsColumnNameMappingReversed: Record<string, string>;
  sampleSetsColumnNameMappingReversed: Record<string, string>;
  sampleSetSelection: string[][] | null;
  obsSetSelection: string[][] | null;
  obsSetColor: SetColor[] | null;
  sampleSetColor: SetColor[] | null;
  data: FeatureStatsData['featureStats'];
  marginTop?: number;
  marginRight?: number;
  marginLeft?: number;
  marginBottom?: number;
  onFeatureClick: (featureId: string) => void;
  featurePointSignificanceThreshold: number | null;
  featurePointFoldChangeThreshold: number | null;
  featureLabelSignificanceThreshold: number | null;
  featureLabelFoldChangeThreshold: number | null;
};

// Deterministic jitter for points clamped at the top of the y-axis.
// Uses the golden-ratio sequence (index * φ mod 1) which is optimally
// equidistributed — no clustering regardless of how many points there are.
const GOLDEN_RATIO = 0.6180339887498948;
function topJitter(index: number, rangePixels: number) {
  return ((index * GOLDEN_RATIO) % 1) * rangePixels;
}

export default function VolcanoPlot(props: VolcanoPlotProps) {
  const {
    theme,
    width,
    height,
    obsType,
    featureType,
    obsSetsColumnNameMappingReversed,
    sampleSetsColumnNameMappingReversed,
    sampleSetSelection,
    obsSetSelection,
    obsSetColor,
    sampleSetColor,
    data,
    marginTop = 5,
    marginRight = 5,
    marginLeft = 50,
    marginBottom = 50,
    onFeatureClick,
    featurePointSignificanceThreshold,
    featurePointFoldChangeThreshold,
    featureLabelSignificanceThreshold,
    featureLabelFoldChangeThreshold,
  } = props;

  const svgRef = useRef<SVGSVGElement>(null);

  const [computedData, filteredData] = useFilteredVolcanoData({
    data,
    obsSetsColumnNameMappingReversed,
    sampleSetsColumnNameMappingReversed,
    featurePointFoldChangeThreshold,
    featurePointSignificanceThreshold,
    sampleSetSelection,
  });

  const [xExtent, yExtent] = useMemo(() => {
    if (!computedData) {
      return [null, null];
    }
    // The extent of the per-comparison extents (d3.extent skips undefined values).
    const [xMin = NaN, xMax = NaN] = d3_extent(
      computedData.flatMap(d => d3_extent(d.df.logFoldChange.filter(v => Number.isFinite(v))))
        .filter(v => v !== undefined),
    );
    const xAbsMax = Math.max(Math.abs(xMin), Math.abs(xMax));
    const xExtentResult: [number, number] = [-xAbsMax, xAbsMax];

    const [yMin = NaN, yMax = NaN] = d3_extent(
      computedData.flatMap(d => d3_extent(d.df.minusLog10p.filter(v => Number.isFinite(v))))
        .filter(v => v !== undefined),
    );
    const yExtentResult: [number, number] = [yMin, yMax];
    return [xExtentResult, yExtentResult];
  }, [computedData]);

  const [obsSetColorScale, sampleSetColorScale] = useMemo(() => [
    getColorScale(obsSetSelection, obsSetColor, theme),
    getColorScale(sampleSetSelection, sampleSetColor, theme),
  ], [obsSetSelection, sampleSetSelection, sampleSetColor, obsSetColor, theme]);

  useEffect(() => {
    const domElement = svgRef.current;

    const svg = select(domElement);
    svg.selectAll('g').remove();
    if (width === undefined || height === undefined) {
      // The container has not been measured yet.
      return;
    }
    svg
      .attr('width', width)
      .attr('height', height)
      .attr('viewBox', [0, 0, width, height])
      .attr('style', 'font: 10px sans-serif');

    if (!filteredData || !xExtent || !yExtent) {
      return;
    }

    // Render scatterplot
    const innerWidth = width - marginLeft;
    const innerHeight = height - marginBottom;

    const xScale = scaleLinear()
      .range([marginLeft, width - marginRight])
      .domain(xExtent);

    // For the y domain, use the yMin prop
    // to support a use case such as 'Aspect Ratio',
    // where the domain minimum should be 1 rather than 0.
    const yScale = scaleLinear()
      .domain(yExtent)
      .range([innerHeight, marginTop])
      .clamp(true);

    // Add the axes.
    svg.append('g')
      .attr('transform', `translate(0,${height - marginBottom})`)
      .call(axisBottom(xScale));

    svg.append('g')
      .attr('transform', `translate(${marginLeft},0)`)
      .call(axisLeft(yScale));

    // Axis titles
    const titleG = svg.append('g');
    const fgColor = colorArrayToString(
      getDefaultForegroundColor(theme),
    );

    // Y-axis title
    titleG
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('x', -innerHeight / 2)
      .attr('y', 15)
      .attr('transform', 'rotate(-90)')
      .text('-log10 p-value')
      .style('font-size', '12px')
      .style('fill', fgColor);

    // X-axis title
    titleG
      .append('text')
      .attr('text-anchor', 'middle')
      .attr('x', marginLeft + innerWidth / 2)
      .attr('y', height - 10)
      .text('log2 fold-change')
      .style('font-size', '12px')
      .style('fill', fgColor);

    // Horizontal and vertical rules to indicate currently-selected thresholds
    // Vertical lines
    const ruleColor = 'silver';
    const ruleDash = '2,2';
    titleG.append('line')
      .attr('x1', xScale(featurePointFoldChangeThreshold ?? 0))
      .attr('x2', xScale(featurePointFoldChangeThreshold ?? 0))
      .attr('y1', yScale.range()[0])
      .attr('y2', yScale.range()[1])
      .style('stroke', ruleColor)
      .style('stroke-dasharray', ruleDash);
    titleG.append('line')
      .attr('x1', xScale(-(featurePointFoldChangeThreshold ?? 0)))
      .attr('x2', xScale(-(featurePointFoldChangeThreshold ?? 0)))
      .attr('y1', yScale.range()[0])
      .attr('y2', yScale.range()[1])
      .style('stroke', ruleColor)
      .style('stroke-dasharray', ruleDash);
    // Horizontal lines
    titleG.append('line')
      .attr('x1', xScale.range()[0])
      .attr('x2', xScale.range()[1])
      .attr('y1', yScale(-Math.log10(featurePointSignificanceThreshold ?? 0)))
      .attr('y2', yScale(-Math.log10(featurePointSignificanceThreshold ?? 0)))
      .style('stroke', ruleColor)
      .style('stroke-dasharray', ruleDash);

    // Upregulated/downregulated and sampleSet directional indicators.
    const lhsText = sampleSetSelection && sampleSetSelection.length === 2
      ? sampleSetSelection[0].at(-1)
      : '__rest__';

    // eslint-disable-next-line no-nested-ternary
    const rhsText = sampleSetSelection && sampleSetSelection.length === 2
      ? sampleSetSelection[1].at(-1)
      : (obsSetSelection && obsSetSelection.length === 1
        ? obsSetSelection?.[0]?.at(-1)
        : `${capitalize(obsType)} Set`
      );

    titleG
      .append('text')
      .attr('text-anchor', 'start')
      .attr('x', marginLeft)
      .attr('y', height - 10)
      .text(`\u2190 ${lhsText}`)
      .style('font-size', '12px')
      .style('fill', fgColor);

    titleG
      .append('text')
      .attr('text-anchor', 'end')
      .attr('x', marginLeft + innerWidth)
      .attr('y', height - 10)
      .text(`${rhsText} \u2192`)
      .style('font-size', '12px')
      .style('fill', fgColor);

    const g = svg.append('g');

    // Append a circle for each data point.
    filteredData.forEach((comparisonObject) => {
      const obsSetG = g.append('g');

      const { df: rawFilteredDf, metadata } = comparisonObject;
      // Points with a NaN logFoldChange or minusLog10p (e.g. missing/invalid p-value) cannot be
      // positioned on the y-axis, even with clamping/jitter, so drop them here.
      // Note that we still try to position points with -inf or inf values below, just not NaN.
      const filteredDf = rawFilteredDf.filter(d => (
        !Number.isNaN(d.minusLog10p) && !Number.isNaN(d.logFoldChange)
      ));
      const coordinationValues = metadata.coordination_values;

      const rawObsSetPath = coordinationValues.obsSetFilter
        ? coordinationValues.obsSetFilter[0]
        : coordinationValues.obsSetSelection?.[0] ?? [];
      const obsSetPath = [...rawObsSetPath];
      obsSetPath[0] = obsSetsColumnNameMappingReversed[rawObsSetPath[0]];

      const color = obsSetColorScale(obsSetPath) ?? null;

      obsSetG.append('g')
        .selectAll('circle')
        .data(filteredDf)
        .join('circle')
          .attr('cx', d => xScale(d.logFoldChange))
          .attr('cy', (d, i) => yScale(d.minusLog10p) + (!Number.isFinite(d.minusLog10p) ? topJitter(i, 20) : 0))
          .attr('r', 3)
          .attr('opacity', 0.5)
          .attr('fill', color)
          .on('click', (event, d) => {
            onFeatureClick(d.featureId);
          });

      const textElements = obsSetG.append('g')
        .selectAll('text')
        .data(filteredDf)
        .join('text')
          .text(d => d.featureId)
          .attr('text-anchor', d => (d.logFoldChange < 0 ? 'end' : 'start'))
          .attr('x', d => xScale(d.logFoldChange))
          .attr('y', (d, i) => yScale(d.minusLog10p) + (!Number.isFinite(d.minusLog10p) ? topJitter(i, 20) : 0))
          .style('display', d => ((
            Math.abs(d.logFoldChange) < (featureLabelFoldChangeThreshold ?? 5.0)
            || (d.featureSignificance >= (featureLabelSignificanceThreshold ?? 0.01))
          ) ? 'none' : null))
          .attr('fill', color)
          .on('click', (event, d) => {
            onFeatureClick(d.featureId);
          });

      textElements.append('title')
        .text(d => `${featureType}: ${d.featureId}\nin ${obsSetPath?.at(-1)}\nlog2 fold-change: ${d.logFoldChange}\np-value: ${d.featureSignificance}`);
    });
  }, [width, height, theme, sampleSetColor, sampleSetSelection,
    obsSetSelection, obsSetColor, featureType, filteredData,
    xExtent, yExtent, obsType,
    marginLeft, marginBottom, marginTop, marginRight,
    obsSetColorScale, sampleSetColorScale, onFeatureClick,
    featurePointSignificanceThreshold, featurePointFoldChangeThreshold,
    featureLabelSignificanceThreshold, featureLabelFoldChangeThreshold,
    obsSetsColumnNameMappingReversed,
  ]);

  return (
    <svg
      ref={svgRef}
      style={{
        top: 0,
        left: 0,
        width: `${width}px`,
        height: `${height}px`,
        position: 'relative',
      }}
    />
  );
}
