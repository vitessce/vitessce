import { describe, it, expect, vi } from 'vitest';
import type { PickingInfo } from '@deck.gl/core';
import { getOnHoverCallback } from './cursor.js';

function pick(index: number) {
  return { index } as PickingInfo;
}

describe('getOnHoverCallback', () => {
  it('highlights the hovered obs, including the first one', () => {
    const setObsHighlight = vi.fn();
    const onHover = getOnHoverCallback(['a', 'b'], setObsHighlight, undefined);
    onHover(pick(0));
    expect(setObsHighlight).toHaveBeenLastCalledWith('a');
    onHover(pick(1));
    expect(setObsHighlight).toHaveBeenLastCalledWith('b');
  });

  it('clears the highlight when no obs is hovered', () => {
    const setObsHighlight = vi.fn();
    const setComponentHover = vi.fn();
    const onHover = getOnHoverCallback(['a', 'b'], setObsHighlight, setComponentHover);
    onHover(pick(-1));
    expect(setObsHighlight).toHaveBeenLastCalledWith(null);
    expect(setComponentHover).toHaveBeenCalled();
  });
});
