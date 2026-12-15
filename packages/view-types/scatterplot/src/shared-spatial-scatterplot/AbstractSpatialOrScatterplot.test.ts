import { describe, it, expect } from 'vitest';
import { deck } from '@vitessce/gl';
import AbstractSpatialOrScatterplot from './AbstractSpatialOrScatterplot.js';
import type { AbstractSpatialOrScatterplotState, ViewState } from './AbstractSpatialOrScatterplot.js';

const transitionInterpolator = new deck.LinearInterpolator();

function getViewState(
  zoom: number, targetX: number, targetY: number, hasTransition: boolean,
): ViewState {
  return {
    zoom,
    target: [targetX, targetY, 0],
    ...(hasTransition ? { transitionDuration: 250, transitionInterpolator } : {}),
  };
}

function getProps(viewState: ViewState) {
  return { uuid: 'test', viewState, setViewState: () => undefined };
}

function createInstance(viewState: ViewState) {
  const instance = new AbstractSpatialOrScatterplot(getProps(viewState));
  // The instance is not mounted, so apply state updates synchronously.
  instance.setState = (nextState) => {
    instance.state = {
      ...instance.state,
      ...nextState as Partial<AbstractSpatialOrScatterplotState>,
    };
  };
  return instance;
}

/** Re-render the unmounted instance with a new viewState prop. */
function setViewStateProp(instance: AbstractSpatialOrScatterplot, viewState: ViewState) {
  Object.assign(instance, { props: getProps(viewState) });
}

/** The parameters of a deck.gl viewState change. */
function change(viewState: ViewState) {
  return { viewId: 'ortho', viewState, interactionState: {} };
}

describe('AbstractSpatialOrScatterplot.getDeckViewState', () => {
  it('passes the transition props to DeckGL to start a transition', () => {
    const instance = createInstance(getViewState(-2, 5, 6, true));
    const deckViewState = instance.getDeckViewState();
    expect(deckViewState.transitionDuration).toEqual(250);
    expect(deckViewState.transitionInterpolator).toBe(transitionInterpolator);
    expect(deckViewState.onTransitionEnd).toBe(instance.onTransitionEnd);
  });

  it('renders the intermediate values during the transition', () => {
    const instance = createInstance(getViewState(-2, 5, 6, true));
    instance.onTransitionStart();
    const intermediateViewState = getViewState(-1, 2, 3, false);
    instance.onViewStateChange(change(intermediateViewState));
    expect(instance.getDeckViewState()).toBe(intermediateViewState);
  });

  it('omits the transition props after the transition ends, so it does not restart', () => {
    const instance = createInstance(getViewState(-2, 5, 6, true));
    instance.onTransitionStart();
    instance.onViewStateChange(change(getViewState(-1.9, 4.8, 5.8, false)));
    instance.onViewStateChange(change(getViewState(-2, 5, 6, false)));
    instance.onTransitionEnd();

    const deckViewState = instance.getDeckViewState();
    expect(deckViewState).toEqual(getViewState(-2, 5, 6, false));
    // Unrelated re-renders keep the transition props in the viewState prop.
    setViewStateProp(instance, getViewState(-2, 5, 6, true));
    expect(instance.getDeckViewState().transitionDuration).toBeUndefined();
  });

  it('omits the transition props after the transition is interrupted', () => {
    const instance = createInstance(getViewState(-2, 5, 6, true));
    instance.onTransitionStart();
    instance.onViewStateChange(change(getViewState(-1, 2, 3, false)));
    instance.onTransitionInterrupt();
    expect(instance.getDeckViewState().transitionDuration).toBeUndefined();
  });

  it('animates a transition to the same values after the view state has changed', () => {
    const instance = createInstance(getViewState(-2, 5, 6, true));
    instance.onTransitionStart();
    instance.onTransitionEnd();
    expect(instance.getDeckViewState().transitionDuration).toBeUndefined();

    // For example, the user pans away from the annotation frame's view state.
    setViewStateProp(instance, getViewState(-2, 7, 6, false));
    expect(instance.getDeckViewState()).toEqual(getViewState(-2, 7, 6, false));

    // The same annotation frame is re-applied.
    setViewStateProp(instance, getViewState(-2, 5, 6, true));
    expect(instance.getDeckViewState().transitionDuration).toEqual(250);
  });
});
