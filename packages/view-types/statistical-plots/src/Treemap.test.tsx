import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import Treemap from './Treemap.js';
import type { ObsCount } from './Treemap.js';
import TreemapOptions from './TreemapOptions.js';

describe('Treemap', () => {
  it('orders the leaves from the largest to the smallest count', () => {
    const obsCounts: ObsCount[] = [
      { obsSetPath: ['Clusters', 'A'], sampleSetPath: null, value: 1 },
      { obsSetPath: ['Clusters', 'B'], sampleSetPath: null, value: 5 },
    ];
    const { container } = render(
      <Treemap
        obsCounts={obsCounts}
        obsColorEncoding="cellSetSelection"
        hierarchyLevels={['obsSet', 'sampleSet']}
        theme="light"
        width={200}
        height={200}
        obsType="cell"
        sampleType="sample"
        obsSetColor={null}
        sampleSetColor={null}
        obsSetSelection={[['Clusters', 'A'], ['Clusters', 'B']]}
        sampleSetSelection={null}
        onNodeClick={vi.fn()}
      />,
    );
    const titles = Array.from(container.querySelectorAll('title'), el => el.textContent);
    expect(titles).toEqual([
      '5 cells in null and ["Clusters","B"]',
      '1 cell in null and ["Clusters","A"]',
    ]);
  });
});

describe('TreemapOptions', () => {
  it('labels the hierarchy level select', () => {
    render(
      <TreemapOptions
        obsType="cell"
        sampleType="sample"
        hierarchyLevels={['obsSet', 'sampleSet']}
        setHierarchyLevels={vi.fn()}
        obsColorEncoding="cellSetSelection"
        setObsColorEncoding={vi.fn()}
      />,
    );
    expect(screen.getByLabelText('Primary Hierarchy Level')).toBeTruthy();
  });
});
