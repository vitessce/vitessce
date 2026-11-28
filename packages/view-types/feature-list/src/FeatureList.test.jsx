import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import FeatureList from './FeatureList.js';

const listProps = {
  width: 120,
  height: 160,
  geneList: ['Gene A', 'Gene B'],
};

describe('FeatureList multi-selection hint', () => {
  it('shows the Shift-click hint and keeps Shift selection working', () => {
    const setGeneSelection = vi.fn();
    render(<FeatureList {...listProps} enableMultiSelect setGeneSelection={setGeneSelection} />);

    expect(screen.getByText('Shift-click to select multiple')).toBeVisible();
    fireEvent.click(screen.getByText('Gene A'));
    fireEvent.keyDown(window, { key: 'Shift', keyCode: 16 });
    fireEvent.click(screen.getByText('Gene B'));
    fireEvent.keyUp(window, { key: 'Shift', keyCode: 16 });
    expect(setGeneSelection).toHaveBeenLastCalledWith(['Gene A', 'Gene B']);
  });

  it('describes multi-selection without Shift when Shift is optional', () => {
    render(<FeatureList {...listProps} enableMultiSelect requireShiftForMultiSelect={false} />);
    expect(screen.getByText('Click to add or remove items')).toBeVisible();
    expect(screen.queryByText(/Shift-click/)).toBeNull();
  });

  it('hides the hint in single-selection mode', () => {
    render(<FeatureList {...listProps} enableMultiSelect={false} />);
    expect(screen.queryByText(/Shift-click|add or remove/)).toBeNull();
  });
});
