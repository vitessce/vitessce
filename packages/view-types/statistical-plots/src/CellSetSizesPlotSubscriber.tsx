import React, { useMemo, useState } from 'react';
import {
  TitleInfo,
  useCoordination, useLoaders,
  useUrls, useReady, useGridItemSize,
  useObsSetsData,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import { isEqual } from 'lodash-es';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import {
  mergeObsSets, treeToSetSizesBySetNames, filterPathsByExpansionAndSelection, findChangedHierarchy,
} from '@vitessce/sets-utils';
import { capitalize } from '@vitessce/utils';
import CellSetSizesPlot from './CellSetSizesPlot.js';
import { useStyles } from './styles.js';

/**
 * A subscriber component for `CellSetSizePlot`,
 * which listens for cell sets data updates and
 * `GRID_RESIZE` events.
 * @param props.removeGridComponent The grid component removal function.
 * @param props.onReady The function to call when the subscriptions
 * have been made.
 * @param props.theme The name of the current Vitessce theme.
 * @param props.title The component title.
 */
export function CellSetSizesPlotSubscriber(props: ViewProps & {
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  title?: string;
  helpText?: string;
}) {
  const {
    coordinationScopes: coordinationScopesRaw,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    theme,
    title: titleOverride,
    helpText = ViewHelpMapping.OBS_SET_SIZES,
    helpViewTypes,
  } = props;

  const { classes } = useStyles();

  const loaders = useLoaders();
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);

  // Get "props" from the coordination space.
  const [{
    dataset,
    obsType,
    obsSetSelection: cellSetSelection,
    obsSetColor: cellSetColor,
    additionalObsSets: additionalCellSets,
    obsSetExpansion: cellSetExpansion,
  }, {
    setObsSetSelection: setCellSetSelection,
    setObsSetColor: setCellSetColor,
  }] = useCoordination(COMPONENT_COORDINATION_TYPES[ViewType.OBS_SET_SIZES], coordinationScopes);

  const title = titleOverride || `${capitalize(obsType)} Set Sizes`;

  const [width, height, containerRef] = useGridItemSize();

  // the name of the hierarchy that was clicked on last
  const [currentHierarchy, setCurrentHierarchy] = useState<string[]>([]);
  // the previous cell set that was selected
  const [prevCellSetSelection, setPrevCellSetSelection] = useState<string[][]>([]);

  // Get data from loaders using the data hooks.
  const [{ obsSets: cellSets }, obsSetsStatus, obsSetsUrls, obsSetsError] = useObsSetsData(
    loaders, dataset, true,
    { setObsSetSelection: setCellSetSelection, setObsSetColor: setCellSetColor },
    { obsSetSelection: cellSetSelection, obsSetColor: cellSetColor },
    { obsType },
  );
  const errors = [
    obsSetsError,
  ];
  const isReady = useReady([obsSetsStatus]);
  const urls = useUrls([obsSetsUrls]);

  const mergedCellSets = useMemo(
    () => mergeObsSets(cellSets, additionalCellSets),
    [cellSets, additionalCellSets],
  );

  const data = useMemo(() => {
    if (cellSetSelection && cellSetColor && mergedCellSets && cellSets) {
      let newHierarchy = currentHierarchy;

      if (cellSetSelection) {
        const changedHierarchy = findChangedHierarchy(prevCellSetSelection, cellSetSelection);
        setPrevCellSetSelection(cellSetSelection);

        if (changedHierarchy) {
          setCurrentHierarchy(changedHierarchy);
          newHierarchy = changedHierarchy;
        }
      }

      const cellSetPaths = filterPathsByExpansionAndSelection(
        mergedCellSets,
        newHierarchy,
        cellSetExpansion,
        cellSetSelection,
      );

      if (mergedCellSets && cellSets && cellSetSelection && cellSetColor) {
        return treeToSetSizesBySetNames(
          mergedCellSets,
          cellSetPaths,
          cellSetSelection,
          cellSetColor,
          theme,
        );
      }
    }
    return [];
  }, [
    mergedCellSets,
    cellSetSelection,
    cellSetExpansion,
    cellSetColor,
    theme,
  ]);

  const onBarSelect = (setNamePath: string[], wasGrayedOut: boolean, selectOnlyEnabled = false) => {
    if (selectOnlyEnabled) {
      setCellSetSelection([setNamePath]);
      return;
    }
    if (!wasGrayedOut) {
      setCellSetSelection((cellSetSelection ?? []).filter(d => !isEqual(d, setNamePath)));
    } else if (wasGrayedOut) {
      setCellSetSelection([...(cellSetSelection ?? []), setNamePath]);
    }
  };

  return (
    <TitleInfo
      title={title}
      closeButtonVisible={closeButtonVisible}
      downloadButtonVisible={downloadButtonVisible}
      removeGridComponent={removeGridComponent}
      urls={urls}
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.OBS_SET_SIZES}
    >
      <div ref={containerRef} className={classes.vegaContainer}>
        <CellSetSizesPlot
          data={data}
          onBarSelect={onBarSelect}
          theme={theme}
          width={width}
          height={height}
          obsType={obsType}
        />
      </div>
    </TitleInfo>
  );
}
