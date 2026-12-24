import type { PickingInfo } from '@deck.gl/core';

export const getCursorWithTool = () => 'crosshair';
export const getCursor = (interactionState: { isDragging: boolean }) => (interactionState.isDragging
  ? 'grabbing' : 'grab'
);

export function getOnHoverCallback(
  obsIndex: string[] | null | undefined,
  setObsHighlight: ((obsId: string | null) => void) | undefined,
  setComponentHover: (() => void) | undefined,
) {
  return (info: PickingInfo) => {
    // Notify the parent component that its child component is
    // the "hover source".
    if (setComponentHover) {
      setComponentHover();
    }
    // deck.gl picks index -1 when the pointer is not over an object.
    if (info.index >= 0 && obsIndex) {
      const obsId = obsIndex[info.index];
      if (setObsHighlight) {
        setObsHighlight(obsId);
      }
    } else if (setObsHighlight) {
      // Clear the currently-hovered cell info by passing null.
      setObsHighlight(null);
    }
  };
}
