import React from 'react';
import type { ReactNode } from 'react';
import { describe, it, expect, afterEach } from 'vitest';
import { renderHook } from '@testing-library/react';
import { QueryParamProvider } from 'use-query-params';
import { WindowHistoryAdapter } from 'use-query-params/adapters/window';
import { useHashOrQueryParam } from './use-query-or-hash-param.js';

function wrapper({ children }: { children?: ReactNode }) {
  return <QueryParamProvider adapter={WindowHistoryAdapter}>{children}</QueryParamProvider>;
}

describe('useHashOrQueryParam', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('reads a query parameter', () => {
    window.history.replaceState(null, '', '/?config=a.json');
    const { result } = renderHook(() => useHashOrQueryParam('config', undefined, 'string'), { wrapper });
    expect(result.current[0]).toEqual('a.json');
    expect(result.current[2]).toBe(false);
  });

  it('returns an error when both the query and hash parameters are provided', () => {
    window.history.replaceState(null, '', '/?config=a.json#?config=b.json');
    const { result } = renderHook(() => useHashOrQueryParam('config', undefined, 'string'), { wrapper });
    expect(result.current[0]).toBeUndefined();
    expect(result.current[2]).toEqual('Both query and hash parameters provided for "config". Please provide only one.');
  });
});
