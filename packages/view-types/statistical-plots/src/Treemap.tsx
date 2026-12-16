/* eslint-disable indent */
/* eslint-disable camelcase */
import React, { useMemo, useEffect, useRef } from 'react';
import { select } from 'd3-selection';
import { treemap, treemapBinary, hierarchy as d3_hierarchy } from 'd3-hierarchy';
import type { HierarchyRectangularNode } from 'd3-hierarchy';
import { rollup as d3_rollup } from 'd3-array';
import { isEqual } from 'lodash-es';
import { pluralize as plur } from '@vitessce/utils';
import type { Theme } from '@vitessce/utils';
import type { SetColor } from '@vitessce/types';
import type { CoordinationValueOf } from '@vitessce/schemas';
import { getColorScale } from './utils.js';

/** A selected set path, or null when there is no selection. */
type StratumKey = string[] | null;

export type HierarchyLevels = NonNullable<CoordinationValueOf<'hierarchyLevels'>>;

export type ObsCount = {
  obsSetPath: StratumKey;
  sampleSetPath: StratumKey;
  value: number;
};

type CountMap = Map<StratumKey, Map<StratumKey, number>>;
// d3.hierarchy represents the nodes of a Map as [key, value] tuples,
// with [undefined, map] as the root.
type TreemapNode = readonly [StratumKey | undefined, CountMap | Map<StratumKey, number> | number];

type TreemapProps = {
  obsCounts: ObsCount[];
  obsColorEncoding: CoordinationValueOf<'obsColorEncoding'>;
  hierarchyLevels: HierarchyLevels;
  theme: Theme;
  width: number | undefined;
  height: number | undefined;
  obsType: string;
  sampleType: string | null;
  obsSetColor: SetColor[] | null;
  sampleSetColor: SetColor[] | null;
  obsSetSelection: string[][] | null;
  sampleSetSelection: string[][] | null;
  marginTop?: number;
  marginRight?: number;
  marginLeft?: number;
  marginBottom?: number;
  onNodeClick: (obsSetPath: string[]) => void;
};

function getCount(node: TreemapNode) {
  return typeof node[1] === 'number' ? node[1] : 0;
}

// Based on Observable's built-in DOM.uid function.
// This is intended to be used with SVG clipPaths
// which require a unique href value to reference
// other elements contained in the DOM.
function uidGenerator(prefix: string) {
  let i = 0;
  return () => {
    i += 1;
    return { id: `${prefix}-${i}`, href: `#${prefix}-${i}` };
  };
}

/**
 * Renders a treemap plot using D3.
 * References:
 * - https://observablehq.com/@d3/treemap-component
 * - https://observablehq.com/@d3/treemap-stratify
 * - https://observablehq.com/@d3/json-treemap
 * - https://observablehq.com/@d3/nested-treemap
 */
export default function Treemap(props: TreemapProps) {
  const {
    obsCounts,
    obsColorEncoding,
    hierarchyLevels,
    theme,
    width,
    height,
    obsType,
    sampleType,
    obsSetColor,
    sampleSetColor,
    obsSetSelection,
    sampleSetSelection,
    marginTop = 5,
    marginRight = 5,
    marginLeft = 80,
    marginBottom,
    onNodeClick,
  } = props;

  const hierarchyData = useMemo(() => {
    // Support both sampleSet->obsSet and
    // obsSet->sampleSet hierarchy modes
    if (!obsCounts) {
      return null;
    }
    let map: CountMap;
    if (isEqual(hierarchyLevels, ['sampleSet', 'obsSet'])) {
      map = d3_rollup(
        obsCounts,
        D => D[0].value,
        d => d.sampleSetPath,
        d => d.obsSetPath,
      );
    } else if (isEqual(hierarchyLevels, ['obsSet', 'sampleSet'])) {
      map = d3_rollup(
        obsCounts,
        D => D[0].value,
        d => d.obsSetPath,
        d => d.sampleSetPath,
      );
    } else {
      throw new Error('Unexpected levels value.');
    }
    const root: TreemapNode = [undefined, map];
    return d3_hierarchy(root, d => (d[1] instanceof Map ? d[1] : null));
  }, [obsCounts, hierarchyLevels]);

  const [obsSetColorScale, sampleSetColorScale] = useMemo(() => [
      getColorScale(obsSetSelection, obsSetColor, theme),
      getColorScale(sampleSetSelection, sampleSetColor, theme),
    ], [obsSetSelection, sampleSetSelection, sampleSetColor, obsSetColor, theme]);

  const treemapLeaves = useMemo(() => {
    if (!hierarchyData) {
      return null;
    }
    const treemapFunc = treemap<TreemapNode>()
      .tile(treemapBinary)
      .size([width ?? 0, height ?? 0])
      .padding(1)
      .round(true);

    // The nodes are [key, value] tuples,
    // so `.sum` reads the cell count of each leaf from `d[1]`.
    // Reference: https://d3js.org/d3-hierarchy/hierarchy#hierarchy
    const treemapLayout = treemapFunc(hierarchyData
      .sum(getCount)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0)));
    return treemapLayout.leaves();
  }, [hierarchyData, width, height]);

  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    const domElement = svgRef.current;

    if (!width || !height) {
      return;
    }

    const svg = select(domElement);
    svg.selectAll('g').remove();
    svg
      .attr('width', width)
      .attr('height', height)
      .attr('viewBox', [0, 0, width, height])
      .attr('style', 'font: 10px sans-serif');

    if (!treemapLeaves || !obsSetSelection) {
      return;
    }

    // Add a group for each leaf of the hierarchy.
    const leaf = svg.selectAll('g')
      .data(treemapLeaves)
      .join('g')
        .attr('transform', d => `translate(${d.x0},${d.y0})`);

    // Append a tooltip.
    leaf.append('title')
        .text((d) => {
          const cellCount = getCount(d.data);
          const primaryPathString = JSON.stringify(d.data[0]);
          const secondaryPathString = JSON.stringify(d.parent?.data[0]);
          return `${cellCount.toLocaleString()} ${plur(obsType, cellCount)} in ${primaryPathString} and ${secondaryPathString}`;
        });

    const getLeafUid = uidGenerator('leaf');
    const getClipUid = uidGenerator('clip');

    const colorScale = obsColorEncoding === 'sampleSetSelection'
      ? sampleSetColorScale
      : obsSetColorScale;
    const getPathForColoring = (d: HierarchyRectangularNode<TreemapNode>) => (
      // eslint-disable-next-line no-nested-ternary
      obsColorEncoding === 'sampleSetSelection'
        ? (hierarchyLevels[0] === 'obsSet' ? d.data?.[0] : d.parent?.data?.[0])
        : (hierarchyLevels[0] === 'sampleSet' ? d.data?.[0] : d.parent?.data?.[0])
    );

    // Append a color rectangle for each leaf.
    // Each leaf gets unique ids for its rectangle and clipPath.
    const leafUids = treemapLeaves.map(() => getLeafUid());
    const clipUids = treemapLeaves.map(() => getClipUid());

    leaf.append('rect')
        .attr('id', (d, i) => leafUids[i].id)
        .attr('fill', (d) => {
          const path = getPathForColoring(d);
          return (path && colorScale(path)) ?? null;
        })
        .attr('fill-opacity', 0.8)
        .attr('width', d => d.x1 - d.x0)
        .attr('height', d => d.y1 - d.y0)
        .on('click', (e, d) => {
          const obsSetPath = (hierarchyLevels[0] === 'obsSet'
            ? d.parent?.data?.[0]
            : d.data?.[0]
          );
          if (obsSetPath) {
            onNodeClick(obsSetPath);
          }
        });

    // Append a clipPath to ensure text does not overflow.
    leaf.append('clipPath')
        .attr('id', (d, i) => clipUids[i].id)
      .append('use')
        .attr('xlink:href', (d, i) => leafUids[i].href);

    const hasSampleSetSelection = Array.isArray(sampleSetSelection);

    // Append multiline text.
    leaf.append('text')
        .attr('clip-path', (d, i) => `url(${clipUids[i].href})`)
      .selectAll('tspan')
      .data(d => ([
        // Each element in this array corresponds to a line of text.
        ...(
          hasSampleSetSelection
          ? ([
            d.data?.[0]?.at(-1),
            d.parent?.data?.[0]?.at(-1),
          ]) : ([
            // Only use the cell set name
            // for the line of text
            // (since no sample set selection)
            hierarchyLevels[0] === 'obsSet'
              ? d.parent?.data?.[0]?.at(-1)
              : d.data?.[0]?.at(-1),
          ])
        ),
        `${getCount(d.data).toLocaleString()} ${plur(obsType, getCount(d.data))}`,
      ]))
      .join('tspan')
        .attr('x', 3)
        // eslint-disable-next-line no-unused-vars
        .attr('y', (d, i, nodes) => `${Number(i === nodes.length - 1) * 0.3 + 1.1 + i * 0.9}em`)
        .text(d => d ?? null);
  }, [width, height, marginLeft, marginBottom, theme, marginTop, marginRight,
    obsType, sampleType, treemapLeaves, sampleSetColor, sampleSetSelection,
    obsSetSelection, obsSetColor, obsSetColorScale, sampleSetColorScale,
    obsColorEncoding, hierarchyLevels, onNodeClick,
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
