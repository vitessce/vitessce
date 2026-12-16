import React from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { UncontrolledLauncher } from './UncontrolledLauncher.js';

describe('UncontrolledLauncher', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('shows the error for a parameter given as both a query and hash parameter', () => {
    window.history.replaceState(null, '', '/?config=a.json#?config=b.json');
    render(<UncontrolledLauncher />);
    expect(screen.getByRole('alert').textContent)
      .toContain('Both query and hash parameters provided for "config".');
  });

  it('shows an error for conflicting parameters', () => {
    window.history.replaceState(null, '', '/?config=a.json&source=b.zarr');
    render(<UncontrolledLauncher />);
    expect(screen.getByRole('alert').textContent)
      .toContain('Provide only one of the "example", "config" and "source" parameters.');
  });
});
