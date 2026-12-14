import { useRef } from 'react';

/**
 * A variant of useMemo that accepts a custom equality function
 * to determine whether the dependencies have changed.
 * @param factory - Function that computes the memoized value.
 * @param dependencies - The useMemo dependencies.
 * @param customIsEqual - Custom equality function,
 * which receives the previous and next dependencies and returns true if they are considered equal.
 * @returns The memoized value.
 */
export function useMemoCustomComparison<T, D>(
  factory: () => T, dependencies: D, customIsEqual: (prevDeps: D, nextDeps: D) => boolean,
): T {
  const ref = useRef<{ deps: D; value: T }>(undefined);

  if (ref.current === undefined || !customIsEqual(ref.current.deps, dependencies)) {
    ref.current = { deps: dependencies, value: factory() };
  }

  return ref.current.value;
}

/** The value at a path of keys into nested objects and arrays, or undefined. */
function getPath(value: unknown, path: (string | number)[]): unknown {
  return path.reduce<unknown>(
    (obj, key) => (obj !== null && typeof obj === 'object' ? Reflect.get(obj, key) : undefined),
    value,
  );
}

function diffPath(prevDeps: unknown, nextDeps: unknown, path: (string | number)[]) {
  return getPath(prevDeps, path) !== getPath(nextDeps, path);
}

function diffPathWithKeys(
  prevDeps: unknown, nextDeps: unknown, path: (string | number)[], keys: string[],
) {
  return keys.some(k => diffPath(prevDeps, nextDeps, [...path, k]));
}

// Comparison utilties inspired by componentDidUpdate in spatial-beta/Spatial.js:
export const shallowDiff = (prevDeps: unknown, nextDeps: unknown, depName: string) => (
  diffPath(prevDeps, nextDeps, [depName])
);
export const shallowDiffByLayer = (
  prevDeps: unknown, nextDeps: unknown, depName: string, scopeName: string,
) => diffPath(prevDeps, nextDeps, [depName, scopeName]);
// Rather than checking equality of the entire object,
// here, we only shallowly compare the specific properties that are relevant.
export const shallowDiffByLayerWithKeys = (
  prevDeps: unknown, nextDeps: unknown, depName: string, scopeName: string, keys: string[],
) => diffPathWithKeys(prevDeps, nextDeps, [depName, scopeName], keys);
export const shallowDiffByChannel = (
  prevDeps: unknown, nextDeps: unknown, depName: string, firstName: string, secondName: string,
) => diffPath(prevDeps, nextDeps, [depName, firstName, secondName]);
export const shallowDiffByChannelWithKeys = (
  prevDeps: unknown, nextDeps: unknown, depName: string, firstName: string, secondName: string,
  keys: string[],
) => diffPathWithKeys(prevDeps, nextDeps, [depName, firstName, secondName], keys);
export const shallowDiffByLayerCoordination = (
  prevDeps: unknown, nextDeps: unknown, depName: string, layerScope: string,
) => diffPath(prevDeps, nextDeps, [depName, 0, layerScope]);
export const shallowDiffByLayerCoordinationWithKeys = (
  prevDeps: unknown, nextDeps: unknown, depName: string, layerScope: string, keys: string[],
) => diffPathWithKeys(prevDeps, nextDeps, [depName, 0, layerScope], keys);
export const shallowDiffByChannelCoordination = (
  prevDeps: unknown, nextDeps: unknown, depName: string, layerScope: string, channelScope: string,
) => diffPath(prevDeps, nextDeps, [depName, 0, layerScope, channelScope]);
export const shallowDiffByChannelCoordinationWithKeys = (
  prevDeps: unknown, nextDeps: unknown, depName: string, layerScope: string, channelScope: string,
  keys: string[],
) => diffPathWithKeys(prevDeps, nextDeps, [depName, 0, layerScope, channelScope], keys);
