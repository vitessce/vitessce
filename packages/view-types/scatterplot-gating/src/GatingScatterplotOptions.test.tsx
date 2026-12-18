import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { VALUE_TRANSFORM_OPTIONS } from '@vitessce/utils';
import GatingScatterplotOptions from './GatingScatterplotOptions.js';

function renderOptions() {
  const setCoefficient = vi.fn();
  render(
    <GatingScatterplotOptions
      featureType="gene"
      gatingFeatureSelectionX={null}
      setGatingFeatureSelectionX={vi.fn()}
      gatingFeatureSelectionY={null}
      setGatingFeatureSelectionY={vi.fn()}
      gatingFeatureValueTransform="arcsinh"
      setGatingFeatureValueTransform={vi.fn()}
      gatingFeatureValueTransformCoefficient={1}
      setGatingFeatureValueTransformCoefficient={setCoefficient}
      geneSelectOptions={['A', 'B']}
      transformOptions={VALUE_TRANSFORM_OPTIONS}
    />,
  );
  const input = screen.getByRole<HTMLInputElement>('spinbutton');
  return { setCoefficient, input };
}

describe('GatingScatterplotOptions', () => {
  it('stores the transform coefficient as a number', () => {
    const { setCoefficient, input } = renderOptions();
    fireEvent.change(input, { target: { value: '5' } });
    expect(setCoefficient).toHaveBeenCalledWith(5);
  });

  it('keeps the coefficient while the input is empty, then restores it on blur', () => {
    const { setCoefficient, input } = renderOptions();
    fireEvent.change(input, { target: { value: '' } });
    expect(setCoefficient).not.toHaveBeenCalled();
    expect(input.value).toBe('');
    fireEvent.blur(input);
    expect(input.value).toBe('1');
  });
});
