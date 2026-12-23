import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { baseCoordinationTypeDefs } from '@vitessce/schemas';
import ScatterplotOptions from './ScatterplotOptions.js';

function renderOptions() {
  const setContourColorEncoding = vi.fn();
  render(
    <ScatterplotOptions
      observationsLabel="cell"
      cellRadius={1}
      setCellRadius={vi.fn()}
      cellRadiusMode="auto"
      setCellRadiusMode={vi.fn()}
      cellOpacity={1}
      setCellOpacity={vi.fn()}
      cellOpacityMode="auto"
      setCellOpacityMode={vi.fn()}
      cellSetLabelsVisible={false}
      setCellSetLabelsVisible={vi.fn()}
      cellSetLabelSize={14}
      setCellSetLabelSize={vi.fn()}
      cellSetPolygonsVisible={false}
      setCellSetPolygonsVisible={vi.fn()}
      cellColorEncoding="cellSetSelection"
      setCellColorEncoding={vi.fn()}
      geneExpressionColormap="plasma"
      setGeneExpressionColormap={vi.fn()}
      geneExpressionColormapRange={[0, 1]}
      setGeneExpressionColormapRange={vi.fn()}
      contourColorEncoding="cellSetSelection"
      setContourColorEncoding={setContourColorEncoding}
    />,
  );
  return { setContourColorEncoding };
}

describe('ScatterplotOptions', () => {
  it('offers only contour color encodings that the coordination schema accepts', () => {
    renderOptions();
    const select = screen.getByLabelText('Contour Color Encoding');
    const values = within(select).getAllByRole('option')
      .map(option => option.getAttribute('value'));
    const { schema } = baseCoordinationTypeDefs.contourColorEncoding;
    values.forEach((value) => {
      expect(schema.safeParse(value).success).toBe(true);
    });
  });

  it('sets the contourColor encoding for a static contour color', () => {
    const { setContourColorEncoding } = renderOptions();
    const select = screen.getByLabelText('Contour Color Encoding');
    fireEvent.change(select, { target: { value: 'contourColor' } });
    expect(setContourColorEncoding).toHaveBeenCalledWith('contourColor');
  });
});
