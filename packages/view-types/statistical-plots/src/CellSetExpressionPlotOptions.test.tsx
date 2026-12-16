import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { VALUE_TRANSFORM_OPTIONS } from '@vitessce/utils';
import CellSetExpressionPlotOptions from './CellSetExpressionPlotOptions.js';

function renderOptions() {
  const setCoefficient = vi.fn();
  render(
    <CellSetExpressionPlotOptions
      featureValueTransform="log1p"
      setFeatureValueTransform={vi.fn()}
      featureValueTransformCoefficient={1}
      setFeatureValueTransformCoefficient={setCoefficient}
      transformOptions={VALUE_TRANSFORM_OPTIONS}
    />,
  );
  const input = screen.getByRole<HTMLInputElement>('spinbutton');
  return { setCoefficient, input };
}

describe('CellSetExpressionPlotOptions', () => {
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

  it('does not pass the label shrink prop to the input element', () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    renderOptions();
    expect(consoleError).not.toHaveBeenCalled();
    consoleError.mockRestore();
  });
});
