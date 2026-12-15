import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import FeatureListOptions from './FeatureListOptions.js';

describe('FeatureListOptions', () => {
  it('styles the alternate IDs checkbox like the other plot option checkboxes', () => {
    render(
      <FeatureListOptions
        featureListSort="alphabetical"
        setFeatureListSort={() => undefined}
        featureListSortKey="featureLabels"
        setFeatureListSortKey={() => undefined}
        showFeatureTable={false}
        setShowFeatureTable={() => undefined}
        hasFeatureLabels
        primaryColumnName="Gene ID"
      />,
    );
    const input = screen.getByLabelText('Show or hide alternative feature ids');
    // The checkbox class of usePlotOptionsStyles sets a 3px padding.
    expect(input.parentElement && getComputedStyle(input.parentElement).padding).toBe('3px');
  });
});
