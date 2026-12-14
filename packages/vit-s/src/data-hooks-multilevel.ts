import { useMemo } from 'react';
import { CoordinationType } from '@vitessce/constants-internal';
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

/**
 * Wrapper around useFeatureSelectionMultiLevel.
 * @returns [featureData, loadedSelections, extents, normData, featureStatus, errors]
 */
export function useSegmentationMultiFeatureSelection(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [
    featureData, loadedSelections, extents, normData, featureStatus, errors,
  ] = useFeatureSelectionMultiLevel(
    loaders, dataset, false, matchOnObj, selections, 2,
  );
  return [featureData, loadedSelections, extents, normData, featureStatus, errors];
}

/**
 * Wrapper around useFeatureSelectionMultiLevel.
 * @returns [featureData, loadedSelections, extents, normData, featureStatus, errors]
 */
export function useSpotMultiFeatureSelection(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [
    featureData, loadedSelections, extents, normData, featureStatus, errors,
  ] = useFeatureSelectionMultiLevel(
    loaders, dataset, false, matchOnObj, selections, 1,
  );
  return [featureData, loadedSelections, extents, normData, featureStatus, errors];
}

/**
 * Wrapper around useObsFeatureMatrixIndicesMultiLevel.
 * @returns [indicesData, status, errors]
 */
export function useSegmentationMultiObsFeatureMatrixIndices(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [indicesData, indicesDataStatus, indicesDataErrors] = useObsFeatureMatrixIndicesMultiLevel(
    loaders, dataset, false, matchOnObj, 2,
  );
  return [indicesData, indicesDataStatus, indicesDataErrors];
}

/**
 * Wrapper around useObsFeatureMatrixIndicesMultiLevel.
 * @returns [indicesData, status, errors]
 */
export function useSpotMultiObsFeatureMatrixIndices(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [indicesData, indicesDataStatus, indicesDataErrors] = useObsFeatureMatrixIndicesMultiLevel(
    loaders, dataset, false, matchOnObj, 1,
  );
  return [indicesData, indicesDataStatus, indicesDataErrors];
}

/**
 * Wrapper around useObsLabelsMultiLevel.
 * @returns [data, status, errors]
 */
export function usePointMultiObsLabels(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [indicesData, indicesDataStatus, indicesDataErrors] = useObsLabelsMultiLevel(
    loaders, dataset, false, matchOnObj, 1,
  );
  return [indicesData, indicesDataStatus, indicesDataErrors];
}

/**
 * Wrapper around useObsFeatureMatrixIndicesMultiLevel.
 * @returns [indicesData, status, errors]
 */
export function usePointMultiObsFeatureMatrixIndices(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [indicesData, indicesDataStatus, indicesDataErrors] = useObsFeatureMatrixIndicesMultiLevel(
    loaders, dataset, false, matchOnObj, 1,
  );
  return [indicesData, indicesDataStatus, indicesDataErrors];
}

/**
 * Wrapper around useObsLocationsMultiLevel.
 * @returns [data, status, errors]
 */
export function useSegmentationMultiObsLocations(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [indicesData, indicesDataStatus, indicesDataErrors] = useObsLocationsMultiLevel(
    loaders, dataset, false, matchOnObj, 2,
  );
  return [indicesData, indicesDataStatus, indicesDataErrors];
}

/**
 * Wrapper around useObsSetsMultiLevel.
 * @returns [data, status, errors]
 */
export function useSegmentationMultiObsSets(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [indicesData, indicesDataStatus, indicesDataErrors] = useObsSetsMultiLevel(
    loaders, dataset, false, matchOnObj, 2,
  );
  return [indicesData, indicesDataStatus, indicesDataErrors];
}

/**
 * Wrapper around useObsColorsMultiLevel.
 * @returns [data, status, errors]
 */
export function useSegmentationMultiObsColors(
  coordinationScopes: Record<string, unknown>, coordinationScopesBy: Record<string, unknown>, loaders: Record<string, unknown>, dataset: string,
): unknown[] {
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
  const [colorsData, colorsDataStatus, colorsDataErrors] = useObsColorsMultiLevel(
    loaders, dataset, false, matchOnObj, 2,
  );
  return [colorsData, colorsDataStatus, colorsDataErrors];
}
