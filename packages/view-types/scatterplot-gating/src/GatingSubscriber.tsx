import React, {
  useState, useEffect, useCallback, useMemo, useDeferredValue,
} from 'react';
import { extent } from 'd3-array';
import { isEqual } from 'lodash-es';
import {
  pluralize as plur,
  capitalize, commaNumber,
  getValueTransformFunction, VALUE_TRANSFORM_OPTIONS,
} from '@vitessce/utils';
import {
  TitleInfo,
  useDeckCanvasSize, useReady, useUrls,
  useUint8FeatureSelection,
  useExpressionValueGetter,
  useObsSetsData,
  useFeatureSelection,
  useObsFeatureMatrixIndices,
  useCoordination,
  useInitialCoordination,
  useLoaders,
  useSetComponentHover,
  useSetComponentViewInfo,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import {
  getCellSetPolygons, mergeObsSets, setObsSelection, treeToColorIndicesArray,
  colorIndicesFromCodes,
} from '@vitessce/sets-utils';
import {
  Scatterplot, ScatterplotTooltipSubscriber, ScatterplotOptions,
  getPointSizeDevicePixels,
  getPointOpacity,
  EmptyMessage,
} from '@vitessce/scatterplot';
import type { DeckRef } from '@vitessce/scatterplot';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import GatingScatterplotOptions from './GatingScatterplotOptions.js';

type CellSetPolygon = ReturnType<typeof getCellSetPolygons>[number];

/** The view state that the recenter button restores. */
type OriginalViewState = { target: number[]; zoom: number | null };

type GatingSubscriberProps = Omit<ViewProps, 'uuid'> & {
  uuid: string;
  title?: string;
  closeButtonVisible?: boolean;
  downloadButtonVisible?: boolean;
  disableTooltip?: boolean;
  helpText?: string;
  averageFillDensity?: number;
};

/**
   * A subscriber component for the gating scatterplot.
   * @param props.uuid The unique identifier for this component.
   * @param props.theme The current theme name.
   * @param props.coordinationScopes The mapping from coordination types to coordination
   * scopes.
   * @param props.disableTooltip Should the tooltip be disabled?
   * @param props.removeGridComponent The callback function to pass to TitleInfo,
   * to call when the component has been removed from the grid.
   * @param props.averageFillDensity Override the average fill density calculation
   * when using dynamic opacity mode.
   */
export function GatingSubscriber(props: GatingSubscriberProps) {
  const {
    uuid,
    coordinationScopes: coordinationScopesRaw,
    closeButtonVisible,
    downloadButtonVisible,
    removeGridComponent,
    theme,
    disableTooltip = false,
    title: titleOverride,
    // Average fill density for dynamic opacity calculation.
    averageFillDensity,
    helpText = ViewHelpMapping.GATING,
    helpViewTypes,
  } = props;

  const loaders = useLoaders();
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);
  const setComponentHover = useSetComponentHover();
  const setComponentViewInfo = useSetComponentViewInfo(uuid);

  // Get "props" from the coordination space.
  const [{
    dataset,
    obsType,
    featureType,
    featureValueType,
    embeddingZoom: zoom,
    embeddingTargetX: targetX,
    embeddingTargetY: targetY,
    embeddingTargetZ: targetZ,
    obsFilter: cellFilter,
    obsHighlight: cellHighlight,
    obsSetSelection: cellSetSelection,
    obsSetColor: cellSetColor,
    obsColorEncoding: cellColorEncoding,
    additionalObsSets: additionalCellSets,
    embeddingObsSetPolygonsVisible: cellSetPolygonsVisible,
    embeddingObsSetLabelsVisible: cellSetLabelsVisible,
    embeddingObsSetLabelSize: cellSetLabelSize,
    embeddingObsRadius: cellRadiusFixed,
    embeddingObsRadiusMode: cellRadiusMode,
    embeddingObsOpacity: cellOpacityFixed,
    embeddingObsOpacityMode: cellOpacityMode,
    featureValueColormap: geneExpressionColormap,
    featureValueColormapRange: geneExpressionColormapRange,
    featureSelection: gatingFeatureSelectionColor,
    featureValueTransform,
    featureValueTransformCoefficient,
    gatingFeatureSelectionX,
    gatingFeatureSelectionY,
  }, {
    setEmbeddingZoom: setZoom,
    setEmbeddingTargetX: setTargetX,
    setEmbeddingTargetY: setTargetY,
    setEmbeddingTargetZ: setTargetZ,
    setObsSetSelection: setCellSetSelection,
    setObsHighlight: setCellHighlight,
    setObsSetColor: setCellSetColor,
    setObsColorEncoding: setCellColorEncoding,
    setAdditionalObsSets: setAdditionalCellSets,
    setEmbeddingObsSetPolygonsVisible: setCellSetPolygonsVisible,
    setEmbeddingObsSetLabelsVisible: setCellSetLabelsVisible,
    setEmbeddingObsSetLabelSize: setCellSetLabelSize,
    setEmbeddingObsRadius: setCellRadiusFixed,
    setEmbeddingObsRadiusMode: setCellRadiusMode,
    setEmbeddingObsOpacity: setCellOpacityFixed,
    setEmbeddingObsOpacityMode: setCellOpacityMode,
    setFeatureValueColormap: setGeneExpressionColormap,
    setFeatureValueColormapRange: setGeneExpressionColormapRange,
    setFeatureValueTransform,
    setFeatureValueTransformCoefficient,
    setGatingFeatureSelectionX,
    setGatingFeatureSelectionY,
  }] = useCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.GATING],
    coordinationScopes,
  );

  const {
    embeddingZoom: initialZoom,
    embeddingTargetX: initialTargetX,
    embeddingTargetY: initialTargetY,
  } = useInitialCoordination(
    COMPONENT_COORDINATION_TYPES[ViewType.GATING], coordinationScopes,
  );

  const [width, height, deckRef] = useDeckCanvasSize<DeckRef>();

  const title = useMemo(() => {
    if (titleOverride) {
      return titleOverride;
    }
    if (!(gatingFeatureSelectionX && gatingFeatureSelectionY)) {
      return 'Gating';
    }
    return `Gating (${gatingFeatureSelectionX} vs ${gatingFeatureSelectionY})`;
  }, [titleOverride, gatingFeatureSelectionX, gatingFeatureSelectionY]);

  const featureSelectionX = useMemo(() => (
    gatingFeatureSelectionX ? [gatingFeatureSelectionX] : null
  ), [gatingFeatureSelectionX]);
  const featureSelectionY = useMemo(() => (
    gatingFeatureSelectionY ? [gatingFeatureSelectionY] : null
  ), [gatingFeatureSelectionY]);

  // Get data from loaders using the data hooks.
  const [
    { obsSets: cellSets, obsSetsColumns }, obsSetsStatus, obsSetsUrls, obsSetsError,
  ] = useObsSetsData(
    loaders, dataset, false,
    { setObsSetSelection: setCellSetSelection, setObsSetColor: setCellSetColor },
    { obsSetSelection: cellSetSelection, obsSetColor: cellSetColor },
    { obsType },
  );
  const [
    // eslint-disable-next-line no-unused-vars
    expressionDataColor, loadedColor, featureSelectionColorStatus, featureSelectionColorErrors,
  ] = useFeatureSelection(
    loaders, dataset, false, gatingFeatureSelectionColor,
    { obsType, featureType, featureValueType },
  );
  const [
    // eslint-disable-next-line no-unused-vars
    expressionDataX, loadedX, featureSelectionXStatus, featureSelectionXErrors,
  ] = useFeatureSelection(
    loaders, dataset, false, featureSelectionX,
    { obsType, featureType, featureValueType },
  );
  const [
    // eslint-disable-next-line no-unused-vars
    expressionDataY, loadedY, featureSelectionYStatus, featureSelectionYErrors,
  ] = useFeatureSelection(
    loaders, dataset, false, featureSelectionY,
    { obsType, featureType, featureValueType },
  );
  const [
    { obsIndex, featureIndex }, matrixIndicesStatus, matrixIndicesUrls,
    matrixIndicesError,
  ] = useObsFeatureMatrixIndices(
    loaders, dataset, false,
    { obsType, featureType, featureValueType },
  );

  // Consolidate error values from data hooks.
  const errors = [
    obsSetsError,
    ...featureSelectionColorErrors,
    ...featureSelectionXErrors,
    ...featureSelectionYErrors,
    matrixIndicesError,
  ];

  const cellsCount = obsIndex?.length || 0;

  const isReady = useReady([
    obsSetsStatus,
    featureSelectionColorStatus,
    featureSelectionXStatus,
    featureSelectionYStatus,
    matrixIndicesStatus,
  ]);
  const urls = useUrls([
    obsSetsUrls,
    matrixIndicesUrls,
  ]);

  // Generate a new cells object with a mapping added for the user selected genes.
  const obsXY = useMemo(() => {
    if (!(cellsCount && expressionDataX?.[0] && expressionDataY?.[0]
      && featureSelectionX && featureSelectionY
    )) {
      return null;
    }

    // Get transform coefficient for log and arcsinh
    let coefficient = 1;
    const parsedTransformCoefficient = Number(featureValueTransformCoefficient);
    if (!Number.isNaN(parsedTransformCoefficient) && parsedTransformCoefficient > 0) {
      coefficient = parsedTransformCoefficient;
    }

    // Set transform function
    const transformFunction = getValueTransformFunction(
      featureValueTransform,
      coefficient,
    );

    const obsX = new Float32Array(cellsCount);
    const obsY = new Float32Array(cellsCount);
    for (let i = 0; i < cellsCount; i += 1) {
      obsX[i] = transformFunction(expressionDataX[0][i]);
      obsY[i] = transformFunction(expressionDataY[0][i]);
    }
    return {
      data: [obsX, obsY],
      shape: [2, cellsCount],
    };
  }, [cellsCount, expressionDataX, expressionDataY,
    featureValueTransform, featureValueTransformCoefficient,
    featureSelectionX, featureSelectionY,
  ]);

  const [dynamicCellRadius, setDynamicCellRadius] = useState(cellRadiusFixed);
  const [isSelectionPending, setIsSelectionPending] = useState(false);
  const [dynamicCellOpacity, setDynamicCellOpacity] = useState(cellOpacityFixed);

  const [originalViewState, setOriginalViewState] = useState<OriginalViewState | null>(null);

  const mergedCellSets = useMemo(() => mergeObsSets(
    cellSets, additionalCellSets,
  ), [cellSets, additionalCellSets]);

  const setCellSelectionProp = useCallback((v: string[]) => {
    setObsSelection(
      v, additionalCellSets, cellSetColor,
      setCellSetSelection, setAdditionalCellSets, setCellSetColor,
      setCellColorEncoding,
    );
  }, [additionalCellSets, cellSetColor, setCellColorEncoding,
    setAdditionalCellSets, setCellSetColor, setCellSetSelection]);

  // A set selection or color change re-encodes every observation in the memos
  // below, which at atlas scale takes longer than a frame. Deferring these values
  // lets React commit the urgent update first — the sets manager checkbox that
  // initiated the change paints immediately — and re-render this view afterwards.
  const deferredCellSetSelection = useDeferredValue(cellSetSelection);
  const deferredCellSetColor = useDeferredValue(cellSetColor);
  // A lasso selection made while coloring by feature values also switches the
  // encoding to set selection. Defer it with the selection and colors, so the
  // points do not first show the previous selection's colors for every cell.
  const deferredCellColorEncoding = useDeferredValue(cellColorEncoding);

  // Positional rather than keyed by observation ID: at atlas scale an ID-keyed color
  // Map costs one string hash lookup per point per render, plus a per-observation
  // color array whenever the selected sets carry confidence scores.
  const obsColorIndices = useMemo(() => (
    // When the loader provides raw categorical codes over this same observation
    // axis (checked by reference), the encoding is one typed-array pass with no
    // tree walk. colorIndicesFromCodes returns null for selections it cannot
    // resolve (e.g. user-defined lasso selections), falling back to the tree.
    (obsSetsColumns && obsSetsColumns.obsIndex === obsIndex
      && colorIndicesFromCodes({
        columns: obsSetsColumns.columns,
        obsIndex,
        selectedNamePaths: deferredCellSetSelection,
        cellSetColor: deferredCellSetColor,
        theme,
      }))
    || treeToColorIndicesArray(
      mergedCellSets, deferredCellSetSelection, deferredCellSetColor, obsIndex ?? null, theme,
    )
  ), [mergedCellSets, deferredCellSetSelection, deferredCellSetColor, obsIndex, theme,
    obsSetsColumns]);

  // cellSetPolygonCache is an array of tuples like [(key0, val0), (key1, val1), ...],
  // where the keys are cellSetSelection arrays.
  const [cellSetPolygonCache, setCellSetPolygonCache] = useState<
    [string[][] | null, CellSetPolygon[]][]
  >([]);
  type PolygonCache = typeof cellSetPolygonCache;
  const cacheHas = (cache: PolygonCache, key: string[][] | null) => (
    cache.findIndex(el => isEqual(el[0], key)) !== -1
  );
  const cacheGet = (cache: PolygonCache, key: string[][] | null) => (
    cache.find(el => isEqual(el[0], key))?.[1]
  );
  const cellSetPolygons = useMemo(() => {
    if ((cellSetLabelsVisible || cellSetPolygonsVisible)
      && !cacheHas(cellSetPolygonCache, deferredCellSetSelection)
      && mergedCellSets?.tree?.length
      && obsXY
      && obsIndex
      && deferredCellSetColor?.length) {
      const newCellSetPolygons = getCellSetPolygons({
        obsIndex,
        obsEmbedding: obsXY,
        cellSets: mergedCellSets,
        cellSetSelection: deferredCellSetSelection,
        cellSetColor: deferredCellSetColor,
        theme,
      });
      setCellSetPolygonCache(
        cache => [...cache, [deferredCellSetSelection, newCellSetPolygons]],
      );
      return newCellSetPolygons;
    }
    return cacheGet(cellSetPolygonCache, deferredCellSetSelection) || [];
  }, [cellSetPolygonsVisible, cellSetPolygonCache, cellSetLabelsVisible, theme,
    obsIndex, obsXY, mergedCellSets, deferredCellSetSelection, deferredCellSetColor]);

  const [xRange, yRange, xExtent, yExtent, numCells] = useMemo(() => {
    if (obsXY && obsXY.data && obsXY.shape) {
      const cellCount = obsXY.shape[1];
      const xE = extent(obsXY.data[0]);
      const yE = extent(obsXY.data[1]);
      if (xE[0] !== undefined && yE[0] !== undefined) {
        const xR = xE[1] - xE[0];
        const yR = yE[1] - yE[0];
        return [xR, yR, xE, yE, cellCount];
      }
    }
    return [null, null, null, null, null];
  }, [obsXY]);

  // After cells have loaded or changed,
  // compute the cell radius scale based on the
  // extents of the cell coordinates on the x/y axes.
  useEffect(() => {
    // Wait for the canvas size, which the initial view state depends on.
    if (xRange && yRange && xExtent && yExtent && numCells !== null && width && height) {
      const pointSizeDevicePixels = getPointSizeDevicePixels(
        window.devicePixelRatio, zoom, xRange, yRange, width, height, numCells,
      );
      setDynamicCellRadius(pointSizeDevicePixels);

      const nextCellOpacityScale = getPointOpacity(
        zoom, xRange, yRange, width, height, numCells, averageFillDensity,
      );
      setDynamicCellOpacity(nextCellOpacityScale);

      if (typeof initialTargetX !== 'number' || typeof initialTargetY !== 'number') {
        const newTargetX = xExtent[0] + xRange / 2;
        const newTargetY = yExtent[0] + yRange / 2;
        const newZoom = Math.log2(Math.min(width / xRange, height / yRange));
        const notYetInitialized = (typeof targetX !== 'number' || typeof targetY !== 'number');
        const stillDefaultInitialized = (targetX === newTargetX && targetY === -newTargetY);
        if (notYetInitialized || stillDefaultInitialized) {
          setTargetX(newTargetX);
          // Graphics rendering has the y-axis going south so we need to multiply by negative one.
          setTargetY(-newTargetY);
          setZoom(newZoom);
        }
        setOriginalViewState({ target: [newTargetX, -newTargetY, 0], zoom: newZoom });
      } else if (!originalViewState) {
        // originalViewState has not yet been set and
        // the view config defined an initial viewState.
        setOriginalViewState({ target: [initialTargetX, initialTargetY, 0], zoom: initialZoom });
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [xRange, yRange, xExtent, yExtent, numCells,
    width, height, zoom, initialTargetX, initialTargetY, averageFillDensity]);

  // With no set selection every observation counts as selected, matching the
  // behavior of the ID-keyed color map this replaced.
  const allCellsSelected = !(deferredCellSetSelection && mergedCellSets);
  const getCellIsSelected = useCallback((object: unknown, { index }: { index: number }) => (
    (allCellsSelected || obsColorIndices.colorIndices[index] !== 0) ? 1.0 : 0.0
  ), [allCellsSelected, obsColorIndices]);

  const cellRadius = (cellRadiusMode === 'manual' ? cellRadiusFixed : dynamicCellRadius);
  const cellOpacity = (cellOpacityMode === 'manual' ? cellOpacityFixed : dynamicCellOpacity);

  const { normData: uint8ExpressionData } = useUint8FeatureSelection(expressionDataColor);

  // Set up a getter function for gene expression values, to be used
  // by the DeckGL layer to obtain values for instanced attributes.
  const getExpressionValue = useExpressionValueGetter({
    instanceObsIndex: obsIndex,
    matrixObsIndex: obsIndex,
    expressionData: uint8ExpressionData,
  });

  // Puts the mapping values in the cell info tooltip.
  const getObsInfo = useCallback((obsId: string) => {
    const selectedTransformName = VALUE_TRANSFORM_OPTIONS.find(
      o => o.value === featureValueTransform,
    )?.name;
    const genePrefix = featureValueTransform ? `${selectedTransformName} ` : '';
    const obsIdx = obsIndex?.indexOf(obsId);
    const obsInfo: Record<string, string | number> = { [`${capitalize(obsType)} ID`]: obsId };
    // The obs may be highlighted in another view before the gating features have loaded.
    if (gatingFeatureSelectionX && gatingFeatureSelectionY && obsXY && obsIdx !== undefined) {
      obsInfo[genePrefix + gatingFeatureSelectionX] = obsXY.data[0][obsIdx];
      obsInfo[genePrefix + gatingFeatureSelectionY] = obsXY.data[1][obsIdx];
    }
    return obsInfo;
  }, [obsXY, obsIndex, featureValueTransform,
    gatingFeatureSelectionX, gatingFeatureSelectionY, obsType,
  ]);

  const setViewState = ({ zoom: newZoom, target }: { zoom: number; target: number[] }) => {
    setZoom(newZoom);
    setTargetX(target[0]);
    setTargetY(target[1]);
    setTargetZ(target[2] || 0);
  };

  return (
    <TitleInfo
      title={title}
      info={`${commaNumber(cellsCount)} ${plur(obsType, cellsCount)}`}
      closeButtonVisible={closeButtonVisible}
      downloadButtonVisible={downloadButtonVisible}
      removeGridComponent={removeGridComponent}
      urls={urls}
      isReady={isReady && !isSelectionPending}
      helpText={helpText}
      errors={errors}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.GATING}
      options={(
        <ScatterplotOptions
          observationsLabel={obsType}
          cellRadius={cellRadiusFixed}
          setCellRadius={setCellRadiusFixed}
          cellRadiusMode={cellRadiusMode}
          setCellRadiusMode={setCellRadiusMode}
          cellOpacity={cellOpacityFixed}
          setCellOpacity={setCellOpacityFixed}
          cellOpacityMode={cellOpacityMode}
          setCellOpacityMode={setCellOpacityMode}
          cellSetLabelsVisible={cellSetLabelsVisible}
          setCellSetLabelsVisible={setCellSetLabelsVisible}
          cellSetLabelSize={cellSetLabelSize}
          setCellSetLabelSize={setCellSetLabelSize}
          cellSetPolygonsVisible={cellSetPolygonsVisible}
          setCellSetPolygonsVisible={setCellSetPolygonsVisible}
          cellColorEncoding={cellColorEncoding}
          setCellColorEncoding={setCellColorEncoding}
          geneExpressionColormap={geneExpressionColormap}
          setGeneExpressionColormap={setGeneExpressionColormap}
          geneExpressionColormapRange={geneExpressionColormapRange}
          setGeneExpressionColormapRange={setGeneExpressionColormapRange}
        >
          <GatingScatterplotOptions
            featureType={featureType}
            gatingFeatureSelectionX={gatingFeatureSelectionX}
            setGatingFeatureSelectionX={setGatingFeatureSelectionX}
            gatingFeatureSelectionY={gatingFeatureSelectionY}
            setGatingFeatureSelectionY={setGatingFeatureSelectionY}
            gatingFeatureValueTransform={featureValueTransform}
            setGatingFeatureValueTransform={(newValue: typeof featureValueTransform) => {
              setFeatureValueTransform(newValue);
              setTargetX(null);
              setTargetY(null);
              setZoom(null);
            }}
            gatingFeatureValueTransformCoefficient={featureValueTransformCoefficient}
            setGatingFeatureValueTransformCoefficient={setFeatureValueTransformCoefficient}
            geneSelectOptions={featureIndex ?? []}
            transformOptions={VALUE_TRANSFORM_OPTIONS}
          />
        </ScatterplotOptions>
      )}
    >
      <EmptyMessage
        visible={!(gatingFeatureSelectionX && gatingFeatureSelectionY)}
        message={`Select two ${plur(featureType, 2)} in the plot settings.`}
      />
      <Scatterplot
        ref={deckRef}
        uuid={uuid}
        onSelectionBusy={setIsSelectionPending}
        theme={theme}
        hideTools={!(gatingFeatureSelectionX && gatingFeatureSelectionY)}
        hideRecenter={!(gatingFeatureSelectionX && gatingFeatureSelectionY)}
        // Before the view state is initialized, the null values act as zeros.
        viewState={{ zoom: zoom ?? 0, target: [targetX ?? 0, targetY ?? 0, targetZ ?? 0] }}
        setViewState={setViewState}
        originalViewState={originalViewState}
        obsEmbeddingIndex={obsIndex}
        obsEmbedding={obsXY}
        cellFilter={cellFilter}
        cellHighlight={cellHighlight}
        obsColorIndices={obsColorIndices}
        cellSetPolygons={cellSetPolygons}
        cellSetLabelSize={cellSetLabelSize}
        cellSetLabelsVisible={cellSetLabelsVisible}
        cellSetPolygonsVisible={cellSetPolygonsVisible}
        setCellSelection={setCellSelectionProp}
        setCellHighlight={setCellHighlight}
        cellRadius={cellRadius}
        cellOpacity={cellOpacity}
        cellColorEncoding={deferredCellColorEncoding}
        geneExpressionColormap={geneExpressionColormap}
        geneExpressionColormapRange={geneExpressionColormapRange}
        setComponentHover={() => {
          setComponentHover(uuid);
        }}
        updateViewInfo={setComponentViewInfo}
        getExpressionValue={getExpressionValue}
        getCellIsSelected={getCellIsSelected}

        embeddingPointsVisible

      />
      {!disableTooltip && width && height ? (
        <ScatterplotTooltipSubscriber
          parentUuid={uuid}
          obsHighlight={cellHighlight}
          width={width}
          height={height}
          getObsInfo={getObsInfo}
        />
      ) : null}
    </TitleInfo>
  );
}
