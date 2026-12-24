import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import HiGlassLazy from './HiGlassLazy.js';

// The viewConfig listeners that are currently subscribed to the fake HiGlass component.
const viewConfigListeners: unknown[] = vi.hoisted(() => []);

vi.mock('higlass', async () => {
  const { Component } = await import('react');
  class HiGlassComponent extends Component {
    api = {
      on: (event: string, callback: unknown) => viewConfigListeners.push(callback),
      off: (event: string, callback: unknown) => {
        const index = viewConfigListeners.indexOf(callback);
        if (index > -1) {
          viewConfigListeners.splice(index, 1);
        }
      },
    };

    render() {
      return null;
    }
  }
  return { HiGlassComponent };
});
vi.mock('higlass-register', () => ({ default: () => undefined }));
vi.mock('higlass-zarr-datafetchers', () => ({
  ZarrMultivecDataFetcher: { config: {}, urlToStoreRoot: {} },
}));

const containerRef = { current: null };
vi.mock('@vitessce/vit-s', async importOriginal => ({
  ...await importOriginal<Record<string, unknown>>(),
  useCoordinationScopes: (scopes: unknown) => scopes,
  useCoordination: () => [
    {
      genomicZoomX: 0, genomicZoomY: 0, genomicTargetX: 0, genomicTargetY: 0,
    },
    {
      setGenomicZoomX: () => undefined,
      setGenomicZoomY: () => undefined,
      setGenomicTargetX: () => undefined,
      setGenomicTargetY: () => undefined,
    },
  ],
  useGridItemSize: () => [800, 400, containerRef],
}));

describe('HiGlassLazy', () => {
  it('keeps one viewConfig listener when the view re-subscribes', async () => {
    const { rerender } = render(
      <HiGlassLazy coordinationScopes={{}} theme="light" hgViewConfig={{}} height={100} />,
    );
    await waitFor(() => expect(viewConfigListeners.length).toBe(1));
    // A new height re-subscribes the listener, which must replace the previous one.
    rerender(<HiGlassLazy coordinationScopes={{}} theme="light" hgViewConfig={{}} height={200} />);
    expect(viewConfigListeners.length).toBe(1);
  });
});
