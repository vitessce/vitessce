import { useMemo } from 'react';
import { CoordinationType } from '@vitessce/constants-internal';
import type { CoordinationScopes, CoordinationScopesBy } from '@vitessce/types';
import {
  useComplexCoordination,
  useComplexCoordinationSecondary,
} from './state/hooks.js';
import {
  useFeatureSelectionMultiLevel,
  useObsFeatureMatrixIndicesMultiLevel,
  useObsLocationsMultiLevel,
  useObsSetsMultiLevel,
  useObsLabelsMultiLevel,
  useObsColorsMultiLevel,
} from './data-hooks-multilevel-utils.js';
import type { Loaders } from './vitessce-grid-utils.js';

/**
 * Wrapper around useFeatureSelectionMultiLevel.
 * @returns [featureData, loadedSelections, extents, normData, featureStatus, errors]
 */
export function useSegmentationMultiFeatureSelection(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const obsFeatureMatrixCoordination = useComplexCoordinationSecondary(
    [
      CoordinationType.OBS_TYPE,
      CoordinationType.FEATURE_TYPE,
      CoordinationType.FEATURE_VALUE_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
    CoordinationType.SEGMENTATION_CHANNEL,
  );
  const featureSelectionCoordination = useComplexCoordinationSecondary(
    [
      CoordinationType.FEATURE_SELECTION,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
    CoordinationType.SEGMENTATION_CHANNEL,
  );
  const matchOnObj = useMemo(() => obsFeatureMatrixCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  const useMemoDependency = Object.values(featureSelectionCoordination[0] || {})
    .flatMap(layerVal => Object.values(layerVal).map(cVal => cVal.featureSelection));
  const selections = useMemo(() => Object.fromEntries(
    Object.entries(featureSelectionCoordination[0])
      .map(([layerScope, layerVal]) => ([
        layerScope,
        Object.fromEntries(
          Object.entries(layerVal)
            .map(([cScope, cVal]) => ([cScope, cVal.featureSelection])),
        ),
      ])),
  ),
  // Need to execute this more frequently, whenever the featureSelections update.
  [coordinationScopes, coordinationScopesBy,
    // We need to ensure there are always the same number of
    // entries in the full dependency array.
    JSON.stringify(useMemoDependency.length > 0 ? useMemoDependency : [null]),
  ]);
  return useFeatureSelectionMultiLevel(
    loaders, dataset, false, matchOnObj, selections, 2,
  );
}

/**
 * Wrapper around useFeatureSelectionMultiLevel.
 * @returns [featureData, loadedSelections, extents, normData, featureStatus, errors]
 */
export function useSpotMultiFeatureSelection(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const obsFeatureMatrixCoordination = useComplexCoordination(
    [
      CoordinationType.OBS_TYPE,
      CoordinationType.FEATURE_TYPE,
      CoordinationType.FEATURE_VALUE_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SPOT_LAYER,
  );
  const featureSelectionCoordination = useComplexCoordination(
    [
      CoordinationType.FEATURE_SELECTION,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SPOT_LAYER,
  );
  const matchOnObj = useMemo(() => obsFeatureMatrixCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  const selections = useMemo(() => Object.fromEntries(
    Object.entries(featureSelectionCoordination[0])
      .map(([layerScope, layerVal]) => ([
        layerScope,
        layerVal.featureSelection,
      ])),
  ),
  // Need to execute this more frequently, whenever the featureSelections update.
  [coordinationScopes, coordinationScopesBy,
    JSON.stringify(Object.values(featureSelectionCoordination[0] || {})
      .flatMap(layerVal => layerVal.featureSelection)),
  ]);
  return useFeatureSelectionMultiLevel(
    loaders, dataset, false, matchOnObj, selections, 1,
  );
}

/**
 * Wrapper around useObsFeatureMatrixIndicesMultiLevel.
 * @returns [indicesData, status, errors]
 */
export function useSegmentationMultiObsFeatureMatrixIndices(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const obsFeatureMatrixCoordination = useComplexCoordinationSecondary(
    [
      CoordinationType.OBS_TYPE,
      CoordinationType.FEATURE_TYPE,
      CoordinationType.FEATURE_VALUE_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
    CoordinationType.SEGMENTATION_CHANNEL,
  );
  const matchOnObj = useMemo(() => obsFeatureMatrixCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useObsFeatureMatrixIndicesMultiLevel(
    loaders, dataset, false, matchOnObj, 2,
  );
}

/**
 * Wrapper around useObsFeatureMatrixIndicesMultiLevel.
 * @returns [indicesData, status, errors]
 */
export function useSpotMultiObsFeatureMatrixIndices(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const obsFeatureMatrixCoordination = useComplexCoordination(
    [
      CoordinationType.OBS_TYPE,
      CoordinationType.FEATURE_TYPE,
      CoordinationType.FEATURE_VALUE_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SPOT_LAYER,
  );
  const matchOnObj = useMemo(() => obsFeatureMatrixCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useObsFeatureMatrixIndicesMultiLevel(
    loaders, dataset, false, matchOnObj, 1,
  );
}

/**
 * Wrapper around useObsLabelsMultiLevel.
 * @returns [data, status, errors]
 */
export function usePointMultiObsLabels(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const obsLabelsCoordination = useComplexCoordination(
    [
      CoordinationType.OBS_TYPE,
      CoordinationType.OBS_LABELS_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.POINT_LAYER,
  );
  const matchOnObj = useMemo(() => obsLabelsCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useObsLabelsMultiLevel(
    loaders, dataset, false, matchOnObj, 1,
  );
}

/**
 * Wrapper around useObsFeatureMatrixIndicesMultiLevel.
 * @returns [indicesData, status, errors]
 */
export function usePointMultiObsFeatureMatrixIndices(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const obsFeatureMatrixCoordination = useComplexCoordination(
    [
      // We currently do not specify obsType or featureValueType here,
      // since for points we are only interested in the var table
      // to get the info about each feature (gene).
      CoordinationType.FEATURE_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.POINT_LAYER,
  );
  const matchOnObj = useMemo(() => obsFeatureMatrixCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useObsFeatureMatrixIndicesMultiLevel(
    loaders, dataset, false, matchOnObj, 1,
  );
}

/**
 * Wrapper around useObsLocationsMultiLevel.
 * @returns [data, status, errors]
 */
export function useSegmentationMultiObsLocations(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const obsTypeCoordination = useComplexCoordinationSecondary(
    [
      CoordinationType.OBS_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
    CoordinationType.SEGMENTATION_CHANNEL,
  );
  const matchOnObj = useMemo(() => obsTypeCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useObsLocationsMultiLevel(
    loaders, dataset, false, matchOnObj, 2,
  );
}

/**
 * Wrapper around useObsSetsMultiLevel.
 * @returns [data, status, errors]
 */
export function useSegmentationMultiObsSets(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const obsTypeCoordination = useComplexCoordinationSecondary(
    [
      CoordinationType.OBS_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
    CoordinationType.SEGMENTATION_CHANNEL,
  );
  const matchOnObj = useMemo(() => obsTypeCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useObsSetsMultiLevel(
    loaders, dataset, false, matchOnObj, 2,
  );
}

/**
 * Wrapper around useObsColorsMultiLevel.
 * @returns [data, status, errors]
 */
export function useSegmentationMultiObsColors(
  coordinationScopes: CoordinationScopes, coordinationScopesBy: CoordinationScopesBy,
  loaders: Loaders, dataset: string | null,
) {
  const obsTypeCoordination = useComplexCoordinationSecondary(
    [
      CoordinationType.OBS_TYPE,
    ],
    coordinationScopes,
    coordinationScopesBy,
    CoordinationType.SEGMENTATION_LAYER,
    CoordinationType.SEGMENTATION_CHANNEL,
  );
  const matchOnObj = useMemo(() => obsTypeCoordination[0],
    // imageCoordination reference changes each render,
    // use coordinationScopes and coordinationScopesBy which are
    // indirect dependencies here.
    [coordinationScopes, coordinationScopesBy]);
  return useObsColorsMultiLevel(
    loaders, dataset, false, matchOnObj, 2,
  );
}
