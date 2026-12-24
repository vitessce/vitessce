
## 5.1.1

### Patch Changes

- Fix macosko config by using puck_id to color points (`@vitessce/example-configs`) ([#2814](https://github.com/vitessce/vitessce/pull/2814))

- Enable SwiftShader software WebGL (`--enable-unsafe-swiftshader`, `--use-angle=swiftshader`) for Chromium in the demo and html Cypress configs, so e2e tests pass on CI runners without WebGL. (`demo`) ([#2808](https://github.com/vitessce/vitessce/pull/2808))

- Add feature (alphabetical or total expression) and obs set (alphabetical or size) sort ordering options to the heatmap settings, persisted via the `heatmapFeatureSortOrder`, `heatmapFeatureSortKey`, and `heatmapObsSetSortOrder` coordination types. (`@vitessce/heatmap`, `@vitessce/workers`, `@vitessce/constants-internal`, `@vitessce/schemas`) ([#2806](https://github.com/vitessce/vitessce/pull/2806))

- Upgrade the demo and docs sites to React 19.3.1 and `@react-three/fiber` 9.8. (`demo`, `docs`) ([#2812](https://github.com/vitessce/vitessce/pull/2812))

- Ban explicit `any` in TypeScript, replace existing uses with precise types, and declare missing `@types/*` dev dependencies in preparation for the TypeScript conversion. (`@vitessce/all`, `@vitessce/annotation-controller`, `@vitessce/biomarker-select`, `@vitessce/comparative`, `@vitessce/csv`, `@vitessce/description`, `@vitessce/example-plugins`, `@vitessce/feature-list`, `@vitessce/genomic-profiles`, `@vitessce/gl`, `@vitessce/globals`, `@vitessce/heatmap`, `@vitessce/image-utils`, `@vitessce/json`, `@vitessce/launcher`, `@vitessce/layer-controller`, `@vitessce/layer-controller-beta`, `@vitessce/link-controller`, `@vitessce/neuroglancer`, `@vitessce/obs-sets-manager`, `@vitessce/plugins`, `@vitessce/radiology`, `@vitessce/scatterplot`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/schemas`, `@vitessce/sets-utils`, `@vitessce/spatial`, `@vitessce/spatial-accelerated`, `@vitessce/spatial-beta`, `@vitessce/spatial-three`, `@vitessce/spatial-utils`, `@vitessce/spatial-zarr`, `@vitessce/statistical-plots`, `@vitessce/status`, `@vitessce/styles`, `@vitessce/tooltip`, `@vitessce/types`, `@vitessce/utils`, `@vitessce/vega`, `@vitessce/vit-s`, `@vitessce/workers`, `@vitessce/zarr`, `@vitessce/zarr-utils`) ([#2785](https://github.com/vitessce/vitessce/pull/2785))

- Fix `VitessceConfigMetaCoordinationScope.useCoordination` throwing a `TypeError` on a new meta coordination scope, and fix the tabular export of sets without colors. Throw descriptive errors, instead of `TypeError`s, from `generateConfig` for file types without auto-config support, from `treeExportLevelZeroNode` and `treeExportSet` for missing paths, from `aggregateStratifiedExpressionData` for features without stratified values, from `hexToRgb` for values that are not hex colors, and from `coordinateTransformationsToMatrixForSpatialData` for metadata without axes. (`@vitessce/config`, `@vitessce/sets-utils`, `@vitessce/spatial-utils`) ([#2789](https://github.com/vitessce/vitessce/pull/2789))

- Convert the config, abstract, sets-utils and spatial-utils packages to TypeScript, and share the OME-NGFF coordinate transformation types and the `Theme`, `SetsTreeNode` and `SetColor` types through `@vitessce/types` and `@vitessce/utils`. (`@vitessce/config`, `@vitessce/abstract`, `@vitessce/sets-utils`, `@vitessce/spatial-utils`, `@vitessce/types`, `@vitessce/utils`, `@vitessce/zarr-utils`, `@vitessce/image-utils`, `@vitessce/json`) ([#2789](https://github.com/vitessce/vitessce/pull/2789))

- Make `decodeURLParamsToConf` throw a descriptive error, instead of a `TypeError`, when the URL params do not contain a `vitessce_conf` param. (`@vitessce/export-utils`) ([#2787](https://github.com/vitessce/vitessce/pull/2787))

- Fix the `scoreColumn` option of `obsSets.csv` and `sampleSets.csv`, and parse their scores as numbers. Fix `JsonLoader` subclasses failing when `load()` is called more than once. Fix OME-TIFF request headers given as a `Headers` object or as an array of pairs. Fix the tile size of non-pyramidal zarr images in `raster.json`. Convert int64 coordinates from AnnData `obsm` arrays and SpatialData points to plain numbers, instead of wrapping values above 2^31. Keep the `analysisType` option of `featureStats.anndata.zarr`, which schema validation previously stripped. Fix the legacy `anndata-cell-sets.zarr` file type, whose expanded options had the wrong shape. Read differential expression p-values as 64-bit floats, so that small values no longer round to zero. Fix a `TypeError` when comparison metadata lacks a sample set filter. Return `obsSets` scores from AnnData as numbers instead of strings. Fix loading single-file SpatialData Parquet tables, whose schema bytes were overwritten. Fix SpatialData shapes that are multipolygons, whose vertices were decoded as `NaN`. (`@vitessce/csv`, `@vitessce/json`, `@vitessce/ome-tiff`, `@vitessce/zarr`, `@vitessce/spatial-zarr`, `@vitessce/schemas`, `@vitessce/all`, `@vitessce/sets-utils`) ([#2797](https://github.com/vitessce/vitessce/pull/2797))

- Convert the csv, glb, json, ome-tiff, zarr and spatial-zarr packages to TypeScript. Loaders type their options with the file definition schemas from `@vitessce/schemas`. `JsonLoader` is now an abstract base class, and neighborhoods JSON files use the new `NeighborhoodsJsonLoader`. The OME-TIFF and OME-Zarr segmentation loaders, and the SpatialData image and labels loaders, no longer extend the image loaders and share image loading through functions instead. Comparison metadata is validated when loaded. The `MatrixResult` type is split into `MatrixResult` (one array per dimension) and `ObsFeatureMatrixData`, and `@vitessce/types` exports the comparison metadata and statistics result types. `@vitessce/zarr` exports `toNumericArray` and `bigInt64ToNumberArray`, `@vitessce/sets-utils` exports `parseScore`, and `@vitessce/utils` exports `headersToRecord`. The unused `loadNumeric` method of `SpatialDataPointsSource` is removed. (`@vitessce/csv`, `@vitessce/glb`, `@vitessce/json`, `@vitessce/ome-tiff`, `@vitessce/zarr`, `@vitessce/spatial-zarr`, `@vitessce/all`, `@vitessce/plugins`, `@vitessce/schemas`, `@vitessce/types`, `@vitessce/utils`, `@vitessce/image-utils`, `@vitessce/spatial-utils`, `@vitessce/sets-utils`, `@vitessce/zarr-utils`) ([#2797](https://github.com/vitessce/vitessce/pull/2797))

- Fix the beta bitmask layer throwing a `TypeError` when the data of a channel changes between `null` and an array. Fix the texture height of the bitmask layers becoming `NaN` for an empty observation index. Pass the `aria-label` of the spatial and scatterplot tool buttons to the button element. (`@vitessce/gl`) ([#2790](https://github.com/vitessce/vitessce/pull/2790))

- Convert the gl package to TypeScript. Layer names and default props are now static class fields, and the layers export their prop types. Export the `AnnotationShape` type from `@vitessce/schemas`. (`@vitessce/gl`, `@vitessce/schemas`) ([#2790](https://github.com/vitessce/vitessce/pull/2790))

- Convert the error, icons, workers, radiology-workers, constants, export-utils and schemas packages to TypeScript, publish their type declarations, and build the worker packages with Vite instead of Rollup. (`@vitessce/error`, `@vitessce/icons`, `@vitessce/workers`, `@vitessce/radiology-workers`, `@vitessce/radiology`, `@vitessce/constants`, `@vitessce/export-utils`, `@vitessce/schemas`) ([#2787](https://github.com/vitessce/vitessce/pull/2787))

- Fix the launcher's URL parameter errors, which threw instead of being returned: a parameter given as both a query and a hash parameter, or more than one of the `example`, `config` and `source` parameters, now shows an error in the launcher. Fix the missing React keys of the sample group options in the biomarker select view. (`@vitessce/launcher`, `@vitessce/biomarker-select`) ([#2803](https://github.com/vitessce/vitessce/pull/2803))

- Convert the `vitessce`, `@vitessce/dev`, `@vitessce/comparative` and `@vitessce/launcher` packages, and the example configs and plugins, to TypeScript. `@vitessce/comparative` exports the `ControlledComparativeProps` type. Its config helpers take and return the `ViewConfig` type of `@vitessce/vit-s`, and `getBiomarkerSelection` ignores a `biomarkerSelection` prop that is not a `{ label, nodeType }` object. The `create-view` script writes the example config as TypeScript. (`vitessce`, `@vitessce/dev`, `@vitessce/comparative`, `@vitessce/launcher`) ([#2803](https://github.com/vitessce/vitessce/pull/2803))

- Fix `addAnnotationControllerView`, which gave a view without a width a `NaN` width. Fix the Back button of the biomarker selection steppers, which ignored its margin. In the statistical plots, the cell set expression plot options store the transform coefficient as a number, its label shrinks correctly, the treemap orders leaves by size, its hierarchy level label points at its input, and the expression histogram brush highlights the selected range again. The `obsColorEncoding` schema accepts `sampleSetSelection`, which the treemap sets, and the `spatialCameraSnapshot` schema keeps the `source` of the snapshot. In the Neuroglancer view, the `random` point color encoding no longer emits an invalid shader without `featureIndexProp`, selections without `featureIndexProp` fall back to the no-selection shader, gene expression colors of segmentations use each cell's row in the feature matrix, and the document wheel listener is removed on unmount. (`@vitessce/annotation-controller`, `@vitessce/biomarker-select`, `@vitessce/statistical-plots`, `@vitessce/neuroglancer`, `@vitessce/schemas`) ([#2802](https://github.com/vitessce/vitessce/pull/2802))

- Convert the annotation-controller, biomarker-select, statistical-plots and neuroglancer packages to TypeScript. `@vitessce/schemas` exports the `AnnotationStory`, `AnnotationFrame` and `AnnotationFrameView` types. `VegaPlot` of `@vitessce/vega` is generic over the datum type, and the package exports the `VegaPlotProps` and `VegaColorScheme` types. `SampleSetsData` of `@vitessce/types` includes `sampleIndex` and `sampleSetsMembership`. `useColumnNameMapping` of `@vitessce/vit-s` accepts the loaders that `useMatchingLoader` returns. `pluralize` of `@vitessce/utils` and `stratifyExpressionData` of `@vitessce/sets-utils` accept missing input. The Neuroglancer view no longer contains the unused URL-hash and selection helpers of the vendored react-neuroglancer. (`@vitessce/annotation-controller`, `@vitessce/biomarker-select`, `@vitessce/statistical-plots`, `@vitessce/neuroglancer`, `@vitessce/schemas`, `@vitessce/types`, `@vitessce/utils`, `@vitessce/sets-utils`, `@vitessce/vega`, `@vitessce/vit-s`) ([#2802](https://github.com/vitessce/vitessce/pull/2802))

- Fix three scatterplot bugs: each filled contour band ended at infinity instead of the next threshold, hovering the first point did not highlight it, and the "Static Color" contour color option set an invalid `contourColorEncoding` value. Fix the gating scatterplot, which stored the transform coefficient as a string, computed an invalid zoom before the canvas was measured, and failed when another view highlighted an observation before its data loaded. Fix two heatmap bugs: clicking a cell set color track set an invalid `obsColorEncoding` value, and a matrix with exactly 4096² values failed to render. Fix `useUint8FeatureSelection`, which failed when a feature other than the first had not loaded. (`@vitessce/scatterplot`, `@vitessce/scatterplot-gating`, `@vitessce/heatmap`, `@vitessce/vit-s`) ([#2799](https://github.com/vitessce/vitessce/pull/2799))

- Convert the scatterplot, scatterplot-embedding, scatterplot-gating and heatmap packages to TypeScript, including the vendored three.js camera and controls code. `Scatterplot` and `Heatmap` take `ref` as a prop instead of using `forwardRef`. `@vitessce/scatterplot` exports the `ScatterplotProps`, `AbstractSpatialOrScatterplotProps`, `AbstractSpatialOrScatterplotState`, `DeckRef`, `SpatialCameraSnapshot`, `ViewInfo`, `ViewState` and `ForceCollideRects` types, and `@vitessce/heatmap` exports the `HeatmapProps` type. `@vitessce/types` adds the `SampleSetsData` and `SampleEdgesData` types and types matrix data as iterable arrays. `@vitessce/zarr` returns a `MatrixResult` from `loadNumericForDims`. The legend and 2D tooltip accept `null` props. `@vitessce/gl` exports the `CircleInfo` and `ScaledExpressionExtensionProps` types. The `Pool` class of `@vitessce/utils` no longer has a `process` method that only threw an error, and the default hover callbacks of `createDefaultUpdateCellsHover` and `createDefaultUpdateGenesHover` take an ID. (`@vitessce/scatterplot`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/heatmap`, `@vitessce/gl`, `@vitessce/legend`, `@vitessce/tooltip`, `@vitessce/types`, `@vitessce/utils`, `@vitessce/vit-s`, `@vitessce/zarr`) ([#2799](https://github.com/vitessce/vitessce/pull/2799))

- Fix the link controller, which created loaders without a query client when it received a config. Restore the checkbox style of the feature list's alternate ID option. Fix the genomic profiles view, which removed every HiGlass `viewConfig` listener and never removed its `mouseleave` listener. Fix three obs sets manager bugs: CSV imports ignored the dark theme, importing a hierarchy gave sets duplicate colors, and renaming, deleting or importing sets failed when the dataset had no obs sets. Fix six layer controller bugs: adding a channel failed when the domain type was not set, switching an image from 3D to 2D produced an invalid layer, the opacity value label lost its style, long layer names wrapped instead of being truncated with an ellipsis, bitmask layers called the image layer callbacks, and the layer controller did not pass the help view types of plugins to its title bar. (`@vitessce/link-controller`, `@vitessce/feature-list`, `@vitessce/genomic-profiles`, `@vitessce/obs-sets-manager`, `@vitessce/layer-controller`) ([#2798](https://github.com/vitessce/vitessce/pull/2798))

- Convert the tooltip, vega, description, status, link-controller, feature-list, genomic-profiles, obs-sets-manager and layer-controller packages to TypeScript. The base coordination type defaults and zod schemas move from `@vitessce/all` to `@vitessce/schemas`, which exports `baseCoordinationTypeDefs` and the `CoordinationValueOf`, `CoordinationValues`, `CoordinationValuesFor` and `CoordinationSettersFor` types. The coordination hooks in `@vitessce/vit-s` return values and setters typed by those schemas, and the data hooks accept a `null` dataset. `@vitessce/vit-s` exports the `ViewProps` type, whose `theme` prop is now required. The spatial layer schemas type channel `selection` values and the `xSlice`, `ySlice` and `zSlice` ranges as numbers. `@vitessce/gl` types `getDefaultInitialViewState`, and `@vitessce/spatial-utils` exports its image loader types. The unused `variablesPluralLabelOverride` prop of the feature list is removed from its documentation. (`@vitessce/schemas`, `@vitessce/all`, `@vitessce/plugins`, `@vitessce/vit-s`, `@vitessce/constants-internal`, `@vitessce/gl`, `@vitessce/utils`, `@vitessce/sets-utils`, `@vitessce/spatial-utils`, `@vitessce/tooltip`, `@vitessce/vega`, `@vitessce/description`, `@vitessce/status`, `@vitessce/link-controller`, `@vitessce/feature-list`, `@vitessce/genomic-profiles`, `@vitessce/obs-sets-manager`, `@vitessce/layer-controller`) ([#2798](https://github.com/vitessce/vitessce/pull/2798))

- Fix three accelerated volume rendering bugs: the camera snapshot schema dropped `metersPerUnit`, a named `spatialTargetC` was used as a Zarr index, and restoring a lost WebGL context read the wrong channel. Fix three legacy spatial view bugs: it did not render at the device pixel ratio, the neighborhood layer did not update when its definition changed, and bitmask tooltips used a numeric observation ID. Fix spatial-beta bugs: the static color of polygon segmentations was mutated, spot colors were recomputed on every update, points threw when getting their line color for color encodings without a fill color, the first polygon, spot or point had no hover highlight or tooltip, and points without feature IDs threw when updating their data or when colored by `randomByFeature`. Fix `useMultiCoordinationScopesNonNull`, which returned `[undefined]` for views without a scope. In the beta layer controller, choosing "Auto" volume resolution now sets `null` instead of `NaN`, and the point layer options menu button has an accessible name. (`@vitessce/spatial`, `@vitessce/spatial-beta`, `@vitessce/spatial-accelerated`, `@vitessce/layer-controller-beta`, `@vitessce/scatterplot`, `@vitessce/schemas`, `@vitessce/vit-s`) ([#2801](https://github.com/vitessce/vitessce/pull/2801))

- Convert the spatial, spatial-beta, spatial-accelerated and layer-controller-beta packages to TypeScript. The coordination values of each kind of spatial layer and channel are typed from shared parameter lists. The legend and spatial-three components accept the nullable coordination values that they receive. `SpotLayer` of `@vitessce/gl` takes a type parameter for extension props, and `@vitessce/gl` exports the `DataFilterExtensionProps` type. `AbstractImageWrapper` of `@vitessce/types` declares `hasDimC`, `getClampedZIndex` and `getNumResolutions`. (`@vitessce/spatial`, `@vitessce/spatial-beta`, `@vitessce/spatial-accelerated`, `@vitessce/spatial-three`, `@vitessce/layer-controller-beta`, `@vitessce/scatterplot`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/gl`, `@vitessce/legend`, `@vitessce/schemas`, `@vitessce/types`, `@vitessce/utils`, `@vitessce/spatial-utils`, `@vitessce/vit-s`) ([#2801](https://github.com/vitessce/vitessce/pull/2801))

- Fix type declarations that imported types from paths that the packages do not export, such as `@vitessce/config/dist-tsc/VitessceConfig.js`, which consumers could not resolve. The declarations now import these types from the package entries. (`@vitessce/config`, `@vitessce/gl`, `@vitessce/spatial-three`, `@vitessce/spatial-utils`) ([#2805](https://github.com/vitessce/vitessce/pull/2805))

- Build the packages with TypeScript 7.1. `@vitessce/styles` exports the tss-react `Css` and `Cx` types, `@vitessce/config` exports the `FileDefinition` and `VitessceConfigDataset` types, `@vitessce/gl` exports the `SelectionLayer` type, `@vitessce/spatial-three` exports the `SpatialThreeProps` type, and `@vitessce/spatial-utils` exports the math.gl `Matrix4` type. `@vitessce/neuroglancer-workers` ships type declarations for `ChunkWorker`. (`@vitessce/styles`, `@vitessce/config`, `@vitessce/gl`, `@vitessce/spatial-three`, `@vitessce/spatial-utils`, `@vitessce/sets-utils`, `@vitessce/neuroglancer`, `@vitessce/neuroglancer-workers`) ([#2805](https://github.com/vitessce/vitessce/pull/2805))

- Fix `upgradeAndParse(null)` throwing a `TypeError` instead of a version error, and keep the top-level `tablePath` and `region` options of `spatialdata.zarr` file definitions, which schema validation previously stripped. (`@vitessce/schemas`, `@vitessce/all`) ([#2785](https://github.com/vitessce/vitessce/pull/2785))

- Fix a single (string) meta-coordination scope being split into characters when auto-initialization merges coordination into a view. Fix `useComplexCoordinationSecondary` throwing a `TypeError` for single (string) layer or channel scopes. Fix a new image channel getting its max resolution value in the scope of its opacity value. Fix `initStrategy: "auto"` mutating the view config object that was passed in. Fix the grid row height being `NaN` when `rowHeight` is omitted, and the grid reporting every view as changed on each layout change. Fix the generated alt text listing empty entries for view types without a description. `createLoaders` and `useAsyncFunction` now throw a descriptive error for unregistered file types and async functions. (`@vitessce/vit-s`) ([#2791](https://github.com/vitessce/vitessce/pull/2791))

- Convert the vit-s package to TypeScript. Export the `ViewConfig`, `VitSProps`, data hook result, loader, and annotation editing types from `@vitessce/vit-s`. Export the coordination scope and coordination space types from `@vitessce/types`, the MUI theme augmentation and an `important()` style value helper from `@vitessce/styles`, the `DataLoaderResult` type from `@vitessce/plugins`, the `AnnotationStory` and `FeatureArray` types from `@vitessce/utils`, whose feature aggregation helpers now accept typed arrays. The schema builders return `z.never()` instead of `z.null()` when no file types or values are registered. (`@vitessce/vit-s`, `@vitessce/plugins`, `@vitessce/types`, `@vitessce/styles`, `@vitessce/utils`, `@vitessce/schemas`, `@vitessce/zarr`) ([#2791](https://github.com/vitessce/vitessce/pull/2791))


## 5.1.0

### Minor Changes

- Adds support for ome-zarr images and segmentations (2D) in Neuroglancer view. Volume rendering follows the `volumetricRenderingAlgorithm` coordination type in 3D rendering mode. OME-NGFF images without `omero` channel metadata are now supported (default channels are added by `ImageWrapper`). (`@vitessce/spatial-zarr`, `@vitessce/neuroglancer`, `@vitessce/constants-internal`, `@vitessce/all`, `@vitessce/example-configs`) ([#2774](https://github.com/vitessce/vitessce/pull/2774))

### Patch Changes

- Fix docs site styling regressions (primary color, "Load from editor" button size, highlighted code line colors) by disabling the Docusaurus v4 `useCssCascadeLayers` future flag, which let the theme CSS override custom styles. (`docs`) ([#2793](https://github.com/vitessce/vitessce/pull/2793))

- Make "Zero Transparent" work for 3D volumes rendered with maximum or minimum intensity projection. (`@vitessce/gl`, `@vitessce/spatial-beta`) ([#2775](https://github.com/vitessce/vitessce/pull/2775))

- `ImageWrapper.getData()` returns the same array of stripped pixel sources on repeated calls until the loader data changes, so Viv layers that compare `loader` by identity (such as the bitmask segmentation layer of the `spatialBeta` view) keep their tile cache across renders instead of fetching and decoding every visible tile again. (`@vitessce/image-utils`) ([#2769](https://github.com/vitessce/vitessce/pull/2769))

- Point layers (i.e., transcripts) in Neuroglancer view don't show the cell count in the footer. (`@vitessce/neuroglancer`) ([#2800](https://github.com/vitessce/vitessce/pull/2800))
  Points (transcripts) whose per-gene opacity is ≤ 0.01 are now discarded in the shader, so a gene at opacity 0 no longer leaves black holes hiding the points beneath it.


## 5.0.0

### Major Changes

- Breaking: upgrade to deck.gl v9.4, luma.gl v9.4, and Viv v0.23, and replace nebula.gl with @deck.gl-community/editable-layers. Applications that use deck.gl or luma.gl on the same page as Vitessce must also use v9.4. Removes the `DEFAULT_GL_OPTIONS` export and the `luma.Texture2D` export of `@vitessce/gl`. (`@vitessce/gl`, `@vitessce/heatmap`, `@vitessce/json`, `@vitessce/layer-controller`, `@vitessce/scatterplot`, `@vitessce/spatial`, `@vitessce/spatial-beta`, `@vitessce/spatial-utils`, `@vitessce/utils`, `@vitessce/vit-s`) ([#2732](https://github.com/vitessce/vitessce/pull/2732))

- Breaking: require React 19 (with `@react-three/fiber` v9 and `@react-three/drei` v10), and upgrade Zod to v4. The `z` export is now Zod 4, so plugin schemas must follow the Zod 4 API (for example, `z.record()` requires a key schema). JSON schemas in `@vitessce/json-schema` are now generated with Zod's `z.toJSONSchema`. (`vitessce`, `@vitessce/all`, `@vitessce/annotation-controller`, `@vitessce/biomarker-select`, `@vitessce/comparative`, `@vitessce/description`, `@vitessce/dev`, `@vitessce/error`, `@vitessce/feature-list`, `@vitessce/genomic-profiles`, `@vitessce/heatmap`, `@vitessce/json`, `@vitessce/json-schema`, `@vitessce/launcher`, `@vitessce/layer-controller`, `@vitessce/layer-controller-beta`, `@vitessce/legend`, `@vitessce/link-controller`, `@vitessce/neuroglancer`, `@vitessce/obs-sets-manager`, `@vitessce/scatterplot`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/schemas`, `@vitessce/spatial`, `@vitessce/spatial-accelerated`, `@vitessce/spatial-beta`, `@vitessce/spatial-three`, `@vitessce/statistical-plots`, `@vitessce/status`, `@vitessce/styles`, `@vitessce/tooltip`, `@vitessce/vega`, `@vitessce/vit-s`) ([#2753](https://github.com/vitessce/vitessce/pull/2753))

### Minor Changes

- Rebuild the cell sets manager tree on MUI X Tree View, replacing the patched rc-tree 2.1. Rows now show a checkbox, the number of observations, and a color swatch (which opens the color picker) for each set, and a droplet button to color by each hierarchy; coloring by deeper levels (e.g. subclusters) moved to the hierarchy menu. The hierarchy checkbox checks or unchecks all of its sets. In narrow views, rows use less padding and spacing and show shortened set sizes (e.g. 3K, with the exact size on hover). Collapsing a set now also collapses its expanded descendants, so that a hierarchy can be collapsed after expanding a set in it. Fixes dragging a set before a later sibling. `@vitessce/styles` now exports `SimpleTreeView`, `TreeItem`, `WaterDrop`, and `WaterDropOutlined`. (`@vitessce/obs-sets-manager`, `@vitessce/styles`, `@vitessce/utils`) ([#2755](https://github.com/vitessce/vitessce/pull/2755))

### Patch Changes

- Support `featureAggregationStrategy` (e.g., feature index, feature name, `first`, `last`, `sum`, `mean`, `difference`) when coloring Neuroglancer segmentation meshes by multiple selected features. Moved the shared expression aggregation hooks from `@vitessce/spatial-beta` to `@vitessce/vit-s`. (`@vitessce/neuroglancer`, `@vitessce/vit-s`, `@vitessce/spatial-beta`) ([#2781](https://github.com/vitessce/vitessce/pull/2781))

- Bump `zarrita` to 0.7.7 and `@zarrita/storage` to 0.2.1, so that a range read answered with the whole file fails with an error and an aborted read no longer fails other reads coalesced into its request. (`@vitessce/zarr-utils`) ([#2765](https://github.com/vitessce/vitessce/pull/2765))

- Update the docs site to Docusaurus 3.10 (built with Rspack), Google Analytics 4, and @monaco-editor/react, remove unused dependencies, and fix broken links. (`docs`) ([#2759](https://github.com/vitessce/vitessce/pull/2759))

- Upgrade internal dependencies: Vega 6, Vega-Lite 6, react-vega 8, apache-arrow 21, d3 v3 modules, uuid 14, mathjs 15, clsx 2, react-error-boundary 6, react-markdown 10, concaveman 2, use-query-params 2, react-window 2, and react-virtualized 10. Remove the unused plur and react-dropzone dependencies. `@vitessce/styles` now exports `VirtualizedListbox`. (`@vitessce/annotation-controller`, `@vitessce/biomarker-select`, `@vitessce/comparative`, `@vitessce/description`, `@vitessce/feature-list`, `@vitessce/gl`, `@vitessce/launcher`, `@vitessce/layer-controller-beta`, `@vitessce/schemas`, `@vitessce/sets-utils`, `@vitessce/spatial-accelerated`, `@vitessce/spatial-beta`, `@vitessce/spatial-three`, `@vitessce/styles`, `@vitessce/vega`, `@vitessce/spatial-zarr`, `@vitessce/spatial-utils`, `@vitessce/vit-s`) ([#2754](https://github.com/vitessce/vitessce/pull/2754))

- Build the packages with Vite 8 (Rolldown and Oxc) and the worker packages with Rollup 4, and generate the type declarations with TypeScript 6, which fixes declaration files that referenced unresolvable paths. (`vitessce`, `@vitessce/dev`, `@vitessce/comparative`, `@vitessce/icons`, `@vitessce/workers`, `@vitessce/radiology-workers`, `@vitessce/neuroglancer-workers`, `@vitessce/csv`, `@vitessce/glb`, `@vitessce/ome-tiff`, `@vitessce/gl`, `@vitessce/scatterplot`) ([#2756](https://github.com/vitessce/vitessce/pull/2756))

- Fix commonJS import for comparative UI's sticky element. (`@vitessce/comparative`) ([#2780](https://github.com/vitessce/vitessce/pull/2780))

- Renamed ng-configs to 3dtm, addressed minor requests on improving the 3dtm examples. (`@vitessce/neuroglancer`, `@vitessce/example-configs`) ([#2781](https://github.com/vitessce/vitessce/pull/2781))
  Fixed on-demand mesh loading to utilize spatial index when requesting annotation chunks in the view.
- Fix bottom axis margins in cell set sizes plot. (`@vitessce/statistical-plots`) ([#2779](https://github.com/vitessce/vitessce/pull/2779))


## 4.3.4

### Patch Changes

- Renamed neuroglancer-two-layer config and added detailed NG-view. (`@vitessce/example-configs`) ([#2760](https://github.com/vitessce/vitessce/pull/2760))

- Explain how to use a public Hugging Face Zarr store in Vitessce. (`docs`) ([`e699f80e4`](https://github.com/vitessce/vitessce/commit/e699f80e40c2f4f206009e8647c63aae1402d214))

- Fixed urls in the neuroglancer configs. (`@vitessce/example-configs`) ([#2750](https://github.com/vitessce/vitessce/pull/2750))

- Update showcase docs. (`docs`) ([#2758](https://github.com/vitessce/vitessce/pull/2758))

- Run the `test-e2e-playwright` CI job on the `macos-15-intel` runner instead of `macos-latest` (arm64), which has had capacity constraints. (`vitessce`) ([#2752](https://github.com/vitessce/vitessce/pull/2752))

- Hide unselected option checked in the NG-configs (`@vitessce/example-configs`) ([#2763](https://github.com/vitessce/vitessce/pull/2763))


## 4.3.3

### Patch Changes

- Use `raw/obs` and `raw/var` as the observation and feature indices for elements within `adata.raw`, such as `raw/X` or `raw/layers/<name>`, for AnnData, MuData, and SpatialData tables. When `raw/obs` or `raw/var` is missing, the root `obs` or `var` is used instead, and an error is raised if its length does not match the number of rows or columns (respectively) of the raw matrix. (`@vitessce/zarr`, `@vitessce/spatial-zarr`) ([#2730](https://github.com/vitessce/vitessce/pull/2730))

- Fixed bugs in Neuroglancer on-demand mesh loading with glitches in mesh visibility and color-encoding not matching the scatterplots. (`@vitessce/neuroglancer`, `@vitessce/constants-internal`, `@vitessce/all`, `@vitessce/example-configs`) ([#2719](https://github.com/vitessce/vitessce/pull/2719))
  Added a local point-annotation overlay logic to handle the lasso selections for centroids - currently only works when zoomed in.
  Added hide/show/auto options to display centroids.
  Added an `on-demand` icon and text to show the view supports on-demand mesh loading.
  Updated the mesh loading overlay logic to use chunk-statistics from the updated NG package.

- Add the `featureValueOutlierMode` coordination type to configure outlier handling in the `obsSetFeatureValueDistribution` violin plot (`keepWithinChauvenetFences` (default), `keepWithinTukeyInnerFences`, or `keepAll`), exposed via a dropdown in the plot options. (`@vitessce/statistical-plots`, `@vitessce/constants-internal`, `@vitessce/all`) ([#2733](https://github.com/vitessce/vitessce/pull/2733))

- Added support for a helpView plugin api (`@vitessce/layer-controller-beta`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/statistical-plots`, `@vitessce/genomic-profiles`, `@vitessce/obs-sets-manager`, `@vitessce/feature-list`, `@vitessce/neuroglancer`, `@vitessce/spatial-beta`, `@vitessce/description`, `@vitessce/heatmap`, `@vitessce/spatial`, `@vitessce/status`, `@vitessce/all`) ([#2517](https://github.com/vitessce/vitessce/pull/2517))


## 4.3.2

### Patch Changes

- Ignore NaN pixel values when computing image channel statistics, so that initial channel windows of float images with NaN backgrounds are no longer set to the full float32 range. (`@vitessce/spatial-utils`) ([#2735](https://github.com/vitessce/vitessce/pull/2735))


## 4.3.1

### Patch Changes

- Update sync-cdn script to write ThreeJS and related dependencies to the cdn bucket. (`vitessce`) ([#2707](https://github.com/vitessce/vitessce/pull/2707))


## 4.3.0

### Minor Changes

- Add the `image.nifti`, `image.dicomweb`, `image.dicom` (a single `.dcm` file), `image.dicom-series` (a directory of `.dcm` files listed in `options.files`), and `image.dicom-series.zip` (a zip file of a series) file types for radiology volumes (such as CT and MR) in the `spatialBeta` and `layerControllerBeta` views. DICOM pixel data can be uncompressed or compressed with lossy JPEG, JPEG Lossless, JPEG-LS, JPEG 2000, HTJ2K, or RLE Lossless. The DICOM file types also read multi-frame images (such as Enhanced CT and MR), big-endian files, `MONOCHROME1` images such as radiographs, and color images such as ultrasound cine loops (shown as RGB, with frames as time points). All of these file types accept an optional `name`. Compressed frames are decoded in a pool of web workers from the new `@vitessce/radiology-workers` package. The `Pool` class in `@vitessce/utils` accepts an optional number of workers. `ImageWrapper` accepts an optional image type, and `getType()` returns `'radiology'` for these images. (`@vitessce/radiology`, `@vitessce/radiology-workers`, `@vitessce/utils`, `@vitessce/image-utils`, `@vitessce/types`, `@vitessce/constants-internal`, `@vitessce/schemas`, `@vitessce/all`) ([#2685](https://github.com/vitessce/vitessce/pull/2685))

### Patch Changes

- Bump Cypress to 15.21.2, so that e2e runs with more than one spec work in Chrome 158. (`demo`, `html`) ([#2722](https://github.com/vitessce/vitessce/pull/2722))

- Add `ImageWrapper.getChannelWindow`, which computes (and caches with React Query) the value range and IQR of an image channel. The `spatial` and `spatialBeta` views use it to initialize image channel windows that are missing from the image metadata to [q1, max], instead of the dtype range or [0, 255]. The OME-TIFF loader now leaves these windows null, like the OME-Zarr loader. (`@vitessce/image-utils`, `@vitessce/ome-tiff`, `@vitessce/types`, `@vitessce/spatial-beta`, `@vitessce/spatial`, `@vitessce/layer-controller-beta`) ([#2721](https://github.com/vitessce/vitessce/pull/2721))

- Fix the initial camera of the `spatialBeta` view. The zoom backoff was applied twice, so 3D volumes started about eight times too small. In 2D, the initial Z slice from the view config or the image loader is no longer overwritten when the camera is initialized, and switching from 3D back to 2D returns to the previous slice. (`@vitessce/spatial-beta`) ([#2685](https://github.com/vitessce/vitessce/pull/2685))

  Fix the 3D clipping planes of the `spatialBeta` view. The clipping plane sliders use physical units, but the values were passed to Viv as voxel indices, so most of each slider's range clipped the whole volume.

- Fixes the neuroglancer loading issue on Safari (`@vitessce/neuroglancer`) ([#2715](https://github.com/vitessce/vitessce/pull/2715))


## 4.2.2

### Patch Changes

- Update the accelerated 3D spatial view to follow the "Light background" option (`spatialBackgroundTheme`) rather than the overall Vitessce theme. (`@vitessce/spatial-accelerated`, `@vitessce/spatial-beta`) ([#2708](https://github.com/vitessce/vitessce/pull/2708))

- Fixes for centroids; remove layer coloring logic that's needed for meshes, adds controls for annotation spacing, point size and stroke in the gear menu. (`@vitessce/neuroglancer`, `@vitessce/example-configs`) ([#2702](https://github.com/vitessce/vitessce/pull/2702))

- Added support for coloring centroids by obsSet groups without hard-coding the annotation property name. (`@vitessce/neuroglancer`, `@vitessce/example-configs`) ([#2692](https://github.com/vitessce/vitessce/pull/2692))

- Keep the accelerated 3D view at its best render quality when not interacting, rather than switching to coarser levels while loading, and render channel colors as picked in the controls (they were shown lighter, e.g. `#FF8000` as `#FFBC00`). (`@vitessce/spatial-accelerated`) ([#2710](https://github.com/vitessce/vitessce/pull/2710))


## 4.2.1

### Patch Changes

- Fix bug that caused errors reading .h5ad files. Add support for reading .h5ad files without a corresponding reference JSON file. (`@vitessce/zarr-utils`) ([#2700](https://github.com/vitessce/vitessce/pull/2700))

- The accelerated 3D view now reads and writes its camera via the `spatialCameraSnapshot` coordination type (in the physical units of the image), rather than `spatialZoom`/`spatialTarget*`/`spatialRotation*` in the units of its scene, so that its camera can be synchronized with Neuroglancer and other `spatialBeta` 3D views. (`@vitessce/spatial-accelerated`, `@vitessce/spatial-beta`, `@vitessce/all`, `@vitessce/example-configs`) ([#2686](https://github.com/vitessce/vitessce/pull/2686))

- Improve the accelerated 3D view: load levels within the page table address limits (binning Z of stacks deeper than 4096 planes), show volume size and loading levels in an info panel, prioritize overview bricks, coalesce range reads of sharded Zarr, accept uppercase OME-Zarr axis names, and add a `volumeZReduction` option. Brick requests that are still pending when the camera moves are aborted if those bricks are no longer needed. Implement an opt-in `volumeProgressiveLoading` mode that loads requested bricks after their missing coarser-level ancestors. (`@vitessce/spatial-accelerated`, `@vitessce/spatial-beta`, `@vitessce/layer-controller-beta`, `@vitessce/spatial-utils`, `@vitessce/zarr-utils`, `@vitessce/example-configs`) ([#2686](https://github.com/vitessce/vitessce/pull/2686))
  The layer controller's LOD slider now halves the LOD factor every 25 steps (75% is the default, while 100% gives 2–4 voxels per pixel).


## 4.2.0

### Minor Changes

- Upgrade from the `@janelia-flyem/neuroglancer@2.37.5` fork to mainline `neuroglancer@2.41.2`, with worker code (including WASM decoders) inlined as Blob-URL workers that are lazy-loaded when a Neuroglancer view mounts. (`@vitessce/neuroglancer`, `@vitessce/neuroglancer-workers`) ([#2693](https://github.com/vitessce/vitessce/pull/2693))

### Patch Changes

- Fix linting issues with PR 2691. (`@vitessce/comparative`) ([#2699](https://github.com/vitessce/vitessce/pull/2699))

- Support both single-cell and single-nucleus datasets in the comparative UI by changing the `datasetUrl` prop of `UncontrolledComparative` and `ControlledComparative` components to the explicit `singleCellDatasetUrl` and `singleNucleusDatasetUrl` props. Fix bugs with URL state management syncing. (`@vitessce/comparative`, `@vitessce/biomarker-select`, `@vitessce/styles`, `demo`) ([#2691](https://github.com/vitessce/vitessce/pull/2691))

- Adjust vite and webpack configurations to account for latest Neuroglancer package version styling setup. Update the Neuroglancer styling overrides within Vitessce. (`@vitessce/neuroglancer`) ([#2693](https://github.com/vitessce/vitessce/pull/2693))

- Fix on-demand mesh loading in the docs build, where Docusaurus’s Babel transform broke Set spread ([...set] -> [set]). (`@vitessce/example-configs`, `docs`) ([#2689](https://github.com/vitessce/vitessce/pull/2689))


## 4.1.3

### Patch Changes

- Publish `config-<latestVersion>.base-plugins.schema.json`, a JSON schema built with the base plugins that also validates file definition options, view component names, and coordination values. (`@vitessce/json-schema`) ([#2683](https://github.com/vitessce/vitessce/pull/2683))

- Move `react` from `dependencies` to `peerDependencies` in `@vitessce/neuroglancer` so that consumers are not forced to install an exact React version. (`@vitessce/neuroglancer`) ([#2680](https://github.com/vitessce/vitessce/pull/2680))

- Add `spatialSpotShape` coordination type (`"circle"` or `"square"`). Add a dropdown for selection of a single gene among multiple for segmentation channels and spot layers in the layer-controller-beta view. (`@vitessce/constants-internal`, `@vitessce/gl`, `@vitessce/all`, `@vitessce/spatial-beta`, `@vitessce/annotation-controller`) ([#2644](https://github.com/vitessce/vitessce/pull/2644))

- Added options to enhance Neuroglancer view, such as tooltip, crosshair, axisLines and bounds visibility. (`@vitessce/all`, `@vitessce/example-configs`) ([#2668](https://github.com/vitessce/vitessce/pull/2668))

- Terminate AsyncComputation worker in neuroglancer to avoid piling up of workers on vc.widget() runs within jupyter notebooks -- avoiding a kernel stuck position and wasm out of memory errors. (`@vitessce/neuroglancer`) ([#2687](https://github.com/vitessce/vitessce/pull/2687))


## 4.1.2

### Patch Changes

- Allows support for adding multiple points layers to the Neuroglancer view. Adds the `obsLocations.ng-annotations` file type for segmentation centroids, which are rendered implicitly alongside the segmentation layer with a matching `obsType` (using its visual properties) rather than being listed as point layers. Removes `SegmentationCentroidsController` from the layer controller. (`@vitessce/neuroglancer`, `@vitessce/example-configs`, `@vitessce/layer-controller-beta`, `@vitessce/constants-internal`, `@vitessce/schemas`, `@vitessce/spatial-zarr`, `@vitessce/all`) ([#2659](https://github.com/vitessce/vitessce/pull/2659))

- Added channelSortOption to LayerController. (`@vitessce/layer-controller-beta`, `@vitessce/layer-controller`, `@vitessce/constants-internal`, `@vitessce/spatial`) ([#2676](https://github.com/vitessce/vitessce/pull/2676))


## 4.1.1

### Patch Changes

- Fix crash in the dual scatterplot (`obsType` undefined) by passing the layout view uid to the child scatterplots for coordination lookups. (`@vitessce/scatterplot-embedding`) ([#2667](https://github.com/vitessce/vitessce/pull/2667))

- Fix check-makestyles-keys JSON parse error in deploy action. (`vitessce`) ([#2662](https://github.com/vitessce/vitessce/pull/2662))

- Add `hasAnyAnnotationStory` function, which detects whether a view config contains a non-empty annotation story. Add `removeAnnotationControllerView` function, which removes the annotationController view and stretches the remaining views to fill the full grid width. In `addAnnotationControllerView`, match the height of the new view to the tallest column of existing views. (`@vitessce/annotation-controller`, `@vitessce/all`) ([#2655](https://github.com/vitessce/vitessce/pull/2655))

- Fix jumpy ending of annotation frame transitions by omitting the transition props from the DeckGL viewState once the transition has ended. (`@vitessce/scatterplot`) ([#2661](https://github.com/vitessce/vitessce/pull/2661))

- Added heatmap, violin plot, and scatterplot to the neurogalncer-merfish config. Added configs for the H&E datasets (PanIN and Tissue-classes). (`@vitessce/example-configs`) ([#2646](https://github.com/vitessce/vitessce/pull/2646))

- Add the `tooltipObsSetsMode` coordination type. Setting it to `selected` limits the obs sets listed in hover tooltips to the groups of the current `obsSetSelection`, which keeps tooltips readable for datasets with many obs set groups. The default, `all`, keeps the previous behavior. (`@vitessce/constants-internal`, `@vitessce/all`, `@vitessce/sets-utils`, `@vitessce/vit-s`, `@vitessce/scatterplot-embedding`, `@vitessce/spatial`, `@vitessce/spatial-beta`, `@vitessce/heatmap`) ([#2654](https://github.com/vitessce/vitessce/pull/2654))

- Truncate long channel names in the spatial view's channel names legend to a single line with an ellipsis. (`@vitessce/legend`) ([#2643](https://github.com/vitessce/vitessce/pull/2643))

- Name lazy-loaded chunks of workspace packages after their package (e.g., `spatial-three-[hash].js`) instead of `index-[hash].js`, and strip hashes containing dashes in the bundle size workflow. (`vitessce`) ([#2665](https://github.com/vitessce/vitessce/pull/2665))

- Add two types of detail Neuroglancer views: one to show only a selected/hovered mesh from the primary view, and another to show a zoomed-in view with the camera synced between the two. (`@vitessce/neuroglancer`, `@vitessce/example-configs`) ([#2649](https://github.com/vitessce/vitessce/pull/2649))


## 4.1.0

### Minor Changes

- Upgrade from Material UI (MUI) v7 to v9, and from MUI X Data Grid v8 to v9. Removed the unused @mui/lab dependency. (`@vitessce/styles`) ([#2601](https://github.com/vitessce/vitessce/pull/2601))

### Patch Changes

- Add annotation story editing to the annotation controller (frames, text, view state capture, and shapes drawn on spatial/scatterplot views via a new annotation editing store), and only re-apply annotation shapes when the active frame is edited in-place. (`@vitessce/annotation-controller`, `@vitessce/vit-s`, `@vitessce/styles`, `@vitessce/scatterplot`, `@vitessce/scatterplot-embedding`, `@vitessce/spatial`, `@vitessce/spatial-beta`) ([#2628](https://github.com/vitessce/vitessce/pull/2628))

- Remove repeated validation of selection history after each lasso. Configs and imported files remain validated and upgraded on entry. (`@vitessce/obs-sets-manager`) ([#2629](https://github.com/vitessce/vitessce/pull/2629))

- Fix a flash of the previous selection's colors after a lasso selection made while coloring by feature values. The switch to set-selection coloring is now deferred together with the new selection and colors, so the points change straight from feature values to the new selection. (`@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`) ([#2629](https://github.com/vitessce/vitessce/pull/2629))

- Synced spatialBeta and Neuroglancer interactions and camera using OrbitControls from three.js. (`@vitessce/neuroglancer`, `@vitessce/spatial-beta`, `@vitessce/scatterplot`, `@vitessce/example-configs`) ([#2617](https://github.com/vitessce/vitessce/pull/2617))

- Speed up lasso selection by pruning quadtree nodes against the selection's bounding box and testing candidate points against the exact polygon. Include observations at index zero. (`@vitessce/gl`) ([#2629](https://github.com/vitessce/vitessce/pull/2629))

- Add `requireShiftForMultiSelect` prop to the feature list view to allow toggling multiple features with plain clicks (no shift key) when `enableMultiSelect` is true. (`@vitessce/feature-list`) ([#2634](https://github.com/vitessce/vitessce/pull/2634))

- Only apply the Y-mirror to image layers in the spatialBeta view when synced with Neuroglancer (3D rendering mode with a camera snapshot), fixing misalignment between image and bitmask segmentation layers. (`@vitessce/spatial-beta`) ([#2639](https://github.com/vitessce/vitessce/pull/2639))

- Fix the bottom-right tile of tiled points failing to load by clamping the row group bisection result to the final row group index. (`@vitessce/spatial-zarr`) ([#2638](https://github.com/vitessce/vitessce/pull/2638))

- Fix tiled points not loading in the final row/column of tiles by clamping (rather than throwing on) Morton query rectangles that extend beyond the points bounding box. (`@vitessce/spatial-zarr`) ([#2637](https://github.com/vitessce/vitessce/pull/2637))

- Resolve pathway and other non-gene selections in the biomarker selector to their member genes, so the feature selection receives gene labels instead of the pathway itself. (`@vitessce/biomarker-select`) ([#2632](https://github.com/vitessce/vitessce/pull/2632))

- Adds per feature opacity when genes are added as feature for points (`@vitessce/layer-controller-beta`, `@vitessce/neuroglancer`, `@vitessce/spatial-beta`, `@vitessce/all`) ([#2500](https://github.com/vitessce/vitessce/pull/2500))

- Add the `spatialCameraSnapshot` coordination type to sync cameras between the Neuroglancer and spatialBeta views, vendor the required three/three-stdlib code, and move Neuroglancer `info` fetching into the data loaders. (`@vitessce/neuroglancer`, `@vitessce/spatial-beta`) ([#2617](https://github.com/vitessce/vitessce/pull/2617))


## 4.0.10

### Patch Changes

- Update PR template. (`vitessce`) ([#2625](https://github.com/vitessce/vitessce/pull/2625))


## 4.0.9

### Patch Changes

- Add the `annotationStory.json` file type and `annotationStory` data type, along with the `AnnotationStoryJsonLoader` and `useAnnotationStoryData` hook. The loaded story initializes the `annotationStory` coordination value when it is `null`. (`@vitessce/constants-internal`, `@vitessce/json`, `@vitessce/vit-s`, `@vitessce/all`) ([#2622](https://github.com/vitessce/vitessce/pull/2622))

- Use q1 as lower bound of channel window range default. (`@vitessce/layer-controller-beta`, `@vitessce/spatial-utils`) ([#2614](https://github.com/vitessce/vitessce/pull/2614))

- Treat a 403 response for `.zmetadata` as missing consolidated metadata during automatic config generation, since buckets that deny `s3:ListBucket` return AccessDenied rather than Not Found for keys that do not exist. (`@vitessce/config`, `@vitessce/zarr-utils`) ([#2591](https://github.com/vitessce/vitessce/pull/2591))


## 4.0.8

### Patch Changes

- Add single-cell comparative example to demos. (`@vitessce/statistical-plots`, `@vitessce/comparative`) ([#2588](https://github.com/vitessce/vitessce/pull/2588))

- Updated janelia-flyem-neuroglancer patch to allow rendering annotations with multiple properties (`@vitessce/example-configs`) ([#2583](https://github.com/vitessce/vitessce/pull/2583))


## 4.0.7

### Patch Changes

- Update how adata.var index columns are loaded so that they handle nullable arrays via the \_loadColumn function. (`@vitessce/spatial-zarr`, `@vitessce/zarr`) ([#2594](https://github.com/vitessce/vitessce/pull/2594))

- Fix `Uncaught Error: @react-three/xr is not loaded; call loadXRModule() first.` at page load in consumer bundles. Five XR modules called `getXRModule()` at module scope, which made them depend on the consuming application's chunking: a bundler that folds the lazy XR chunks into an eagerly-evaluated chunk (for example a Vite `manualChunks` rule that groups all of `node_modules`, or an equivalent Webpack `splitChunks` config) evaluated them before `SpatialWrapper` had awaited `loadXRModule()`, throwing before any React component mounted and taking down the whole application rather than just the spatial view. All `getXRModule()` calls now happen at render time inside function bodies, and `xrStore` is replaced by a lazily-created `getXrStore()`, so evaluation order no longer matters. (`@vitessce/spatial-three`) ([#2587](https://github.com/vitessce/vitessce/pull/2587))


## 4.0.6

### Patch Changes

- Fix production build error - add webpack fallback for worker_threads (`docs`) ([#2580](https://github.com/vitessce/vitessce/pull/2580))


## 4.0.5

### Patch Changes

- Make cell set selection changes paint immediately on large datasets: the scatterplot views now defer set selection and color values into a non-urgent render (via useDeferredValue), so the sets manager checkbox updates in the first commit and the per-observation recoloring follows, and the contour stratification pass only runs when contours are visible or the points layer is hidden, instead of on every selection change. (`@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`) ([#2571](https://github.com/vitessce/vitessce/pull/2571))

- Three follow-up optimizations surfaced by the 2M-cell dataset. The remaining dense obs-by-feature loaders (AnnData `obsFeatureColumns`, plain matrix zarr, CSV) now share an allocation guard: an over-budget estimate logs a warning before the attempt, and an allocation failure is rethrown as a descriptive `MatrixTooLargeError` naming the matrix. The spatial views build their lasso/rectangle-selection quadtrees lazily on first use instead of on every data update. Zarr data sources memoize node opens per path, so a node's metadata documents (`.zattrs`/`.zarray`/`.zgroup`) are read once per data source instead of once per access pattern. `loadNumericForDims` uses the contiguous sliced read only when the requested dims actually share chunks, and per-dim reads when each dim has its own chunk column, avoiding needless 2D assembly on per-column-chunked embeddings. (`@vitessce/abstract`, `@vitessce/csv`, `@vitessce/zarr`, `@vitessce/spatial`, `@vitessce/spatial-beta`) ([#2571](https://github.com/vitessce/vitessce/pull/2571))

- Adds support to provide a list of segments (cell-ids) to the neuroglancer view to avoid dependence on obsSets to generate the view (`@vitessce/neuroglancer`, `@vitessce/example-configs`, `@vitessce/schemas`) ([#2547](https://github.com/vitessce/vitessce/pull/2547))

- Cache zarr store reads through the react-query client so concurrent requests for the same chunk share one download (fixes duplicate embedding chunk fetches), load contiguous embedding dims with a single sliced read, and read single-level categorical obs sets as raw codes end-to-end — building the sets tree, membership lookups, and the scatterplot color encoding from typed arrays instead of per-observation strings, with a fallback to the string-based route for scored, multi-level, or non-categorical columns. (`@vitessce/zarr-utils`, `@vitessce/zarr`, `@vitessce/sets-utils`, `@vitessce/types`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`) ([#2568](https://github.com/vitessce/vitessce/pull/2568))

- Improve obs set performance on large datasets: accumulate set colors, memberships, and color indices in linear rather than quadratic time; color the embedding and gating scatterplots from a positional typed array instead of an observation-ID-keyed Map; and build the observation set membership encoding in a web worker, dispatched during idle time and transferred as typed arrays, falling back to the main thread when workers are unavailable. Also fixes `treeToMembershipMap` reporting duplicate set paths for leaf sets shallower than the height of their hierarchy. (`@vitessce/sets-utils`, `@vitessce/workers`, `@vitessce/scatterplot`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/types`, `@vitessce/zarr`, `@vitessce/csv`, `@vitessce/json`) ([#2567](https://github.com/vitessce/vitessce/pull/2567))

- Added a layer coordination type (spatialLayerLabel) that allows users to specify a label for the layers' (`@vitessce/layer-controller-beta`, `@vitessce/neuroglancer`, `@vitessce/constants-internal`, `@vitessce/all`, `@vitessce/example-configs`) ([#2552](https://github.com/vitessce/vitessce/pull/2552))

- Name the obs set that holds observations with a missing categorical value with a shared placeholder, so it renders identically in the sets manager, tooltips, and plots, and so selections of it survive view config serialization. (`@vitessce/utils`, `@vitessce/sets-utils`, `@vitessce/tooltip`) ([#2568](https://github.com/vitessce/vitessce/pull/2568))

- Show a loading overlay while a lasso/rectangle selection is being calculated and applied. At millions of observations the hit test and the selection-driven re-render block the main thread for seconds; the selection layer now signals a busy state, lets the browser paint the view's loading indicator first, and clears it in the same commit that shows the applied selection. (`@vitessce/gl`, `@vitessce/scatterplot`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/spatial`, `@vitessce/spatial-beta`) ([#2571](https://github.com/vitessce/vitessce/pull/2571))

- Read individual features from CSR-encoded obsFeatureMatrix stores by scanning `indices`/`data` in chunks instead of densifying the whole matrix, coalescing concurrent selections into one scan and refusing scans beyond the browser's allocation budget with a descriptive `MatrixTooLargeError`; warn before full-matrix densification that exceeds the budget and report allocation failures descriptively; fix CSC selection on int64 `indptr` and the silent last-column result for unknown features on dense matrices; document that `csc_matrix` is the preferred sparse encoding. (`@vitessce/zarr`, `@vitessce/zarr-utils`, `@vitessce/utils`, `@vitessce/error`, `@vitessce/vit-s`, `docs`) ([#2570](https://github.com/vitessce/vitessce/pull/2570))

- Speed up per-observation work on large datasets: stratify expression values and embedding arrays (violin/dot plots, scatterplot contours) from positional set indices instead of string-keyed map lookups per observation, using raw categorical codes when available; build the observation index map only when a set selection resolves; skip embedding re-alignment and the expression index mapping when the observation indices are the same array; and build the scatterplot's selection quadtree on first use rather than on every embedding change. `stratifyArrays` no longer takes a sampleId-to-obsIds map argument. (`@vitessce/sets-utils`, `@vitessce/vit-s`, `@vitessce/scatterplot`, `@vitessce/scatterplot-embedding`, `@vitessce/statistical-plots`) ([#2571](https://github.com/vitessce/vitessce/pull/2571))

- Upgrade zarrita package version to fix bug reading sharded zarr v3 data. (`@vitessce/spatial-zarr`, `@vitessce/zarr-utils`, `@vitessce/zarr`) ([#2546](https://github.com/vitessce/vitessce/pull/2546))

- Add an obsColors data type (one RGB color per observation), an obsColors.csv file type, a useSegmentationMultiObsColors multi-level data hook, and support for the new obsColors option of obsColorEncoding in the Neuroglancer view. (`@vitessce/constants-internal`, `@vitessce/schemas`, `@vitessce/csv`, `@vitessce/vit-s`, `@vitessce/neuroglancer`, `@vitessce/all`) ([#2547](https://github.com/vitessce/vitessce/pull/2547))


## 4.0.4

### Patch Changes

- Add skills and refactor use-memo-custom-comparison into vit-s. (`@vitessce/vit-s`) ([#2556](https://github.com/vitessce/vitessce/pull/2556))

- Improve responsive layout for layer controller in small containers. (`@vitessce/layer-controller-beta`) ([#2527](https://github.com/vitessce/vitessce/pull/2527))

- Color meshes in the merfish-dataset by cell-types (`@vitessce/example-configs`) ([#2549](https://github.com/vitessce/vitessce/pull/2549))

- Fixed 3D volume rendering in the beta spatial view applying physical pixel size twice, which stretched anisotropic volumes along their coarsest axis by the anisotropy ratio (a 1x1x2 um voxel rendered twice as deep as it should). Restored the "Fix Camera Axis" control in the beta spatial view's plot options menu, so the orbit target can be pinned rather than drifting on every pan. The camera is also re-initialized when switching between 2D and 3D, so a volume is no longer left framed by (or panned out of view with) the camera from the previous mode, and spatialOrbitAxis now round-trips through the beta view's setViewState like the rest of the camera state. (`@vitessce/spatial-beta`) ([#2551](https://github.com/vitessce/vitessce/pull/2551))

- The beta layer controller now honors a `globalDisable3d` prop, so a view config can hide the 3D rendering-mode switch as it could with the legacy layer controller. This matters for configs whose data cannot usefully be volume-rendered, which previously had no way to prevent a user from switching the spatial view into 3D. The beta spatial view also no longer builds a viv `VolumeLayer` for image layers that are hidden: `VolumeLayer` downloads a whole volume per channel from `updateState`, and DeckGL does not gate layer updates on `visible`, so a hidden layer previously paid the full cost of a volume load whenever 3D was switched on. (`@vitessce/layer-controller-beta`, `@vitessce/spatial-beta`) ([#2558](https://github.com/vitessce/vitessce/pull/2558))


## 4.0.3

### Patch Changes

- Added config examples to 3d tissue maps - neuroglancerView (`@vitessce/example-configs`) ([#2544](https://github.com/vitessce/vitessce/pull/2544))


## 4.0.2

### Patch Changes

- In the Neuroglancer view, adds on-demand-mesh-loading when centroids for pointsLayer are available. If there are both meshes and points configured with the same `obsType`, we infer that the points represent centroids of the meshes. (`@vitessce/neuroglancer`, `@vitessce/example-configs`, `@vitessce/schemas`) ([#2470](https://github.com/vitessce/vitessce/pull/2470))

- Added guard for no callbacks in Neuroglancer (`@vitessce/neuroglancer`) ([#2536](https://github.com/vitessce/vitessce/pull/2536))


## 4.0.1

### Patch Changes

- Provides option to sort image channels by original order or alphabetical (`@vitessce/layer-controller-beta`, `@vitessce/layer-controller`, `@vitessce/constants-internal`) ([#2503](https://github.com/vitessce/vitessce/pull/2503))

- Bump node version in github actions release workflow" (`vitessce`) ([#2532](https://github.com/vitessce/vitessce/pull/2532))

- Adds help icon to both LayerControllerBeta and SpatialBeta views (`@vitessce/layer-controller-beta`, `@vitessce/spatial-beta`, `@vitessce/constants-internal`) ([#2512](https://github.com/vitessce/vitessce/pull/2512))

- Changes cursor to move/grab when panning and rotating in NG view. (`@vitessce/neuroglancer`) ([#2499](https://github.com/vitessce/vitessce/pull/2499))

- Added support to preserve the current state of configuration via the Edit button (`docs`) ([#2518](https://github.com/vitessce/vitessce/pull/2518))

- Install threeJS peer deps into app, demo, and docs sites. Fix multiple render target bug. (`@vitessce/spatial-accelerated`, `demo`, `docs`, `app`) ([#2535](https://github.com/vitessce/vitessce/pull/2535))

- Update KPMP comparative example dataset. Improve volcano plot. (`@vitessce/comparative`) ([#2530](https://github.com/vitessce/vitessce/pull/2530))

- Fix build errors in consumer bundlers when the optional `@react-three/xr` peer dependency is not installed. XR modules previously used static named imports of `@react-three/xr`, which bundlers resolve at build time even for lazy-loaded chunks (Vite stubs the missing optional peer, causing MISSING_EXPORT). All XR access now goes through a single dynamic namespace import, so the non-XR 3D view works without `@react-three/xr`. (`@vitessce/spatial-three`) ([#2525](https://github.com/vitessce/vitessce/pull/2525))


## 4.0.0

### Major Changes

- Update to support React 19. `three` and `@react-three/{fiber,drei,xr}` are now peer dependencies — consumers using 3D/spatial/VR views must install them. (`vitessce`) ([#2415](https://github.com/vitessce/vitessce/pull/2415))

### Patch Changes

- Support loading JSON-based configs from GitHub gists with a `.vitessce.json` suffix. (`docs`) ([#2520](https://github.com/vitessce/vitessce/pull/2520))

- - Fixed sort-order gene selection to click-based when FeatureList multi-select is enabled (`@vitessce/feature-list`, `@vitessce/example-configs`) ([#2502](https://github.com/vitessce/vitessce/pull/2502))
  - Added the FeatureAggregateStrategy option for the spatial view to match the scatterplot view.

- Add React 19 dependencies to sync-cdn script. (`@vitessce/dev`) ([#2519](https://github.com/vitessce/vitessce/pull/2519))

- Make FetchStore logic for `getRange` consistent with `get` (`@vitessce/zarr-utils`) ([#2509](https://github.com/vitessce/vitessce/pull/2509))


## 3.9.11

### Patch Changes

- Support for SpatialData shapes format 0.3. (`@vitessce/spatial-zarr`) ([#2495](https://github.com/vitessce/vitessce/pull/2495))


## 3.9.10

### Patch Changes

- Updated tiled points loading implementation to rely on the first 2-4 rows of the points dataframe to compute the bounding box, rather than relying on non-standard metadata (as the new approach only requires sorting). (`@vitessce/spatial-zarr`) ([#2489](https://github.com/vitessce/vitessce/pull/2489))

- Add support for zipped multivec zarr stores for the genomic profiles view. (`@vitessce/constants-internal`, `@vitessce/all`, `@vitessce/config`) ([#2484](https://github.com/vitessce/vitessce/pull/2484))

- Update comparative example dataset. (`@vitessce/comparative`) ([#2481](https://github.com/vitessce/vitessce/pull/2481))


## 3.9.9

### Patch Changes

- Add test fixtures that use anndata Python package versions 0.11 and 0.12 and spatialdata Python package versions 0.3 and 0.7. The anndata 0.12 and spatialdata 0.7 fixtures are written to Zarr v3 format. New unit tests and configurations that use the new fixtures are added. Update the `anndata.zarr` \_loadColumn function to support string-array and nullable-string-array encoding types. Update the `spatialdata.zarr` points format validation to allow points format 0.2. (`@vitessce/zarr`) ([#2479](https://github.com/vitessce/vitessce/pull/2479))


## 3.9.8

### Patch Changes

- Display loading indicator for Neuroglancer view while meshes are loading. (`@vitessce/neuroglancer`) ([#2398](https://github.com/vitessce/vitessce/pull/2398))

- Hide zSlider in layerControllerBeta for 3D datasets (`@vitessce/layer-controller-beta`) ([#2469](https://github.com/vitessce/vitessce/pull/2469))

- Add compatibility layer for loading zarr v3/ome 0.5 in spatialdata. (`@vitessce/spatial-zarr`, `@vitessce/spatial-utils`, `@vitessce/zarr-utils`) ([#2466](https://github.com/vitessce/vitessce/pull/2466))

- Fix cell set expression plot crash on empty obs set selection. (`@vitessce/statistical-plots`) ([#2468](https://github.com/vitessce/vitessce/pull/2468))

- Added per-feature (e.g., gene) controls for selected point features in the layerController. (`@vitessce/layer-controller-beta`, `@vitessce/example-configs`, `@vitessce/icons`) ([#2433](https://github.com/vitessce/vitessce/pull/2433))

- Enable opacity change in Neuroglancer segmentation and annotation layers using their respective opacity sliders in layerController. (`@vitessce/neuroglancer`) ([#2461](https://github.com/vitessce/vitessce/pull/2461))


## 3.9.7

### Patch Changes

- Dsiabled space interaction causing Neuroglancer view to switch to 4Panels layout (`@vitessce/neuroglancer`) ([#2445](https://github.com/vitessce/vitessce/pull/2445))

- Added support for multiple segmentation (i.e., mesh) layers in the Neuroglancer view. (`@vitessce/neuroglancer`, `@vitessce/example-configs`) ([#2438](https://github.com/vitessce/vitessce/pull/2438))

- Added navigation guide for the Neuroglancer View (`@vitessce/neuroglancer`, `@vitessce/styles`, `@vitessce/vit-s`, `docs`) ([#2442](https://github.com/vitessce/vitessce/pull/2442))

- Map the zoom interaction in the `neuroglancer` view to plain mouse wheel events (i.e., do not require any extra key modifiers). (`@vitessce/neuroglancer`) ([#2446](https://github.com/vitessce/vitessce/pull/2446))

- Added async_computation worker to handle sharded data format (`@vitessce/neuroglancer`, `@vitessce/neuroglancer-workers`) ([#2449](https://github.com/vitessce/vitessce/pull/2449))

- Supports hotkeys to switch between multiple camera setting presets by passing the `layerControllerBeta` view a `cameraPresets` prop an array of objects like `{ spatialZoom, spatialX }`. (`@vitessce/layer-controller-beta`, `@vitessce/example-configs`) ([#2448](https://github.com/vitessce/vitessce/pull/2448))

- No longer call onSegmentClick in Neuroglancer.js, for consistency with the 2D views and to resolve a bug causing accidental selections. (`@vitessce/neuroglancer`) ([#2439](https://github.com/vitessce/vitessce/pull/2439))


## 3.9.6

### Patch Changes

- Define obsPoints.ng-annotations as a fileType, enabling users to specify Neuroglancer point annotations via the usual datasets part of the Vitessce configuration. Add logic for controlling segmentation and point layers via the existing layerControllerBeta UI, including coloring and filtering points via the featureList. (`@vitessce/spatial-zarr`, `@vitessce/neuroglancer`, `@vitessce/example-configs`) ([#2420](https://github.com/vitessce/vitessce/pull/2420))

- Use obsType from coordinationValues for pointLayer and spotLayer when available. (`@vitessce/spatial-zarr`, `@vitessce/zarr`, `@vitessce/csv`) ([#2441](https://github.com/vitessce/vitessce/pull/2441))

- Added legend to Neuroglancer view (`@vitessce/neuroglancer`, `@vitessce/constants-internal`) ([#2435](https://github.com/vitessce/vitessce/pull/2435))


## 3.9.5

### Patch Changes

- Update docs site, primarily home page and examples page" (`docs`) ([#2421](https://github.com/vitessce/vitessce/pull/2421))

- Prioritize loading center bricks (before outer bricks) in the spatialAccelerated view. (`@vitessce/spatial-accelerated`) ([#2417](https://github.com/vitessce/vitessce/pull/2417))


## 3.9.4

### Patch Changes

- Move @vitessce/comparative subpackage from examples/ to packages/ in monorepo to ensure it is published to NPM. (`@vitessce/comparative`) ([#2411](https://github.com/vitessce/vitessce/pull/2411))


## 3.9.3

### Patch Changes

- Adds comparative sub-package to export ControlledComparative and UncontrolledComparative components. (`@vitessce/comparative`) ([#2393](https://github.com/vitessce/vitessce/pull/2393))

- Add a default getRange implementation to use when loading SpatialData obsPoints. (`@vitessce/spatial-zarr`, `@vitessce/zarr-utils`) ([#2409](https://github.com/vitessce/vitessce/pull/2409))


## 3.9.2

### Patch Changes

- Add spatialdata blobs example dataset configuration. Improve support for non-tiled SpatialData points when they have a feature_index column mapping each point to an index in the corresponding SpatialData Table var.index column, e.g. to map points to gene indices. (`@vitessce/spatial-zarr`, `@vitessce/spatial-beta`, `@vitessce/example-configs`) ([#2403](https://github.com/vitessce/vitessce/pull/2403))

- Move informational subtitles below relevant views. (`@vitessce/vit-s`) ([#2396](https://github.com/vitessce/vitessce/pull/2396))

- Convert styles package to TypeScript. (`@vitessce/styles`) ([#2400](https://github.com/vitessce/vitessce/pull/2400))


## 3.9.1

### Patch Changes

- Pre-initialize zipped zarr stores to improve loading performance and avoid losing JS context for multiplexing. (`@vitessce/vit-s`) ([#2392](https://github.com/vitessce/vitessce/pull/2392))

- Add spatialdata.zarr options for obsPoints to specify featureIndexColumn and mortonCodeColumn names. (`@vitessce/spatial-zarr`, `@vitessce/example-configs`, `@vitessce/schemas`) ([#2394](https://github.com/vitessce/vitessce/pull/2394))


## 3.9.0

### Minor Changes

- Support loading SpatialData Points in a tiled manner, with features for filtering and coloring. (`@vitessce/layer-controller-beta`, `@vitessce/spatial-zarr`, `@vitessce/spatial-beta`) ([#2286](https://github.com/vitessce/vitessce/pull/2286))


## 3.8.13

### Patch Changes

- Update GitHub Actions workflow permissions to support OIDC trusted publishing (second try). (`@vitessce/all`) ([#2382](https://github.com/vitessce/vitessce/pull/2382))


## 3.8.12

### Patch Changes

- Update GitHub Actions workflow permissions to support OIDC trusted publishing. (`@vitessce/all`) ([#2380](https://github.com/vitessce/vitessce/pull/2380))


## 3.8.11

### Patch Changes

- Support featureAggregationStrategy in spatial-beta and expression-histogram views. (`@vitessce/statistical-plots`, `@vitessce/spatial-beta`, `@vitessce/utils`) ([#2341](https://github.com/vitessce/vitessce/pull/2341))

- Fix bug in featureList view preventing single-select mode. (`@vitessce/feature-list`) ([#2373](https://github.com/vitessce/vitessce/pull/2373))

- Update widths and x-positioning of legend color bar and subtitle text. (`@vitessce/legend`) ([#2379](https://github.com/vitessce/vitessce/pull/2379))

- Update showcase page. (`docs`) ([#2351](https://github.com/vitessce/vitessce/pull/2351))

- Add LOD slider and "stop/restart loading" controls for spatial-accelerated view (`@vitessce/layer-controller-beta`, `@vitessce/spatial-accelerated`, `@vitessce/spatial-beta`, `@vitessce/constants-internal`, `@vitessce/all`, `@vitessce/schemas`, `@vitessce/styles`, `@vitessce/vit-s`) ([#2322](https://github.com/vitessce/vitessce/pull/2322))


## 3.8.10

### Patch Changes

- Enable min/max slider controls for legend. (`@vitessce/scatterplot-embedding`, `@vitessce/heatmap`, `@vitessce/spatial`, `@vitessce/legend`) ([#2365](https://github.com/vitessce/vitessce/pull/2365))

- Increase automatic scatterplot point size (`@vitessce/scatterplot`) ([#2363](https://github.com/vitessce/vitessce/pull/2363))

- Improvements to generateConfig to support Zarr stores containing recarrays (will skip rather than error) and to reduce network requests by passing the `kind` parameter to zarr.open. (`@vitessce/launcher`, `@vitessce/config`) ([#2366](https://github.com/vitessce/vitessce/pull/2366))


## 3.8.9

### Patch Changes

- Support featureAggregationStrategy in scatterplot view. Perform aggregation prior to uint8 normalization. (`@vitessce/scatterplot-embedding`, `@vitessce/utils`) ([#2335](https://github.com/vitessce/vitessce/pull/2335))

- Fix VitessceGrid regression preventing resizing/moving views in the grid, introduced in v3.8.7. (`@vitessce/vit-s`) ([#2337](https://github.com/vitessce/vitessce/pull/2337))

- Preserve hidden selected gene in featureList when enableMultiSelect is true. (`@vitessce/feature-list`) ([#2332](https://github.com/vitessce/vitessce/pull/2332))


## 3.8.8

### Patch Changes

- Fix parquet-reading bug involving range-type table indices. Implement FlatFileSystemStore.getRange for dropped files. (`@vitessce/spatial-zarr`) ([#2326](https://github.com/vitessce/vitessce/pull/2326))


## 3.8.7

### Patch Changes

- Fixes for BigInt bugs when using SpatialData shapes and points. Pass queryClient to DataSourceClass constructor. (`@vitessce/spatial-zarr`, `@vitessce/vit-s`) ([#2323](https://github.com/vitessce/vitessce/pull/2323))

- Fix tooltip regression in spatialBeta view. (`@vitessce/spatial-beta`) ([#2325](https://github.com/vitessce/vitessce/pull/2325))


## 3.8.6

### Patch Changes

- Implement a `<Launcher />` component to modularize the Vitessce launcher UI and make the data-centric options more prominent. (`@vitessce/config`, `@vitessce/vit-s`, `docs`) ([#2151](https://github.com/vitessce/vitessce/pull/2151))

- Guard against WebGL context loss while loading volume data. (`@vitessce/spatial-accelerated`) ([#2313](https://github.com/vitessce/vitessce/pull/2313))


## 3.8.5

### Patch Changes

- Ensure featureAggregationStrategy is cleared upon new selection in FeatureStatsTable. Remove views from kpmp-aug-2025 pageMode config for simpler UI. (`@vitessce/scatterplot-embedding`, `@vitessce/statistical-plots`, `@vitessce/example-configs`) ([#2300](https://github.com/vitessce/vitessce/pull/2300))


## 3.8.4

### Patch Changes

- Add EasyVitessce to docs. Update showcase. Minor updates to docs navbar. (`docs`) ([#2290](https://github.com/vitessce/vitessce/pull/2290))

- Added support for featureLabels in spatialdata files (`@vitessce/spatial-zarr`, `@vitessce/all`, `@vitessce/schemas`) ([#2302](https://github.com/vitessce/vitessce/pull/2302))


## 3.8.3

### Patch Changes

- Use --dev and --no-minify options when building the "versioned" docs site that will live at legacy.vitessce.io/docs/{date}/{commit}/ (`docs`) ([#2284](https://github.com/vitessce/vitessce/pull/2284))


## 3.8.2

### Patch Changes

- Add note about sparse matrices. (`docs`) ([#2278](https://github.com/vitessce/vitessce/pull/2278))

- Fix behavior of three/accelerated flags in props of spatialBeta view. Bump zarrita dependency to pull in URL decoding fix. (`@vitessce/spatial-beta`, `@vitessce/zarr`) ([#2279](https://github.com/vitessce/vitessce/pull/2279))

- Neuroglancer viewerState via dataset.addFile (`@vitessce/spatial-zarr`, `@vitessce/neuroglancer`, `@vitessce/constants-internal`, `@vitessce/all`, `@vitessce/example-configs`, `@vitessce/schemas`, `@vitessce/vit-s`) ([#2273](https://github.com/vitessce/vitessce/pull/2273))


## 3.8.1

### Patch Changes

- Fix coordination type docs and add test to ensure every viewType is mapped to an array of coordinationTypes. (`@vitessce/constants-internal`) ([#2270](https://github.com/vitessce/vitessce/pull/2270))

- Fix gating scatterplot view. Bugs during MUI upgrade were preventing multi-selection of genes; for now, have split into two single select inputs. Also needed to specify `embeddingPointsVisible: true` (prop of `Scatterplot` component). (`@vitessce/scatterplot-gating`, `@vitessce/scatterplot`) ([#2271](https://github.com/vitessce/vitessce/pull/2271))


## 3.8.0

### Minor Changes

- Adds the spatialAccelerated view for rendering of large image volumes. (`@vitessce/spatial-accelerated`) ([#2264](https://github.com/vitessce/vitessce/pull/2264))

### Patch Changes

- Assume Parquet geometry column is WKB-encoded if it lacks encoding metadata. (`@vitessce/spatial-zarr`) ([#2268](https://github.com/vitessce/vitessce/pull/2268))


## 3.7.1

### Patch Changes

- Refined coordination between Neuroglancer and Spatial views (`@vitessce/neuroglancer`, `@vitessce/example-configs`) ([#2148](https://github.com/vitessce/vitessce/pull/2148))

- Adds error messages for non-pyramidal images and missing offsets file (`@vitessce/ome-tiff`, `demo`) ([#2262](https://github.com/vitessce/vitessce/pull/2262))


## 3.7.0

### Minor Changes

- Upgraded vite to version7 (`@vitessce/layer-controller-beta`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/statistical-plots`, `@vitessce/biomarker-select`, `@vitessce/genomic-profiles`, `@vitessce/layer-controller`, `@vitessce/obs-sets-manager`, `@vitessce/link-controller`, `@vitessce/spatial-three`, `@vitessce/spatial-zarr`, `@vitessce/feature-list`, `@vitessce/neuroglancer`, `@vitessce/spatial-beta`, `@vitessce/description`, `@vitessce/scatterplot`, `@vitessce/neuroglancer-workers`, `@vitessce/abstract`, `@vitessce/ome-tiff`, `@vitessce/spatial-utils`, `@vitessce/constants-internal`, `@vitessce/export-utils`, `@vitessce/heatmap`, `@vitessce/spatial`, `@vitessce/image-utils`, `@vitessce/utils`, `@vitessce/status`, `@vitessce/sets-utils`, `@vitessce/zarr-utils`, `@vitessce/json`, `@vitessce/zarr`, `@vitessce/csv`, `@vitessce/glb`, `@vitessce/json-schema`, `@vitessce/constants`, `vitessce`, `@vitessce/all`, `@vitessce/dev`, `@vitessce/globals`, `@vitessce/plugins`, `@vitessce/schemas`, `@vitessce/tooltip`, `@vitessce/workers`, `@vitessce/config`, `@vitessce/legend`, `@vitessce/styles`, `@vitessce/error`, `@vitessce/types`, `@vitessce/vit-s`, `@vitessce/vega`, `@vitessce/gl`, `demo`, `docs`) ([#2251](https://github.com/vitessce/vitessce/pull/2251))

### Patch Changes

- Add dropdown for selection of quantitative colormap to layerControllerBeta. Update bitmask layer shader to support a per-bitmask colormap function. (`@vitessce/layer-controller-beta`, `@vitessce/spatial-zarr`, `@vitessce/gl`) ([#2259](https://github.com/vitessce/vitessce/pull/2259))

- Added fix for overflowing legends outside the parent grid container. (`@vitessce/legend`) ([#2248](https://github.com/vitessce/vitessce/pull/2248))

- Added examples from Vitessce Link site (`docs`) ([#2247](https://github.com/vitessce/vitessce/pull/2247))


## 3.6.18

### Patch Changes

- Implement meta-coordination in all views. (`@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/statistical-plots`, `@vitessce/biomarker-select`, `@vitessce/genomic-profiles`, `@vitessce/obs-sets-manager`, `@vitessce/feature-list`, `@vitessce/neuroglancer`, `@vitessce/description`, `@vitessce/heatmap`, `@vitessce/status`) ([#2245](https://github.com/vitessce/vitessce/pull/2245))

- Fix bug overwriting config-based initialization of obsSetExpansion in obsSets view. Ensure initialization of segmentationChannel coordination values in SpatialDataObsSegmentations (polygon) loader. (`@vitessce/obs-sets-manager`, `@vitessce/spatial-zarr`) ([#2243](https://github.com/vitessce/vitessce/pull/2243))


## 3.6.17

### Patch Changes

- Hide image layer completely on `spatialLayerVisible: false` (`@vitessce/spatial-beta`) ([#2241](https://github.com/vitessce/vitessce/pull/2241))


## 3.6.16

### Patch Changes

- Fixes linkController bug. (`@vitessce/link-controller`) ([#2239](https://github.com/vitessce/vitessce/pull/2239))


## 3.6.15

### Patch Changes

- Fix bug preventing coloring bitmask by obsSets colors on initial load. (`@vitessce/spatial-beta`, `@vitessce/gl`) ([#2235](https://github.com/vitessce/vitessce/pull/2235))

- Support zipped .zarr directories without cd-ing inside during zipping. (`@vitessce/zarr-utils`) ([#2236](https://github.com/vitessce/vitessce/pull/2236))

- Add linkController view to more example configs. Modify linkController message handling to set linkID prop in the configuration when null. (`@vitessce/link-controller`, `@vitessce/example-configs`) ([#2226](https://github.com/vitessce/vitessce/pull/2226))


## 3.6.14

### Patch Changes

- Fix updateTriggers for getExpressionValue of PolygonLayer and ScaledExpressionExtension in spatialBeta view, to ensure that polygon segmentations can be colored by expression value as intended. (`@vitessce/spatial-beta`) ([#2230](https://github.com/vitessce/vitessce/pull/2230))

- Add data loader for obsEmbedding.spatialdata.zarr to enable loading dimensionality reduction scatterplot coordinates from SpatialData Table elements (within obsm). (`@vitessce/spatial-zarr`, `@vitessce/constants-internal`, `@vitessce/example-configs`, `@vitessce/schemas`) ([#2227](https://github.com/vitessce/vitessce/pull/2227))

- Fix styles and sizing for FeatureList virtual-scrolling table element. (`@vitessce/feature-list`) ([#2232](https://github.com/vitessce/vitessce/pull/2232))


## 3.6.13

### Patch Changes

- Ensure that zip-based alternative fileTypes are registered for spatialdata fileTypes. (`@vitessce/all`) ([#2224](https://github.com/vitessce/vitessce/pull/2224))


## 3.6.12

### Patch Changes

- Support requestInit param for VitessceConfigDataset.addFile method. (`@vitessce/config`) ([#1855](https://github.com/vitessce/vitessce/pull/1855))

- Fix jsdoc type annotation for VitessceConfig.addView options.mapping parameter. (`@vitessce/config`) ([#2222](https://github.com/vitessce/vitessce/pull/2222))

- Fixes type errors during local dev build (`@vitessce/spatial-zarr`) ([#2220](https://github.com/vitessce/vitessce/pull/2220))

- Fix broken links in readme/docs. (`docs`) ([#2215](https://github.com/vitessce/vitessce/pull/2215))

- Fix SpatialData coordinate transformations bugs. Traverse DAG of coordinate transformations to identify target path. Refactor model matrix generation code in data loader classes. (`@vitessce/spatial-zarr`, `@vitessce/spatial-utils`) ([#2216](https://github.com/vitessce/vitessce/pull/2216))


## 3.6.11

### Patch Changes

- Make the draggableHandle class more specific (the title text rather than the title container) to prevent accidental activation of dragging state (e.g., when opening the plot options dropdown). (`@vitessce/vit-s`) ([#2214](https://github.com/vitessce/vitessce/pull/2214))

- Add click handler for dot plot. Support 'greys' colormap selection. (`@vitessce/statistical-plots`, `@vitessce/legend`) ([#2159](https://github.com/vitessce/vitessce/pull/2159))


## 3.6.10

### Patch Changes

- Fix obsSpots bug preventing coordinate transformation. (`@vitessce/spatial-zarr`) ([#2209](https://github.com/vitessce/vitessce/pull/2209))


## 3.6.9

### Patch Changes

- Fixes a bug in which DataSource classes were not selected correctly following JS bundle minification, as the class names were being mapped to conflicting minified strings. (`@vitessce/vit-s`) ([#2207](https://github.com/vitessce/vitessce/pull/2207))


## 3.6.8

### Patch Changes

- Support loading SpatialData Points elements. (`@vitessce/spatial-zarr`, `@vitessce/spatial-beta`) ([#2183](https://github.com/vitessce/vitessce/pull/2183))

- Improve error handling: allow errors thrown in data loaders to halt react-query. Pass data-loading errors to TitleInfo for display in the UI. (`@vitessce/error`, `@vitessce/vit-s`) ([#2202](https://github.com/vitessce/vitessce/pull/2202))


## 3.6.7

### Patch Changes

- Fix bug preventing loading SpatialData attrs for shapes elements to obtain format version. Normalize coordinate transformation for SpatialData image elements to enable sequence-type transformations. (`@vitessce/spatial-zarr`, `@vitessce/image-utils`) ([#2189](https://github.com/vitessce/vitessce/pull/2189))


## 3.6.6

### Patch Changes

- Violin plot title uses featureValueType instead of hard-coded "Expression". (`@vitessce/statistical-plots`) ([#2178](https://github.com/vitessce/vitessce/pull/2178))

- Update KPMP configuration: add statistical plots and PTC sets. (`@vitessce/example-configs`) ([#2181](https://github.com/vitessce/vitessce/pull/2181))

- Fix CSS for genomicProfiles view so that HiGlass renders correctly. Add support for passing a Zarr store object to the HiGlass Zarr Multivec plugin data fetcher. (`@vitessce/genomic-profiles`) ([#2184](https://github.com/vitessce/vitessce/pull/2184))


## 3.6.5

### Patch Changes

- Support polygons stored in SpatialData shapes elements. (`@vitessce/spatial-zarr`) ([#2168](https://github.com/vitessce/vitessce/pull/2168))


## 3.6.4

### Patch Changes

- Add a new generateConfig implementation. (`@vitessce/config`) ([#2155](https://github.com/vitessce/vitessce/pull/2155))

- Add obsFeatureColumns option for anndata.zarr fileType. (`@vitessce/schemas`) ([#2156](https://github.com/vitessce/vitessce/pull/2156))


## 3.6.3

### Patch Changes

- Support the latest spatialdata table metadata format. (`@vitessce/spatial-zarr`) ([#2138](https://github.com/vitessce/vitessce/pull/2138))

- Override photometricInterpretation from image metadata in blin-2019 example. (`@vitessce/example-configs`) ([#2143](https://github.com/vitessce/vitessce/pull/2143))

- Updated genes_filtered file bucket to data-v1 (`@vitessce/biomarker-select`) ([#2141](https://github.com/vitessce/vitessce/pull/2141))

- Fix bug preventing correct feature value extents in spatialBeta view legend (`@vitessce/legend`) ([#2149](https://github.com/vitessce/vitessce/pull/2149))


## 3.6.2

### Patch Changes

- Fix React.lazy and patch neuroglancer to prevent crashing in docs site and Jupyter widget contexts. (`@vitessce/neuroglancer`) ([#2130](https://github.com/vitessce/vitessce/pull/2130))


## 3.6.1

### Patch Changes

- Added coordination between Neuroglancer and other views (`@vitessce/neuroglancer`, `@vitessce/constants-internal`, `@vitessce/example-configs`, `@vitessce/vit-s`) ([#2084](https://github.com/vitessce/vitessce/pull/2084))

- Upgrade Zustand from v3 to v5. Upgrade react-query from v4 to v5. (`@vitessce/vit-s`) ([#2128](https://github.com/vitessce/vitessce/pull/2128))


## 3.6.0

### Minor Changes

- Support React v19. Upgrade docs site to Docusaurus v3. (`vitessce`, `demo`, `docs`) ([#2127](https://github.com/vitessce/vitessce/pull/2127))

- Upgrade from Material UI (MUI) v4 to v7. (`@vitessce/styles`) ([#2124](https://github.com/vitessce/vitessce/pull/2124))

### Patch Changes

- Add CLI for creating a new view. (`vitessce`) ([#2120](https://github.com/vitessce/vitessce/pull/2120))

- Update showcase page of docs. (`docs`) ([#2123](https://github.com/vitessce/vitessce/pull/2123))

- Update tutorials for plugins. Add last_updated dates to tutorials. (`docs`) ([#2125](https://github.com/vitessce/vitessce/pull/2125))


## 3.5.12

### Patch Changes

- Updated tutorial for gh-pages deployment (`docs`) ([#2113](https://github.com/vitessce/vitessce/pull/2113))

- Use PhotometricInterpretation TIFF metadata rather than heuristic in spatial/layerController views to determine RGB vs. not. Use photometricInterpretation coordination type in spatial/layerController views to enable overriding TIFF metadata when necessary. (`@vitessce/layer-controller`, `@vitessce/spatial`) ([#2107](https://github.com/vitessce/vitessce/pull/2107))

- Fixed transformation matrix for assuming xy having equal physical sizes (`@vitessce/spatial-utils`) ([#2112](https://github.com/vitessce/vitessce/pull/2112))

- Update showcase and docs. (`docs`) ([#2117](https://github.com/vitessce/vitessce/pull/2117))


## 3.5.11

### Patch Changes

- Allow for spatialdata tablePath to be used for obsIndex and also allow for lack of trailing slash. (`@vitessce/spatial-zarr`, `@vitessce/zarr`) ([#2097](https://github.com/vitessce/vitessce/pull/2097))

- Fix unit tests. (`@vitessce/statistical-plots`, `@vitessce/sets-utils`) ([#2104](https://github.com/vitessce/vitessce/pull/2104))

- Limit the bar heights in the cell type composition plot. Update help text in comparative configurations. (`@vitessce/statistical-plots`, `@vitessce/example-configs`) ([#2106](https://github.com/vitessce/vitessce/pull/2106))

- Support featureAggregationStrategy for scatterplot and violin plot. Fix bug with obsIndex/varIndex with categorical pandas column. Temporary workaround for reactome terms. (`@vitessce/scatterplot-embedding`, `@vitessce/statistical-plots`, `@vitessce/zarr`, `@vitessce/example-configs`, `@vitessce/legend`) ([#2102](https://github.com/vitessce/vitessce/pull/2102))

- traverse quadtree with overlapping points (`@vitessce/gl`) ([#2100](https://github.com/vitessce/vitessce/pull/2100))

- Minor bug fixes for comparative data loader error states. Improvements to plot subtitles. Bug fix for embedding scatterplot. (`@vitessce/scatterplot-embedding`, `@vitessce/statistical-plots`, `@vitessce/scatterplot`) ([#2095](https://github.com/vitessce/vitessce/pull/2095))

- Fixed error thrown by RasterJson when incorrect filetype is used (`@vitessce/json`, `@vitessce/legend`) ([#2093](https://github.com/vitessce/vitessce/pull/2093))

- Update kpmp-premiere config to reflect reprocessing of data. Update featureSetStats info to reflect usage of Reactome pathways. Update obsSetStats loading to not require covariate column. (`@vitessce/statistical-plots`, `@vitessce/zarr`, `@vitessce/example-configs`, `@vitessce/schemas`) ([#2099](https://github.com/vitessce/vitessce/pull/2099))


## 3.5.10

### Patch Changes

- Fix bugs to ensure that statistical plots can be used with no sample set selection. Add basic sample set pair manager view for sidebar. (`@vitessce/scatterplot-embedding`, `@vitessce/statistical-plots`, `@vitessce/biomarker-select`, `@vitessce/scatterplot`, `@vitessce/sets-utils`) ([#2082](https://github.com/vitessce/vitessce/pull/2082))

- Improve text positioning when scatterplot is rendering contours. (`@vitessce/scatterplot-embedding`, `@vitessce/scatterplot`, `@vitessce/gl`) ([#2086](https://github.com/vitessce/vitessce/pull/2086))

- Add table view for differential expression results. (`@vitessce/statistical-plots`) ([#2087](https://github.com/vitessce/vitessce/pull/2087))

- Added props to voilinPlot for title and xAxisTitles (`@vitessce/statistical-plots`, `@vitessce/vit-s`) ([#2088](https://github.com/vitessce/vitessce/pull/2088))


## 3.5.9

### Patch Changes

- Adds click handler for treemap, sticky header in pageMode example. Adds pageMode support for vitessce.io docs site. Adds a comparative analysis docs page. (`@vitessce/statistical-plots`, `@vitessce/biomarker-select`, `@vitessce/utils`) ([#2080](https://github.com/vitessce/vitessce/pull/2080))


## 3.5.8

### Patch Changes

- Update react prop docs. (`docs`) ([#2051](https://github.com/vitessce/vitessce/pull/2051))

- Added Neuroglancer component as vitessce view (`@vitessce/neuroglancer`, `@vitessce/constants-internal`, `@vitessce/all`, `@vitessce/example-configs`, `demo`) ([#2033](https://github.com/vitessce/vitessce/pull/2033))

- Wrap VitS and view components in ErrorBoundaries. (`@vitessce/vit-s`) ([#2052](https://github.com/vitessce/vitessce/pull/2052))

- Upgrade to `zarrita` version with re-exports for `@zarrita/` packages (`@vitessce/spatial-zarr`, `@vitessce/zarr-utils`, `@vitessce/zarr`, `@vitessce/types`) ([#2044](https://github.com/vitessce/vitessce/pull/2044))

- Add `featureStats`, `featureSetStats`, and `obsSetStats` data types and data loaders. Add volcano plot, gene set enrichment bar plot, and cell type composition bar plot views. (`@vitessce/statistical-plots`, `@vitessce/biomarker-select`, `@vitessce/constants-internal`, `@vitessce/zarr`, `@vitessce/schemas`) ([#2063](https://github.com/vitessce/vitessce/pull/2063))

- Do not error for 403 errors. (`@vitessce/zarr-utils`) ([#2069](https://github.com/vitessce/vitessce/pull/2069))

- Added a default scaling value when the file does not provide information, in spatial-utils file for SpatialThree view. (`@vitessce/spatial-three`) ([#2050](https://github.com/vitessce/vitessce/pull/2050))

- Update CCF-UI test to fix failures. (`html`) ([#2048](https://github.com/vitessce/vitessce/pull/2048))


## 3.5.7

### Patch Changes

- Added support for debugMode and logLevel (`@vitessce/link-controller`, `@vitessce/spatial-zarr`, `@vitessce/abstract`, `@vitessce/spatial-utils`, `@vitessce/constants-internal`, `@vitessce/export-utils`, `@vitessce/spatial`, `@vitessce/image-utils`, `@vitessce/utils`, `@vitessce/sets-utils`, `@vitessce/json`, `@vitessce/zarr`, `@vitessce/constants`, `@vitessce/all`, `@vitessce/globals`, `@vitessce/schemas`, `@vitessce/config`, `@vitessce/vit-s`, `@vitessce/gl`, `demo`, `docs`) ([#2037](https://github.com/vitessce/vitessce/pull/2037))

- Add treemap view. (`@vitessce/statistical-plots`) ([#2032](https://github.com/vitessce/vitessce/pull/2032))

- Update kpmp-spatial-atlas example config to add more views. (`@vitessce/example-configs`) ([#2040](https://github.com/vitessce/vitessce/pull/2040))


## 3.5.6

### Patch Changes

- Fix bug where tooltips would not appear when mousing over the body of unfilled polygons/segments in spatial beta component. (`@vitessce/spatial-beta`) ([#2031](https://github.com/vitessce/vitessce/pull/2031))

- Add dualScatterplot view. (`@vitessce/scatterplot-embedding`) ([#2014](https://github.com/vitessce/vitessce/pull/2014))


## 3.5.5

### Patch Changes

- Allow useExpandedFeatureLabelsMap to return success when disabled. (`@vitessce/vit-s`) ([#2024](https://github.com/vitessce/vitessce/pull/2024))

- Added search to docs (`docs`) ([#2021](https://github.com/vitessce/vitessce/pull/2021))


## 3.5.4

### Patch Changes

- Fix bug when loading shapes.parquet files from RPC-based zarr stores in vitessce-python. (`@vitessce/spatial-zarr`) ([#2013](https://github.com/vitessce/vitessce/pull/2013))


## 3.5.3

### Patch Changes

- Molecular observations now have tooltips when hovered over. (`@vitessce/spatial`) ([#1998](https://github.com/vitessce/vitessce/pull/1998))

- Added support for mapping ensemble gene ids to gene symbols. (`@vitessce/feature-list`, `@vitessce/heatmap`, `@vitessce/tooltip`, `@vitessce/vit-s`) ([#1970](https://github.com/vitessce/vitessce/pull/1970))

- Extracted abstract loaders and errors from core vit-s package to eliminate circular dependencies. Extracted spatial zarr utils to avoid pulling in spatial subdependencies when only concerned with basic zarr loading functionalities. (`@vitessce/abstract`, `@vitessce/ome-tiff`, `@vitessce/json`, `@vitessce/zarr`, `@vitessce/spatial-zarr`, `@vitessce/csv`, `@vitessce/glb`, `vitessce`, `@vitessce/all`, `@vitessce/example-plugins`, `@vitessce/vit-s`) ([#2006](https://github.com/vitessce/vitessce/pull/2006))

- Add linkController view type. Update state hooks in vit-s subpackage to set the mostRecentConfigSource value. (`@vitessce/link-controller`) ([#1933](https://github.com/vitessce/vitessce/pull/1933))

- Addressed accessibility issues with icons (`@vitessce/obs-sets-manager`, `@vitessce/scatterplot`) ([#2004](https://github.com/vitessce/vitessce/pull/2004))


## 3.5.2

### Patch Changes

- Fix tooltips in segmentations without locations in spatial layer (`@vitessce/spatial`) ([#1982](https://github.com/vitessce/vitessce/pull/1982))


## 3.5.1

### Patch Changes

- Added support to map channelNames to channelIndices provided via SpatialTargetC (`@vitessce/spatial-beta`) ([#1971](https://github.com/vitessce/vitessce/pull/1971))

- Export usePageModeView from main vitessce package. (`@vitessce/all`) ([#1986](https://github.com/vitessce/vitessce/pull/1986))

- Add Spatial Atlas example config. (`@vitessce/example-configs`) ([#1985](https://github.com/vitessce/vitessce/pull/1985))


## 3.5.0

### Minor Changes

- Add NaN percentage to legend (`@vitessce/legend`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/heatmap`, `@vitessce/spatial`, `@vitessce/vit-s`) ([#1947](https://github.com/vitessce/vitessce/pull/1947))

### Patch Changes

- Fix obs index within AnnData-Zarr test fixture. (`@vitessce/zarr`) ([#1948](https://github.com/vitessce/vitessce/pull/1948))

- Fix scatterplot point layer z-index bug. (`@vitessce/scatterplot`) ([#1967](https://github.com/vitessce/vitessce/pull/1967))

- Correct x-axis label in `CellSetSizesPlot` (`@vitessce/statistical-plots`) ([#1949](https://github.com/vitessce/vitessce/pull/1949))

- Add biomarker-select view. Update pageMode functionality. Register default async function plugins, allow them to use queryClient. Add types related to knowledge. (`@vitessce/biomarker-select`, `@vitessce/constants-internal`, `@vitessce/example-configs`, `@vitessce/config`, `@vitessce/types`, `@vitessce/vit-s`) ([#1889](https://github.com/vitessce/vitessce/pull/1889))

- Fix tooltips in spatialBeta polygon segmentation (`@vitessce/spatial-beta`) ([#1966](https://github.com/vitessce/vitessce/pull/1966))

- Update citation info. (`docs`) ([#1959](https://github.com/vitessce/vitessce/pull/1959))

- Try removing dynamic import polyfill via a webpack ignore comment. (`@vitessce/zarr`) ([#1960](https://github.com/vitessce/vitessce/pull/1960))


## 3.4.14

### Patch Changes

- Support parquet-based spatialdata shapes for obsSpots. Incremental update to spatialdata file options schema. (`@vitessce/zarr`, `@vitessce/schemas`, `@vitessce/types`) ([#1849](https://github.com/vitessce/vitessce/pull/1849))


## 3.4.13

### Patch Changes

- Added support for ome-zarr-zip files (`@vitessce/constants-internal`, `@vitessce/all`, `@vitessce/example-configs`) ([#1945](https://github.com/vitessce/vitessce/pull/1945))

- Add a config that uses a spatialBeta view and relies on auto-initialization of the coordination space. (`@vitessce/example-configs`) ([#1901](https://github.com/vitessce/vitessce/pull/1901))


## 3.4.12

### Patch Changes

- Add more exports that are required for accessing multi-level coordination from python-defined plugin views. (`@vitessce/all`) ([#1942](https://github.com/vitessce/vitessce/pull/1942))

- Fix incorrect obsSets.spatialdata.zarr file definition schema. Add featureLabelsType coordination type. (`@vitessce/constants-internal`, `@vitessce/schemas`) ([#1938](https://github.com/vitessce/vitessce/pull/1938))


## 3.4.11

### Patch Changes

- Update showcase page of docs. (`docs`) ([#1939](https://github.com/vitessce/vitessce/pull/1939))

- Add obsSets to tooltip for Segmetations (`@vitessce/spatial-beta`) ([#1936](https://github.com/vitessce/vitessce/pull/1936))

- Added help text overlay for the views (`@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/statistical-plots`, `@vitessce/genomic-profiles`, `@vitessce/layer-controller`, `@vitessce/obs-sets-manager`, `@vitessce/feature-list`, `@vitessce/description`, `@vitessce/constants-internal`, `@vitessce/heatmap`, `@vitessce/spatial`, `@vitessce/status`, `@vitessce/vit-s`) ([#1911](https://github.com/vitessce/vitessce/pull/1911))


## 3.4.10

### Patch Changes

- Support anndata-as-h5ad via Zarr reference specs. (`@vitessce/constants-internal`, `@vitessce/zarr-utils`, `@vitessce/schemas`) ([#1811](https://github.com/vitessce/vitessce/pull/1811))

- Fixes the svg length error for legends in dev environment due to missing props (`@vitessce/scatterplot-embedding`, `@vitessce/heatmap`, `@vitessce/spatial`) ([#1925](https://github.com/vitessce/vitessce/pull/1925))

- Implement sequence transformation for OME-NGFF / SpatialData. (`@vitessce/spatial-utils`) ([#1900](https://github.com/vitessce/vitessce/pull/1900))

- Increase timeout for CCF test due to long loading time for CCF web component. (`vitessce`) ([#1931](https://github.com/vitessce/vitessce/pull/1931))

- Fixes type for the constants (`@vitessce/constants`, `vitessce`, `@vitessce/dev`) ([#1914](https://github.com/vitessce/vitessce/pull/1914))

- Support for markdown (rich text) in the description view (`@vitessce/description`, `@vitessce/constants-internal`, `@vitessce/example-configs`) ([#1924](https://github.com/vitessce/vitessce/pull/1924))

- Bump higlass version to fix css issue. (`@vitessce/genomic-profiles`) ([#1930](https://github.com/vitessce/vitessce/pull/1930))


## 3.4.9

### Patch Changes

- Fix issue in versioned URLs. (`vitessce`) ([#1917](https://github.com/vitessce/vitessce/pull/1917))


## 3.4.8

### Patch Changes

- Add configs for paper figures. (`@vitessce/statistical-plots`, `@vitessce/sets-utils`, `@vitessce/example-configs`) ([#1915](https://github.com/vitessce/vitessce/pull/1915))


## 3.4.7

### Patch Changes

- Update GH actions. (`vitessce`) ([#1913](https://github.com/vitessce/vitessce/pull/1913))

- Add sampleSets and sampleEdges data types, with file types for CSV and AnnData, respectively. (`@vitessce/constants-internal`, `@vitessce/zarr`, `@vitessce/csv`, `@vitessce/schemas`) ([#1793](https://github.com/vitessce/vitessce/pull/1793))

- Switch from using TypeScript v5.5 via nightly release to the official release (`vitessce`) ([#1902](https://github.com/vitessce/vitessce/pull/1902))

- Add support for pageMode prop on Vitessce and VitS components. (`@vitessce/vit-s`) ([#1885](https://github.com/vitessce/vitessce/pull/1885))

- Add support for plugin async functions. (`@vitessce/constants-internal`, `@vitessce/plugins`, `@vitessce/vit-s`) ([#1887](https://github.com/vitessce/vitessce/pull/1887))

- Use PNPM v9.5 and the catalog: feature. (`vitessce`) ([#1907](https://github.com/vitessce/vitessce/pull/1907))

- Updated GH actions to deploy to S3. Updated old S3 urls to use vitessce.io subdomains. (`vitessce`) ([#1910](https://github.com/vitessce/vitessce/pull/1910))


## 3.4.6

### Patch Changes

- Add expand=true URL parameter for docs site. (`docs`) ([#1884](https://github.com/vitessce/vitessce/pull/1884))

- Fix status check for Enter XR button. (`@vitessce/spatial-three`) ([#1876](https://github.com/vitessce/vitessce/pull/1876))


## 3.4.5

### Patch Changes

- Fix css for Enter XR button. (`@vitessce/spatial-three`) ([#1874](https://github.com/vitessce/vitessce/pull/1874))


## 3.4.4

### Patch Changes

- Fix bug in colors. (`@vitessce/statistical-plots`) ([#1872](https://github.com/vitessce/vitessce/pull/1872))


## 3.4.3

### Patch Changes

- Fix bugs with selecting meshes in spatial-three component. (`@vitessce/spatial-three`, `@vitessce/spatial-beta`) ([#1870](https://github.com/vitessce/vitessce/pull/1870))


## 3.4.2

### Patch Changes

- Mark existing obsSets as optional for obs component so users can generate their own observations (`@vitessce/obs-sets-manager`) ([#1868](https://github.com/vitessce/vitessce/pull/1868))


## 3.4.1

### Patch Changes

- Fix bugs in featureBarPlot. Update jain-2024 file URLs. (`@vitessce/statistical-plots`, `@vitessce/spatial-three`) ([#1865](https://github.com/vitessce/vitessce/pull/1865))


## 3.4.0

### Minor Changes

- Adds a ThreeJS-based spatial view for mesh and volumetric rendering. (`@vitessce/statistical-plots`, `@vitessce/spatial-three`, `@vitessce/glb`, `@vitessce/example-configs`) ([#1861](https://github.com/vitessce/vitessce/pull/1861))


## 3.3.12

### Patch Changes

- Added support for providing requestInit options to genomic profiles requests (`@vitessce/genomic-profiles`) ([#1854](https://github.com/vitessce/vitessce/pull/1854))

- Add documentation about spatialdata.zarr file type options. (`docs`) ([#1847](https://github.com/vitessce/vitessce/pull/1847))

- (feat): add support for int64 data types (+ testing for anndata 0.9-10) (`@vitessce/zarr`) ([#1830](https://github.com/vitessce/vitessce/pull/1830))

- Update table path regex for SpatialDataTableSource to support both table/ and tables/. (`@vitessce/zarr`) ([#1850](https://github.com/vitessce/vitessce/pull/1850))


## 3.3.11

### Patch Changes

- Support both hash and query params for MR demos. (`docs`) ([#1841](https://github.com/vitessce/vitessce/pull/1841))


## 3.3.10

### Patch Changes

- Add data-types types, refactor other types, refactor image-utils types. (`@vitessce/image-utils`, `@vitessce/types`) ([#1831](https://github.com/vitessce/vitessce/pull/1831))

- Set up redirects for MR demos for paper (at least until reviews complete). (`docs`) ([#1839](https://github.com/vitessce/vitessce/pull/1839))


## 3.3.9

### Patch Changes

- Update beta URL redirects for 3D paper. (`docs`) ([#1826](https://github.com/vitessce/vitessce/pull/1826))


## 3.3.8

### Patch Changes

- Redirect to beta-xr.vitessce.io (`docs`) ([#1825](https://github.com/vitessce/vitessce/pull/1825))

- Add webpack plugin for docusaurus site to support importing from @zarrita/storage. (`docs`) ([#1819](https://github.com/vitessce/vitessce/pull/1819))


## 3.3.7

### Patch Changes

- Add support for Zarr ZipFileStores for AnnData file types. (`@vitessce/constants-internal`, `@vitessce/zarr-utils`, `@vitessce/zarr`) ([#1810](https://github.com/vitessce/vitessce/pull/1810))

- Add sampleSets and sampleEdges data types, with file types for CSV and AnnData, respectively. (`@vitessce/constants-internal`, `@vitessce/zarr`, `@vitessce/csv`, `@vitessce/schemas`) ([#1791](https://github.com/vitessce/vitessce/pull/1791))

- Support featureLabels data type in spatialBeta legend. Add Maynard 2021 Visium example config. (`@vitessce/spatial-beta`, `@vitessce/constants-internal`, `@vitessce/example-configs`, `@vitessce/legend`, `@vitessce/vit-s`) ([#1815](https://github.com/vitessce/vitessce/pull/1815))


## 3.3.6

### Patch Changes

- Make light theme un-selected color lighter. (`@vitessce/utils`) ([#1814](https://github.com/vitessce/vitessce/pull/1814))

- Export useCoordination from main vitessce package. Implement remountOnUidChange prop. (`@vitessce/all`, `@vitessce/vit-s`) ([#1812](https://github.com/vitessce/vitessce/pull/1812))


## 3.3.5

### Patch Changes

- Update light2 theme styles to use border rather than grid background. (`@vitessce/vit-s`, `docs`) ([#1809](https://github.com/vitessce/vitessce/pull/1809))

- Add 'light2' theme in which views have a white background. (`@vitessce/layer-controller-beta`, `@vitessce/genomic-profiles`, `@vitessce/spatial-utils`, `@vitessce/utils`, `@vitessce/vit-s`, `@vitessce/vega`, `@vitessce/gl`, `demo`) ([#1800](https://github.com/vitessce/vitessce/pull/1800))

- Do not rely on a higlass server to load chromosome sizes. (`@vitessce/genomic-profiles`) ([#1797](https://github.com/vitessce/vitessce/pull/1797))

- Implement violin plot via D3 (rather than Vega-Lite). (`@vitessce/statistical-plots`) ([#1440](https://github.com/vitessce/vitessce/pull/1440))

- Add Salcher et al., Cancer Cell 2022 demo config. (`@vitessce/example-configs`) ([#1807](https://github.com/vitessce/vitessce/pull/1807))

- Add Lake et al. 2023 config. Fix y-axis min for violin plot. (`@vitessce/statistical-plots`, `@vitessce/example-configs`) ([#1790](https://github.com/vitessce/vitessce/pull/1790))

- Support loading AnnData.obs columns as an obsFeatureMatrix data type. (`@vitessce/statistical-plots`, `@vitessce/zarr`, `@vitessce/schemas`) ([#1806](https://github.com/vitessce/vitessce/pull/1806))

- Use built-in Object.fromEntries. (`@vitessce/spatial-utils`, `@vitessce/utils`, `@vitessce/schemas`, `@vitessce/config`, `@vitessce/vit-s`, `@vitessce/gl`) ([#1808](https://github.com/vitessce/vitessce/pull/1808))


## 3.3.4

### Patch Changes

- Fix circular dependencies between @vitessce/utils and @vitessce/sets-utils. (`@vitessce/utils`, `@vitessce/sets-utils`) ([#1787](https://github.com/vitessce/vitessce/pull/1787))


## 3.3.3

### Patch Changes

- Prevent URLs from being included in download dropdown for Zarr file types. (`@vitessce/spatial`, `@vitessce/zarr`, `@vitessce/vit-s`) ([#1759](https://github.com/vitessce/vitessce/pull/1759))

- SpatialData file type. (`@vitessce/schemas`) ([#1728](https://github.com/vitessce/vitessce/pull/1728))

- Support bitmask segmentations with gaps and irregular orderings. Enable usage of JSON-based Zarr stores in demos for tests. (`@vitessce/layer-controller-beta`, `@vitessce/spatial-beta`, `@vitessce/ome-tiff`, `@vitessce/spatial-utils`, `@vitessce/constants-internal`, `@vitessce/image-utils`, `@vitessce/utils`, `@vitessce/json`, `@vitessce/zarr`, `@vitessce/csv`, `@vitessce/all`, `@vitessce/example-configs`, `@vitessce/schemas`, `@vitessce/config`, `@vitessce/vit-s`, `@vitessce/gl`) ([#1758](https://github.com/vitessce/vitessce/pull/1758))

- Fix volume control text sizing bug in layerController. (`@vitessce/layer-controller`) ([#1746](https://github.com/vitessce/vitessce/pull/1746))


## 3.3.2

### Patch Changes

- Add the prop closeButtonVisible to all views, passed down to TitleInfo, to allow hiding the close buttons on each view by setting this prop in the config. (`@vitessce/vit-s`) ([#1740](https://github.com/vitessce/vitessce/pull/1740))

- Memoize button icons in TitleInfo to prevent unnecessary re-renders" (`@vitessce/vit-s`) ([#1736](https://github.com/vitessce/vitessce/pull/1736))

- Added a prop to hide download buttons and dropdowns. (`@vitessce/vit-s`) ([#1743](https://github.com/vitessce/vitessce/pull/1743))


## 3.3.1

### Patch Changes

- Update Deck.gl to 8.8.27 and Luma.gl to 8.5.21 (`@vitessce/layer-controller-beta`, `@vitessce/spatial-beta`, `@vitessce/gl`, `demo`, `docs`, `html`) ([#1724](https://github.com/vitessce/vitessce/pull/1724))


## 3.3.0

### Minor Changes

- Use Zarrita.js rather than ZarrJS to load Zarr data. (This change is needed to support Zarr features that are required for SpatialData but are not available in ZarrJS.) (`@vitessce/spatial-utils`, `@vitessce/zarr-utils`, `@vitessce/json`, `@vitessce/zarr`, `@vitessce/gl`) ([#1693](https://github.com/vitessce/vitessce/pull/1693))

### Patch Changes

- Types-only package. (`@vitessce/types`) ([#1708](https://github.com/vitessce/vitessce/pull/1708))

- TypeScript types for @vitessce/utils sub-package. (`@vitessce/utils`) ([#1706](https://github.com/vitessce/vitessce/pull/1706))

- Upgrade cypress to fix https://github.com/cypress-io/cypress/issues/27804. (`demo`, `html`) ([#1703](https://github.com/vitessce/vitessce/pull/1703))

- Convert @vitessce/constants-internal to TypeScript by changing file extensions. (`@vitessce/constants-internal`) ([#1701](https://github.com/vitessce/vitessce/pull/1701))


## 3.2.2

### Patch Changes

- Implement a workaround to allow for plugin zod schemas to be used. (`@vitessce/schemas`) ([#1696](https://github.com/vitessce/vitessce/pull/1696))

- Upgrade Viv to get snapping scale bar. (`@vitessce/spatial-beta`, `@vitessce/spatial`, `@vitessce/image-utils`, `@vitessce/gl`) ([#1691](https://github.com/vitessce/vitessce/pull/1691))

- Generate alt text based on existing view-types in config, add this to the VitessceGrid. (`@vitessce/vit-s`) ([#1695](https://github.com/vitessce/vitessce/pull/1695))


## 3.2.1

### Patch Changes

- Use react-aria's useId hook to support React v17. (`@vitessce/layer-controller-beta`, `@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/statistical-plots`, `@vitessce/layer-controller`, `@vitessce/feature-list`, `@vitessce/scatterplot`, `@vitessce/heatmap`, `@vitessce/spatial`, `@vitessce/vit-s`) ([#1687](https://github.com/vitessce/vitessce/pull/1687))


## 3.2.0

### Minor Changes

- Added spatialBeta and layerControllerBeta views to support multi-obsType segmentations (`@vitessce/layer-controller-beta`, `@vitessce/spatial-beta`, `@vitessce/vit-s`, `@vitessce/gl`) ([#1581](https://github.com/vitessce/vitessce/pull/1581))


## 3.1.3

### Patch Changes

- Added support for SpatialData image elements by supporting proposed OME-NGFF new coordinateTransformations spec and using the temporary channels_metadata property. (`@vitessce/spatial-utils`, `@vitessce/zarr`) ([#1664](https://github.com/vitessce/vitessce/pull/1664))


## 3.1.2

### Patch Changes

- Use pluralize instead of plur package for pluralization. Wrap in @vitessce/utils. (`@vitessce/utils`) ([#1638](https://github.com/vitessce/vitessce/pull/1638))

- Fix bug causing crash of Vitessce upon gene selection when earlier configs with both raster.json and expression data are used with pseudo-segmentation diamonds in the spatial view. (`@vitessce/spatial`) ([#1669](https://github.com/vitessce/vitessce/pull/1669))

- Display the image channel names in Spatial plot (`@vitessce/spatial`) ([#1647](https://github.com/vitessce/vitessce/pull/1647))

- Implemented expand/collapse button for vitessce.io (`docs`) ([#1651](https://github.com/vitessce/vitessce/pull/1651))

- Improved accessibility of React components (`@vitessce/scatterplot-embedding`, `@vitessce/scatterplot-gating`, `@vitessce/statistical-plots`, `@vitessce/layer-controller`, `@vitessce/feature-list`, `@vitessce/scatterplot`, `@vitessce/heatmap`, `@vitessce/spatial`, `@vitessce/tooltip`, `@vitessce/vit-s`) ([#1612](https://github.com/vitessce/vitessce/pull/1612))

- Fix bug causing crash during image channel name/color mapping for text rendering. (`@vitessce/spatial`) ([#1670](https://github.com/vitessce/vitessce/pull/1670))


## 3.1.1

### Patch Changes

- Updated changeset version script to write the version.json file containing the new package version. (`@vitessce/constants-internal`) ([#1625](https://github.com/vitessce/vitessce/pull/1625))

- Fix formatting of config.uid view-config-json docs. (`docs`) ([#1626](https://github.com/vitessce/vitessce/pull/1626))

- Remove extra version.json update now that it is done via changeset-version script. (`vitessce`) ([#1630](https://github.com/vitessce/vitessce/pull/1630))

- Stringify passed config object to use as key when uid is missing (`@vitessce/vit-s`) ([#1629](https://github.com/vitessce/vitessce/pull/1629))


## 3.1.0

### Minor Changes

- Regenerate View Config store on configKey change (`@vitessce/vit-s`) ([#1617](https://github.com/vitessce/vitessce/pull/1617))

### Patch Changes

- When there is not per-observation centroids, fall back to using the mouse position for tooltips in the spatial view. (`@vitessce/spatial`) ([#1458](https://github.com/vitessce/vitessce/pull/1458))

- Fix duplicate URLs appearing in download dropdown by filtering based on names. (`@vitessce/vit-s`) ([#1458](https://github.com/vitessce/vitessce/pull/1458))

- Added functions to the `VitessceConfig` object-oriented configuration APIs to support multi-level and meta (i.e., complex) coordination. (`@vitessce/config`) ([#1561](https://github.com/vitessce/vitessce/pull/1561))

- Implement hints for zero config mode. (`@vitessce/config`, `docs`) ([#1597](https://github.com/vitessce/vitessce/pull/1597))

  - Added a list of hints that user will select from, when using the zero config mode feature.
  - Modified the user interface, defined in `_ViewConfigEditor.js`:
    - Defined a list of hints, which depend on the types of the files the user pastes URLs for.
    - Removed the `Generate Config` button. Now each hint is a button that generates the view config when pressed.
  - Created a new file `constants.js` in `packages/config` that defines the range of supported hints, along with the name and coordinates of the desired layers.
  - Modified `VitessceAutoConfig.js`:
    - Added a function to return the type of files the user pasted the URLs for. The function is used in `_ViewConfigEditor.js` to determine what set of hints to display.
    - Adapted the existing code to take selected hint into an account, when creating the view config.

- Update styling of UI for auto-config layout hints in App page of docs. (`docs`) ([#1597](https://github.com/vitessce/vitessce/pull/1597))

- Make example packages private to prevent changesets from publishing to NPM (`@vitessce/example-configs`, `@vitessce/example-plugins`) ([#1496](https://github.com/vitessce/vitessce/pull/1496))




## [3.0.1](https://www.npmjs.com/package/vitessce/v/3.0.1) - 2023-06-30

### Added
- Add a URL param option to the demo site to wrap `<Vitessce/>` in `<React.StrictMode/>`
- Added a dropdown in `FeatureList` that allows the user to:
  - select between `alphabetical` and `original` ordering for the feature list.
  - show two columns in the feature list if the feature has a second identifier associated.
- Add initial config logging in `<Vitessce/>` for the pre-upgrade view config.
- Added support for generating view-config for Anndata-Zarr files that don't have .zmetadata file in the folder.
- Turn on unit test coverage in Vitest config.
- Add `useInitialCoordination` hook to get the values of the coordination space from the initial config, which can be used for viewState reset buttons.
- Use `config` object reference as hook dependency when no `config.uid` is present (to support both controlled and un-controlled component cases).
- Initialize Zustand store using closure over `createViewConfigStore` function, rather than via `useEffect`.
- Implement basic solution for multi `ome-zarr` images via `image.raster.json`

### Changed
- Fix Material UI import statement.
- Implemented the functionality required to re-order the feature list, based on the selection from the dropdown:
  - added state variables `featureListSort` and `showFeatureTable`.
  - hooked the state variables to `FeatureListOptions` and to `FeatureList`.
- Fix Heatmap bug causing incorrect positioning of tooltip when using `featureLabels` mapping.
- Modified the `AnndataZarrAutoConfig` class:
  - added a parser function that generates metadata summary without reading `.zmetadata` file.
  - the class calls the parser function if no `.zmetadata` file is present in the given URL.
- Implement custom createGenerateClassName without random numbers involved to ensure deterministic class names.
  - Rename `makeStyles` keys to be more specific to avoid conflicts.
- Only generate ESM builds for `vitessce` and `@vitessce/dev`.
- Use `@tanstack/react-query` for data fetching.
- Fixed a bug in SetManager popover menu, where the text is not visible in vitessce.io in dark mode.

## [3.0.0](https://www.npmjs.com/package/vitessce/v/3.0.0) - 2023-05-24

### Added
- Added a legend for quantitative color scales in the `SpatialSubscriber` and `EmbeddingScatterplotSubscriber` views.
- Support for automatic view config generation for OME-TIFF, Anndata-Zarr and OME-ZARR file formats.
- Added a speaker icon to the documentation nav bar for using the International Phonetic Alphabet (IPA) notation to demonstrate how to pronounce Vitessce.
- Added `image.ome-tiff` and `obsSegmentations.ome-tiff` file types.
- Added `coordinateTransformation` file type options for `image.ome-tiff` and `image.ome-zarr`.
- Modified the styling of the Vega-lite tooltips, so that it matches the scatterplot/spatial/heatmap tooltips.
- Fixed a small bug with the path configuration for the `obsSets` component when using zero config mode.
- Add notes about branch naming conventions and pull request merge process to README
- Added bidirectional interactions for the `CellSetSizesPlot` vega-lite plot to allow the Vitessce view to update and show the selected cluster on bar click.
- Implemented a "select-only" option for the `CellSetSizesPlot` on shift+click. 
- Implemented ability to select a gene by clicking on the heatmap rows for a given gene.
- Added developer troubleshooting instructions to README.
- Add `useFullResolutionImage` to `Spatial` to allow for loading only full resolution image from pyramid.
- Implemented ability to select an area on the Expression Histogram. On select, a new obs set selection is created. The new selection contains the ids of all obs that belong to the selected bars.
- Add integration test for consumer site built with NextJS.
- Implemented ability to show two columns in the feature-list view when each feature has a second identifer associated.
- Add `CITATION.cff`
- Added a button to recenter and rescale data to default for Scatterplot and Spatial views. 
- Removed the Select Rectangle button from Scatterplot and Spatial views.
- Added option to disable tooltips on Heatmap and Scatterplot components. The option is available from the options control dropdown.
- Added an option to skip sorting features alphabetically in feature list.
- Add GitHub Action workflow to report bundle size in PRs.

### Changed
- Fix hot module reloading by refactoring JS files that export React components (the component needs to be the only export for HMR to work). Add react-refresh eslint plugin to check for this moving forward.
- Fixes Go to Definition support in vscode (see https://github.com/microsoft/TypeScript/issues/49003#issuecomment-1164659854).
- Refactor `obsFeatureMatrix` normalization logic out of data loader classes and into custom hooks that can be used in view implementations as-needed.
- Fixed syntax highlighting for code examples and editor in documentation.
- Added a new file `VitessceAutoConfig.js` with methods and classes that can generate view config, given a list of dataset URLs.
- Added a new documentation page: `default-config.md` that describes the auto config generation functionality and how to use it.
- Small changes to the layout of `_ViewConfigEditor.js` to accomodate the new functionality: added a space for pasting links and a "Generate Config" button.
- Update Vitest configuration to only include test files contained within `src` directories.
- Added signals tracking and handling in the vega-lite schema for `CellSetSizesPlot` component.
- Modified the `treeToSetSizesBySetNames` function to return the `setNamePath`, so we can track which hierarchy the cluster represented by the clicked bar belongs to.
- Modified the `CellSetSizesPlotSubscriber` component to reset `cellSetSelection` to equal `setNamePath` when user clicks on a bar in the `CellSetSizesPlot` component.
- Changed `VegaPlot.js` to accept prop called `setName` and overwrite the default tooltip style of vega-tooltip.
- Added a new `styles.js` file that defines the style of the vega-tooltips.
- Changed `CellSetSizesPlot.js` and `CellSetExpressionPlot.js` to pass in `setName` as props when calling `VegaPlot`.
- Added more complex logic in `CellSetSizesPlotSubscriber.js` to determine which bars should be displayed in `CellSetSizesPlot.js`.
- Added a new `set-path-utils` file with the functions containing the more complex logic around choosing which hierarchy to display on the `CellSetSizesPlot`.
- Added one more prop under `data` in `CellSetSizesPlot`, called `isGrayedOut` and made vega-lite to color in gray bars where this property is set to true.
- Added `obsSetExpansion` to coordination scope and started using it in `CellSetSizesPlotSubscriber.js`.
- Added handling for the `onClick` function in the `Heatmap` component. The `Heatmap` component calls the `onHeatmapClick` function, defined in the `HeatmapSubscriber`, every time a user clicks on the heatmap. The `onHeatmapClick` function sets the currently selected gene to be equal to the gene the user clicked at. It also sets the cell color encoding to `geneSelection`.
- Upgrade `Viv` to `0.13.7`
- Fix physical size scaling for non-square 2D pixels.
- Removes logic for `tsconfig.json` from the meta-updater script
- Update issue template.
- Update documentation: fix broken links to source code, move Showcase to its own page from About page, replace Roadmap page with link to GitHub project.
- Updated how TypedArrays are diff-ed in `BitmaskLayer` to reduce memory usage.
- Changed the `ExpressionHistogramSubscriber` component:
  - Added ADDITIONAL_OBS_SETS, OBS_SET_COLOR, OBS_COLOR_ENCODING and OBS_SET_SELECTION coordination types to the Feature Histogram.
  - Added a new function called `onSelect`, passed as props to `ExpressionHistogram`. On selection on `ExpressionHistogram`, the function computes what cell ids belong to that selection. Then calls the pre-existing `setObsSelection` function to create a new cell set with the cell ids.
- Added a signal to `ExpressionHistogram` component, which calls `onSelect`, after 1 minute of debounce.
- Replace Ajv with Zod.
  - Add generic config schema.
  - Add builder function for generating plugin-specific config schema.
  - Reimplement config version upgrades.
- Provide plugins as React props rather than registering them globally on `window`.
- Use hooks in `ObsSetsManagerSubscriber` to improve controlled-component performance.
- Revert change that removed `airbnb` eslint config.
- Only set `additionalObsSets` in coordination space when upgrade was necessary to prevent infinite loop.
- Fix bug causing cell set hierarchy created via `Create hierarchy` button to contain the string `undefined` (e.g., `My hierarchy 1undefined`)
- Fix bug in `CellSetSizesPlotSubscriber` causing page to crash when no `obsSets` view is present (due to expectation of initialized `obsSetSelection` and `obsSetExpansion` coordination values).
- Fix bug causing incorrect gene selection upon heatmap click when `featureLabels` are used (such as in the case of gene aliases used in the HuBMAP data portal view configs).
- Added a new prop to `FeatureListSubscriber` to read in `showTable`, having it false by default.
- Modified the `FeatureList` component to pass in 2 columns and 2 column labels if `showTable` is true, otherwise just 1 column and 1 columnLabel if `showTable` is false.
- Modified the `SelectableTable` component and the table styles to handle showing 2 cells per row.
- Use `es2019` in Vite bundle targets for `packages/main/prod` and `packages/main/dev` to support HuBMAP portal-ui.
- Changes in `ToolMenu`:
  - Added a new button that calls `onRecenterButtonCLick` function on click.
  - Added css for the new button and introduced differentiation between a button and a tool.
- Added a new function `recenter` to `AbstractSpatialOrScatterplot` that gets overriden by descendants.
  - Added an implementation of that function in `Spatial` and `Scatterplot`.
  - The function is passed to `ToolMenu` as prop by `AbstractSpatialOrScatterplot` and called on click.
- Removed the `select rectangle` tool and all references to it.
- Added a state variable called `originalViewState` in `SpatialSubscriber` and `EmbeddingScatterplotSubscriber`.
  - `originalViewState` holds the value of the initial position of the view and is used for recentering.
- Fix bug preventing correct view sizing upon `config` prop change when `<Vitessce/>` used as a controlled component.
- Modified `HeatmapOptions`, `SpatialOptions` and `ScatterplotOptions` components - added a checkbox for making the tooltip not visible.
- Added a `tooltipsVisible` to the coordination scope for `Heatmap`, `Spatial` and `Scatterplot` coordination types. Its default value is true. Modified the components to hide the tooltip if `tooltipVsisible` is false.
- Removed `disableTooltip` from `props`.
- Fix bug that may cause `originalViewState.target` to not be an array as expected.
- Adjust the code in `onHover` in `Heatmap.js` to track cell position also for cells that are on the cell set bar.
- Add function `useGetObsMembership` in `hooks.js` to get the full path of the cell that was clicked.
- Adjusted the `onHeatmapClick` function in `HeatmapSubscriber.js` to distinguish between clicks on the heatmap and clicks on the cell set bar and take according actions.
- Added a prop `sort` in `FeatureListSubscriber`, with default value equal to `alphabetical`.
- Modified component `FeatureList` so that if sort is not equal to `alphabetical`, then sorting of data is skipped and the order of feature listis the same as original.
- Fixed equality check when creating default model matrices for `sizes`
- Split useEffect into useMemo + useEffect in SpatialSubscriber to fix infinite loop for `neumann-2020` demo on the docs site.
- Delay computing the initial view state longer in EmbeddingScatterplotSubscriber to ensure the view width/height is finished animating.
- Made the cursor type to `pointer` when the user is hovering over the heatmap.
- Fixed a bug in `CellSetSizesPlotSubscriber` plot causing rending of empty `CellSetSizesPlot` when there is no `obsSets` view (due to expectation of initialised `cellSetExpanded` coordination value).
- Created `FeatureListOptions` component, which allows the user to change the sorting order of the feature list.

## [2.0.3](https://www.npmjs.com/package/vitessce/v/2.0.3) - 2023-02-01

### Added
- Re-implemented PR 1240 (coordinationScopesBy)
- Added `MuData` file types.
- Added a `uid` prop for `VitS` to fix Jupyter notebook style conflicts caused by multiple `Vitessce` widget instances loaded in the same `JupyterLab` session.
- Added `!important` statements to override Jupyter Notebook (classic) style conflicts.
- Added `vite.config.js` and `pnpm run bundle` for bundling sub-packages as proper ESM.
- Added test for a "consumer" package of the Vitessce sub-packages in `consumer/` directory, with a corresponding cypress test in `sites/html/cypress/e2e/html.spec.cy.js`.

### Changed
- Converted all `rem` units to `px` to fix R/Python widget CSS bugs caused by different root style conflicts.
- Comment out `_DiffViewConfigSchema` in the docs to fix bug.
- Switched to using `react` via esm.sh rather than `es-react` via unpkg for the Cypress tests in `sites/html`.
- Simplify HiGlass dynamic import (possible now since no longer using Webpack) to resolve bug in Vitessce Python.
- Upgrade `Viv` to `0.13.6` to support OME-NGFF `v0.4`
- Use `pnpm pack` in all subpackages so that outdated packages from NPM are not used during the consumer package install test.
- Update GitHub Pages tutorial in docs.

## [2.0.2](https://www.npmjs.com/package/vitessce/v/2.0.2) - 2022-12-09

### Added
- Added ./copy-dev.sh and ./copy-docs.sh instructions.
- Added plugin registration exports to the `main/all` package exports, so that they are included in `vitessce` and `@vitessce/dev` package exports.

### Changed
- Don't `await` AnnData payloads that might be accessed in quickly repeatedly (i.e cache the promise, not the payload).
- Fixed CSS bug in the development demo: changed `overflow: hidden` to `overflow: scroll` on the list of demos.
- Bumped `@vitejs/plugin-react` version from `1.3.2` to `3.0.0-beta.0`
- Update parameters of MUI `createGenerateClassName` so that class names are deterministic
- Fixed broken cell highlight crosshairs upon hover events in scatterplots/spatial/heatmap views by porting SCSS to MUI JSS.
- Upgrade Viv to `0.13` and deck.gl to `8.8`
- Interleaved rgb images obey visibility prop
- Added workaround in `Spatial` view for apparent bug in DeckGL `PolygonLayer` preventing passing polygon vertices via `Uint32Array`.

## [2.0.1](https://www.npmjs.com/package/vitessce/v/2.0.1) - 2022-11-20


### Added
- Added `gating` component that allows users to dynamically generate a scatterplot based on gene expression values.
  - New coordination types of `gatingFeatureSelectionX` and `gatingFeatureSelectionY` for the values selected for the gating plot.
- Added new `arcsinh` option for the coordinaition type `featureValueTransform`
- Added new coordination type `featureValueTransformCoefficient` to apply a coefficent to a feature value transform.
- Added new demos to the documentation to showcase the new obs-by-feature features.
- Added `ViewType` as a main export from `src/index.js` alongside `Component`. Replaced `Component` with `ViewType` in the documentation.

### Changed
- Added new file type and data type constants.
- Implemented "minimal" file types and data types:
  - Added loaders for `obsSets.json` and `obsSets.cell-sets.json`.
  - Added loaders for `obsFeatureMatrix.clusters.json`
  - Added loaders for `obsFeatureMatrix.genes.json`
  - Added loaders for `obsLabels.cells.json`, `obsEmbedding.cells.json`, `obsLocations.cells.json`, `obsSegmentations.cells.json`
  - Added loaders for `image.raster.json`,`obsSegmentations.raster.json`, `image.ome-zarr`
  - Added loaders for `obsLabels.anndata-expression-matrix.zarr`, `featureLabels.anndata-expression-matrix.zarr`, `obsFeatureMatrix.anndata-expression-matrix.zarr`
  - Added loaders for `obsFeatureMatrix.expression-matrix.zarr`
  - Added loaders for `obsLabels.molecules.json` and `obsLocations.molecules.json`
- Added support for `datatype: 'obs'` in `obsSets.schema.json`
- Added the property `coordinationValues` for view config file definitions.
- Added the `useMatchingLoader` hook.
- Added tests for checking that FileType constants have been mapped to corresponding data types and loader classes.
- Implemented support for `obsLabelsType` which supersedes `factors`.
- Implemented obs set membership tooltips.
- Fixed bug in the v1.0.0 to v1.0.1 view config upgrade function caused by modification of a reference to the config object.
- Changed the `VitessceConfig` constructor and `VitessceConfigDataset.addFile` method to use named arguments via JS objects.
- Renamed and moved components
  - `genes/Genes` -> `feature-list/FeatureList`
  - `sets/CellSetsManagerSubscriber` -> `obs-sets/ObsSetsManagerSubscriber`
  - `sets/CellSetExpressionPlot` -> `statistical-plots/CellSetExpressionPlot`
  - `sets/CellSetSizesPlot` -> `statistical-plots/CellSetSizesPlot`
  - `genes/ExpressionHistogram` -> `statistical-plots/ExpressionHistogram`
- **Monorepo**
  - Change `<Vitessce/>` -> `<VitS/>` within @vitessce/vit-s
  - Wrote blog post
  - Updated docs to make them compatible with new build setup
  - Converted SCSS to JSS, for both external and internal stylesheets
  - Converted unit/component testing setup to jest/vitest/react-testing-library
  - Converted demo development server to vite
  - Converted inline worker bundling to `@vitessce/workers` sub-package with rollup + rollup plugin
  - Converted SVG React component imports to `@vitessce/icons` sub-package with vite + svgr
  - Converted glslify #pragma + webpack plugin to glslify CLI in `@vitessce/gl/src/glsl` with string manipulation to prevent need for plugin
- Make sure to exclude the background image when using `transparentColor`
- Fixed bug preventing `onConfigChange` from being called upon view resize events.


## [1.2.2](https://www.npmjs.com/package/vitessce/v/1.2.2) - 2022-09-23



### Added

### Changed

- Speed up heatmap load times (including when cell ordering changes) by implementing a custom indexing scheme on the shaders (see `src/components/heatmap/heatmap-indexing.pdf` for more info)
- Fixed deploy workflow to only attempt `npm publish` if the local version is higher than the latest version currently on NPM (indicating that a release is needed).


## [1.2.1](https://www.npmjs.com/package/vitessce/v/1.2.1) - 2022-08-03

### Added
- Added `gating` component that allows users to dynamically generate a scatterplot based on gene expression values.
  - New coordination types of `gatingFeatureSelectionX` and `gatingFeatureSelectionY` for the values selected for the gating plot.
    - Fixed bug in `GatingSubscriber` which accidentally modified the shared `cells` data object.
- Added new `arcsinh` option for the coordinaition type `featureValueTransform`
- Added new coordination type `featureValueTransformCoefficient` to apply a coefficent to a feature value transform.
- Added support for loading categorical columns stored as zarr groups from `anndata-cell-sets.zarr` file types.
- Pin `zarr.js` to `0.5.1` to fix URL concatentation issue.

### Changed
- Pass `NODE_OPTIONS` to the `npm publish` step of the deploy GitHub Action.


## [1.2.0](https://www.npmjs.com/package/vitessce/v/1.2.0) - 2022-07-22

### Added
- Added the property `coordinationValues` for view config file definitions but is not yet used to do file matching/lookups.
- Added warning log messages when outdated constant values have been accessed (via JS Proxy).
- Added the optional `uid` property for view definitions in the view config.
- Added `enableMultiSelect` prop for `GenesSubscriber`. Current built-in views do not display multiple gene selections but plugin views could use this functionality.
- Added a mapping from file types to data types, making the `datasets[].files[].type` property no longer required.
- Added a registration function for plugin convenience file types.
- Added coordination types for entity types.
  - `obsType`
  - `featureType`
  - `featureValueType`
- Add more usage examples to the `about` documentation page.
- Added `npm run start:nolint` script to disable linting for quickly prototyping code.
- Added the optional `isBounded` property to the `Vitessce` React component that prevents users from dragging or resizing components beyond the original grid boundary.
- Added support for multiple `cellColor` tracks in the Heatmap component.

### Changed
- Fixed buggy view closing behavior by using the view `uid` rather than the index as the component `key`.
- Update code to reflect renaming of the default branch from `master` to `main`.
- Concatenate gene alias with original id for uniqueness in the presence of duplicates like `alias (original)`
- Change spatial layer coordination type names.
  - `spatialRasterLayers` -> `spatialImageLayer`
  - `spatialCellsLayer` -> `spatialSegmentationLayer`
  - `spatialMoleculesLayer` -> `spatialPointLayer`
  - `spatialNeighborhoodsLayer` -> `spatialNeighborhoodLayer`
- Added the required `schemaVersion` parameter in the `VitessceConfig` constructor. (Breaking change for the `VitessceConfig` API.)
- Improved documentation.
  - More consistently using the term "view type" rather than "component".
  - Added a config schema version diff tool to the view config JSON documentation page.
- Changed cell- and gene-related coordination type names.
  - `cellFilter` -> `obsFilter`
  - `cellHighlight` -> `obsHighlight`
  - `cellSelection` -> `obsSelection`
  - `cellSetSelection` -> `obsSetSelection`
  - `cellSetHighlight` -> `obsSetHighlight`
  - `cellSetColor` -> `obsSetColor`
  - `geneFilter` -> `featureFilter`
  - `geneHighlight` -> `featureHighlight`
  - `geneSelection` -> `featureSelection`
  - `geneExpressionColormap` -> `featureValueColormap`
  - `geneExpressionColormapRange` -> `featureValueColormapRange`
  - `cellColorEncoding` -> `obsColorEncoding`
  - `additionalCellSets` -> `additionalObsSets`
  - `embeddingCellSetPolygonsVisible` -> `embeddingObsSetPolygonsVisible`
  - `embeddingCellSetLabelsVisible` -> `embeddingObsSetLabelsVisible`
  - `embeddingCellSetLabelSize` -> `embeddingObsSetLabelSize`
  - `embeddingCellRadius` -> `embeddingObsRadius`
  - `embeddingCellRadiusMode` -> `embeddingObsRadiusMode`
  - `embeddingCellOpacity` -> `embeddingObsOpacity`
  - `embeddingCellOpacityMode` -> `embeddingObsOpacityMode`
- Fixed schema v1.0.12
- Removed the requirement for `cellSets` data in the CellSetsManagerSubscriber component to support the use case where all cell sets are provided via `additionalCellSets` / the coordination space.
- Use Node v16 and NPM v8 for development, testing, and CI. Motivated by [issue](https://github.com/npm/cli/issues/2610) caused by GitHub SSH URLs in NPM v6-formatted package-lock.
  - Fixed package-lock issue

## [1.1.21](https://www.npmjs.com/package/vitessce/v/1.1.21) - 2022-04-27

### Added
- Adds new view config schema version `1.0.8` to support multiple `dataset` coordination scopes and dataset-specific coordination scope mappings for all other coordination types
  ```js
  datasets: [
    { uid: 'my-query', ... },
    { uid: 'some-atlas', ... },
  ],
  coordinationSpace: {
    dataset: {
      REFERENCE: 'some-atlas',
      QUERY: 'my-query',
    },
    embeddingType: {
      common: 'UMAP',
    },
    embeddingZoom: {
      refZoom: 2,
      qryZoom: 4,
    },
    ...,
  },
  layout: [
    {
      component: 'qrComparisonScatterplot',
      coordinationScopes: {
        dataset: ['REFERENCE', 'QUERY'],
        embeddingType: 'common',
        embeddingZoom: { REFERENCE: 'refZoom', QUERY: 'qryZoom' },
      },
      x: 0, y: 0, w: 5, h: 12,
    },
    ...,
  ],
  ...
  ```
- Add support for plugin view types, coordination types, and file types.
- Added more exports in `src/index.js` to better support plugin development.
- Added data troubleshooting documentation page.
- Added more old presentation links to the README.

### Changed
- Merged dependabot PRs.
- Allow `Description` component to render without a dataset.


## [1.1.20](https://www.npmjs.com/package/vitessce/v/1.1.20) - 2022-04-21



### Added
- Add a tutorial that describes how to deploy a Vitessce web app to GitHub pages.
- Support `var` alias for AnnData to display altenrative gene names via new `geneAlias` field.

### Changed
- Use a hash table lookup instead of calling `indexOf` repeatedly for the heatmap component tiling.
- Fix `molecules` layer sizing


## [1.1.19](https://www.npmjs.com/package/vitessce/v/1.1.19) - 2022-03-30

### Added
- Added a roadmap page to the documentation.

### Changed
- Update README: Point users to vitessce.io, use smaller screenshots, drop low-level details.
- Upgrade Viv to 0.12.6 to fix shader compilation issue with interleaved RGB images
- Fixed layer controller raster channel slider bug, related to [MUI slider issue](https://github.com/mui/material-ui/issues/20896).
- Started to update the documentation to use the term "view" rather than "component".


## [1.1.18](https://www.npmjs.com/package/vitessce/v/1.1.18) - 2022-02-14

### Added
- Added the `scoreName` property to the view config schema for the `anndata-cell-sets.zarr` file type.
- Added a new documentation site.
- Added the `./create-release.sh` Bash script to automate some steps of the release process.

### Changed
- Fix selection issue for bitmasks in external applications.
- Update deployment scripts to push the documentation site to `vitessce.io` and the minimal demo to `dev.vitessce.io`.
- Fix bug preventing user-defined colors provided via `cell-sets.json` from being used in the visualization.
- Upgrade `@material-ui/core` dependency from `4.8.3` to `4.12.3` in package-lock.json.
- Fix issues in the `LayerController` related to MUI's change from `ExpansionPanel` to `Accordion`.
- Added support for OME-NGFF v0.3 by upgrading Viv to `0.12.0`
- Bump dependency versions based on `npm audit` and dependabot pull requests.
- Updated Heatmap `layerFilter` function to reflect [changes between deck.gl 8.5 and 8.6 ](https://deck.gl/docs/upgrade-guide#layer-filtering)
- Updated R package URLs (to reflect repo name change from `vitessce-r` to `vitessceR`).
- Bump deck.gl version from `8.6.0` to `8.6.7` and bump viv version from `0.12.0` to `0.12.5` to fix [GLSL errors for 3d on chrome](https://github.com/hubmapconsortium/portal-ui/issues/2419#) issue.


## [1.1.17](https://www.npmjs.com/package/vitessce/v/1.1.17) - 2021-11-04

### Added

### Changed
- Updated the `build-lib:prod` npm script in `package.json` to generate the `esm` build in addition to the `umd` build.
- Fixed bug preventing opening of the popper menu for channel colors in the spatial layer controller component.
- Fixed bug where the border of polygons did not show expression values.  Needed to make sure instanced attributes were used when appropriate.
- Fixed tooltip z-index bug by switching a custom implementation to the MUI `<Popper/>` component.
- Changed `Array(...new Set(x))` to `Array.from(new Set(x))` in `CellSetsZarrLoader.js` to prevent compilation of the former to `Array.apply(void 0, new Set(x))`.
- Updated styles of `<ChannelSelectionDropdown/>` to prevent text cutoff.

## [1.1.16](https://www.npmjs.com/package/vitessce/v/1.1.16) - 2021-10-26

### Added
- Added support for passing an array to `setNames` within `options` objects for the `anndata-cell-sets.zarr` file type, which enables creating cell set hierarchies based on coarse-to-fine columns in `adata.obs`.
- Add esbuild script to generate ES Module library bundle

### Changed
- Fix bitmask picking/highlighting.
- Upgrade `Viv` to 0.11.0
- Fixed radius size of "edit handle" points rendered by the nebula.gl `EditableGeoJsonLayer` within `SelectionLayer`.
- Fixed incorrect cacheing of data sources by URL when URL is undefined (for instance, the `raster.json` data type may use `options` in place of `url`).

## [1.1.15](https://www.npmjs.com/package/vitessce/v/1.1.15) - 2021-09-21

### Added
- PR template including reminder for potential R and python package PR's when version schema changes.

### Changed
- Fix channel settings consistency issue while channels are loading for 3D/large imaging datasets.
- deck.gl should be pinned to minor version
- Upgrade Viv to 0.10.6 and deck.gl to 8.5
- Don't show image layer buttons if there is only one layer.
- Fix spatial options to only show what is necessary and display at all if necessary.
- Fix bug introduced by #1037 that broke channel removal/addition.
- Fix setting default schema values for properties that are not in the current deck.gl view state (for example, the z direction for `target`).
- Moved creation of `useViewConfigStore` and `useAuxiliaryStore` to the `ViewConfigProvider` and `AuxiliaryProvider` contexts (rather than creating global stores).

## [1.1.14](https://www.npmjs.com/package/vitessce/v/1.1.14) - 2021-09-01

### Added
- Add loading callbacks for gene selection.
- Added cell opacity modes
    - Auto mode (default)
    - Manual mode
- Added cell radius modes
    - Auto mode (default)
    - Manual mode
- Added a slider for `geneExpressionColormapRange` to the `ScatterplotOptions` component.
### Changed
- Prevent heatmap re-ordering when gene selection is made.
- Improve handling of large, thin volumes.  Those that cannot be loaded at all should not be shown with volume options.
- Switched to performing quantitative color mapping on the scatterplot shaders to enable fast responses to the heatmap colormap slider interactions.
- Updated scatterplot and heatmap shaders to take the `geneExpressionColormap` coordination value into account.
## [1.1.13](https://www.npmjs.com/package/vitessce/v/1.1.13) - 2021-08-10

### Added
- `disableChannelsIfRgbDetected` prop for turning of channel controllers when rgb is detected.

### Changed
- Introduce two-step data loaders for AnnData "files".
- Update README to have more info on using view configs via url parameters.
- Add a check for schema changes - schemas may not be updated once published, only new ones added.
- Make two-step data loaders universal for all file types.
- Upgrade `higlass-zarr-datafetchers` to 0.2.1 to prevent the latest Zarr.js from making failed HEAD requests.
- Replace "hubmapconsortium/vitessce" with "vitessce/vitessce"
- Fixed performance issue involving selection of many cells by using `Set.has` rather than `Array.includes`.

## [1.1.12](https://www.npmjs.com/package/vitessce/v/1.1.12) - 2021-07-20

### Added
- Attach on load callbacks and loading indicators to layer controller when using (global) selection slider.
- Added a new view config version `1.0.2` with corresponding upgrade function to fix backwards compatibility of the layer controller. The upgrade function sets the prop `globalDisable3d` for any layer controller components to keep the previous 2D-only functionality that older view configs would expect.

### Changed
- Change bitmask rendering to only display a unique pixel value instead of blending.
- Use component height for determining 3D sizing.
  - Use state rather than computing every render.
- Fix cell highlight bug with bitmask where tooltip information remains on screen after no longer highlighting.
- No selection of cells in bitmask now results in default "grey" color instead of the last selected cell set.
- Cache computation of internal data structures on `AnnData` zarr loaders.
- Upgrade zarr.js to 0.4.0
- Make getting node size efficient by using `reduce` instead of `length`.
- Fixed backwards-compatibility `spatialRasterLayers` bugs:
    - The layer `type` should not be used, since it is currently expected to be either `"raster"` or `"bitmask"`, but previously was allowed to be any string including `"t"`. Instead, need to detect whether the layer is a bitmask layer using `layerMeta.metadata.isBitmask` defined in the `raster.json` file definition.
    - The `visible` property was previously only available for channels. Now, there is a per-layer `visible` property, but old view configs may not contain this. Therefore, we need to explicitly check that the value is a boolean rather than simply falsy `undefined` or `null`.
    - Enforce `type` of `spatialRasterLayers` layer as `bitmask` or `raster`.

## [1.1.11](https://www.npmjs.com/package/vitessce/v/1.1.11) - 2021-06-25

### Added
- Global visibility button next to name in layer controller.
- Volumetric ray casting from `Viv`
    - Upgrade `Viv` to 0.10.4
    - Add new coordination types `spatialRotationX` `spatialRotationY` `spatialRotationZ` `spatialRotationOrbit` `spatialOrbitAxis` and update `spatialRasterLayers` with new parts
    - Add spatial view state coordination types to `LayerController`
    - Update UI for `LayerController`
- Global visbiility prop per layer in `spatialRasterLayers`.
- Add indication to Y axis title of cell set expression violin plot when log-transformation is active.

### Changed
- Cache cell set polygon outputs and do not calculate them unless requested.
  - Modify the cache to use an array of tuples, since using an array as an object key results in conversion to string.
- Clean up `getFlatArrDecompressed` fetching.
- Fix bitmask remove button style.
- Offsets error message gives the URL that failed, and the HTTP status.
- Don't show 3D dropdown if only 2D is available.
- Don't show Volume tab (or any tabs) when 3D is not available.

## [1.1.10](https://www.npmjs.com/package/vitessce/v/1.1.10) - 2021-05-19

### Added
- Add support for bitmasks to `Spatial` component and raster schema.
- Worker pool for processing heatmap tiles.

### Changed
- Use GH Action for Cypress specifically due to random failures on OME-TIFF example.
- Use raster loader for initial view state when present instead of cells.
- Fix `VlenUtf8` parsing for zarr.
- Fix bug where adding/removing layers only adds a `bitmask` controller.
- Fix condition for showing lasso with bitmask and/or centroids.
- Fix 0's displaying when selection is not enabled for `Spatial`.
- Fix bug where polygons or centroids would show under the `bitmask`.
- `bitmask` color texture creation assumed that `cellColors` prop was only rgb, but it can be rgba.
- Fix bug where quadtree wouldn't work with only scatterplot.
- Fix controller padding bug.
- Ensure `VlenUtf8` filter is only used/checked when necessary.

## [1.1.9](https://www.npmjs.com/package/vitessce/v/1.1.9) - 2021-05-07

### Added
- Add opacity slider when `layerController` is closed, with label.

### Changed
- Fix `cellSetColor` null bug.
- Improve violin plot performance by making `useExpressionByCellSet` faster.
- Allow for autosizing `CellSetExpressionPlot` bottom margin depending on axis labels.
- Make margin bottom of `CellSetExpressionPlot` proportional to the square root of the number of characters because the `labelAngle` is 45.

## [1.1.8](https://www.npmjs.com/package/vitessce/v/1.1.8) - 2021-03-31

### Added

### Changed
- Don't request `zattrs` every time when running `loadGeneSelection` on the AnnData loader.
- Fixed scale bar not displaying from `Viv` `0.9.3` issue.
- Fixed interleaved image not dispalying bug.
- Fix `raster` schema bug.
- Cache initial load of image settings.

## [1.1.7](https://www.npmjs.com/package/vitessce/v/1.1.7) - 2021-03-24

### Added
- Added logo to README.
- Log2 (plus 1) scaling for Violin Plot
- Add gene name to expression violin plot.
- Added a new view config schema version `1.0.1` which splits `spatialLayers` into `spatialRasterLayers`, `spatialCellsLayer`, `spatialMoleculesLayer`, and `spatialNeighborhoodsLayer`.
    - Added an auto-upgrade function to upgrade from v1.0.0 to v1.0.1.
    - Spatial layer definition objects in v1.0.1 do not have a `type` property.
- Added support for OME-Zarr raster files with the `OmeZarrLoader` class.
- Added a `title` prop for all subscriber components, to allow users to override component titles through the view config.
- `fetchOptions` for zarr loader via `requestInit` in config.

### Changed
- Fix bug from #867 where the view config is temporarily invalid due to null values.
- Separate out hooks to allow for arbitrary gene slicing.
- Update AnnData loader to handle artbitrary gene slicing.
- Updated the data hook functions to handle coordination value initialization, rather than doing initialization at the subscriber component level.
- `useDevicePixels` for large datasets in `AbstractSpatialOrScatterplot`.
- Use `Array.from` instead of `new Array` for `BaseAnnDataLoader`
- Use `concaveman` instead of `@turf/concave`.
- Fix `categories` parsing for AnnData with `dtype=|O`.
- Do not do call `makeDefaultGetCellIsSelected` if not necessary.
- Upgrade `Viv` to 0.9.3.
- Fix bug where formatting was required for image loader `metadata`.

## [1.1.6](https://www.npmjs.com/package/vitessce/v/1.1.6) - 2021-03-05

### Added
- Added a banner to the current minimal demo site, pointing to the beta version of the documentation and next iteration of the demo site.

### Changed
- Used `DataFilterExtension` from `deck.gl` to speed up filtering selections.

## [1.1.5](https://www.npmjs.com/package/vitessce/v/1.1.5) - 2021-02-25

### Added
- View state will automatically be set if it is not found for `Scatterplot` and `Spatial` components.

### Changed
- Added a check for undefined in the `nodeToSet` function in `cell-set-utils.js`.
- Fix bug which previously caused `anndata-cells.zarr` file types to fail to load when lacking a `"factors"` option.
- `targetX` and `targetY` coordination values are `null` by default.

## [1.1.4](https://www.npmjs.com/package/vitessce/v/1.1.4) - 2021-02-11

### Added
- Added an optional `description` field to the dataset definition config object. Updated the `<Description/>` component to prefer this value over the top-level description value, if available.
- Add `transparentColor` to `LayerController` for multi-modal imaging.

### Changed
- Fix AnnData text decoding.
- Refactor AnnData flat array decoding and resolve bug.
- Upgrade viv to 0.8.3
- Fix non-string cell id parsing in AnnData.
- Add automatic physical size scaling for multi-modal imaging if sizes are found.

## [1.1.3](https://www.npmjs.com/package/vitessce/v/1.1.3) - 2021-01-07

### Added
- Added a windows OS build to the Github Actions test matrix.

### Changed
- Upgrade Viv to 0.8.2 and deck.gl to 8.4.0-alpha.4

## [1.1.2](https://www.npmjs.com/package/vitessce/v/1.1.2) - 2020-12-31

### Added
- Allow for non-remote raster schemas.

### Changed
- Upgrade Viv to 0.8.0 and deck.gl to 8.4.0-alpha.2
- Added GitHub Actions workflow to replace the Travis CI workflow.
- Fix `test.sh` branch variable again.
- Fix deploy step again.
- Changed to using camelCase in the cell-sets-tabular schema.
- Fixed CSV and JSON file import / export bugs in the cell set manager component.

## [1.1.1](https://www.npmjs.com/package/vitessce/v/1.1.1) - 2020-12-27

### Added
- Implemented the view config API in JavaScript in a class called `VitessceConfig`.
- Add searchable genes list.
- Support loading AnnData from zarr.
- Added scatterplot component options pane.
- Added a `TextLayer` to render cell set names over the corresponding cell set centroid in the scatterplot.
- Added a gene expression histogram Vega-Lite component and a cell set by gene expression violin plot Vega component.

### Changed
- Genes list is now a virtual scroll to allow for more performant rendering.
- Fix molecules highlight reversion - hovered molecules now appear in the status component.
- Remove "Add Channel" button for RGB images.
- Lazy load HiGlass (and PIXI.js) from absolute URLs (unpkg) to avoid dynamic script import issues with relative paths after bundling.
    - When loading JS resources for HiGlass and PIXI.js, use the current environment (dev/prod) to determine `min.js` vs `js` extensions, and use `package.json` to determine package versions.
- Make ability to do cell set operations (union, intersection, complement) less restrictive
- Implemented the `genomicZoomX`, `genomicZoomY`, `genomicTargetX`, and `genomicTargetY` coordination types for coordinating the zoom and pan interactions of multiple HiGlass views.
    - Simplified the `hgViewConfig` prop so that it supports only a single HiGlass view, and then allows Vitessce to handle the HiGlass view's `initialXDomain` and `initialYDomain` properties (through the coordination space), as well as the rest of the view config.
    - Added the `genomicProfiles` component which abstracts away the HiGlass view config.

## [1.1.0](https://www.npmjs.com/package/vitessce/v/1.1.0) - 2020-11-17

### Added
- Built-in support for encoding and decoding compressed conf as url param.
- Add heatmap controls state to saved view config.
- Add `spatialLayers` validation to config schema.
- Add heatmap support to schema.
- `domainType` is now part of the raster spatial layers.
- `domain` is now removed from raster spatial layer channel definition schema, since channel-level domain settings could conflict with layer-level domain _type_ settings.

### Changed
- Fixed schema validity as state updates.
    - Expanded schema to allow null values which denote that these values can be auto-initialized.
        - Note that we do not want the empty array to denote anything special.
- For demos, added a `&debug=true` GET parameter option, to enable logging and validating the published view config on every change.
- Updated cell set functionality to support exporting state via view config:
    - Added the `additionalCellSets` coordination type to store user-defined cell sets
    - Added the `cellSetColor` coordination type to store mappings from cell set paths to cell set colors (for both user-defined and dataset-defined cell sets).
    - Updated the code to avoid reliance on uuid "key" variables. Instead, we want to always use the "name path": the array of strings representing the path down the hierarchy to the node.
    - Removed the distinction between "visible" sets and "selected" (i.e. checked) sets.
- Upgrade deck.gl to 8.3 and viv to 0.5
- Fix build issues with nebula.
- Use URL fragment instead of query param for `export-utils`.
- Store updates to the grid layout (removing / moving / resizing) in the view config zustand store.
- Clear the cell set selection when selecting a gene in `GenesSubsrciber`. Clear the gene selection when selecting cell set(s) in `CellSetsManagerSubscriber`.
- Don't require raster imagery for `layerController`.
- Fix bug from removing `domain` from the config schema that prevented updates when loader selection changes.
- Fix `additionalCellSets` having a tree without a version number.
- Update Viv reference

## [1.0.0](https://www.npmjs.com/package/vitessce/v/1.0.0) - 2020-09-2

### Added
- Introduced a [zustand](https://github.com/react-spring/zustand) store for managing the view config:
    - coordination space
    - layout
        - component-level coordination scopes
- Introduced a provider component: `DatasetLoaderProvider`.
    - `DatasetLoaderProvider` sets up Loader objects for each file of each dataset in the view config.
    - `VitessceGrid` is a consumer of `DatasetLoaderProvider` and injects the mapping from datasets-to-loaders into the child `___Subscriber` components. This functionality replaces the `SourcePublisher` component.
        - The loading spinner was moved into a new `LoadingIndicator` component.
        - Added a new prop `isReady` for the `TitleInfo` component (parent of the `LoadingIndicator` component), so that each `___Subscriber` component can handle its own loading spinner.
- Added a required `version` property to the view config schema.
- Added the `initStrategy` property to the `v1.0.0` view config schema, where the value can be one of `"auto"` or `"none"` (and potentially other things in the future).
    - This will determine how the coordination space is initialized.
    - `"auto"` results in certain coordination types having "global" coordination (all components map to same scope) while the remaining coordination types have "independent" coordination (all components map to different scopes).
        - The `"auto"` strategy also respects any initial coordination setup, and only fills in missing values.
- Added support for both `v0.1.0` ("legacy") and `v1.0.0` (coordination model) view configs via an `upgrade()` function.
    - `v0.1.0` view configs will be validated against the `v0.1.0` schema, then upgraded, and then validated again against the `v1.0.0` schema.
- Added a unique name constraint for cell set names.
    - Because `cellSetSelection` is now a coordination type, the value must be stored in the view config. Previously, multiple cell sets were allowed to exist with the same name because cell sets were identified with a random uuid key internally. We would not want a random uuid key to "leak" into the global state or view config, and instead want to use an externally-meaningful name when identifying cell sets in the view config.
    - Due to this constraint, the automatic naming for cell selections as `"Current selection"` (or `"Current union"`, `"Current intersection"`, `"Current complement"`) have been changed to `"Selection {i}"` (or `"Union {i}"`, `"Intersection {i}"`, `"Complement {i}"`) where `{i}` is the next integer that does not cause a conflict.
- Added the optional `onConfigChange` and `onLoaderChange` callback props to the `Vitessce` component.
    - These allow a consumer app to be notified of all view config (and by extension coordination object) updates.

### Changed
- Update README screenshots.
- Fixed bug in `Status` component in which `cellHighlight` and `geneHighlight` were incorrectly expected to be objects.
- Moved the `Vitessce` component out of `src/app/app.js` into `src/app/Vitessce.js`.
- Moved the `Warning` component out of `src/app/app.js` into `src/app/Warning.js`.
- Renamed `VitessceGrid` to `VitessceGridLayout`.
- Renamed `PubSubVitessceGrid` to `VitessceGrid`.
- Moved utility functions that are common to both `src/components/` and `src/app/` to a new `src/utils.js` file.
- Updated the view config schema to include a coordination space, which supports coordinated multiple view functionality. The coordination space holds coordination objects, each of which has a type, a set of scopes, and a value assigned to each scope.
- Updated the view config schema to handle multiple datasets, and added a `dataset` configuration object type for coordinated multi-dataset view configs.
- Added a mapping from component type to coordination object types, streamlining the process of consuming and updating coordination object state in the `___Subscriber` components.
- Removed the unnecessary `name` field from dataset file definitions (previously a property of the `layers` objects) in the view config.
- Changed view config `layers[].type` (now `datasets[].files[].type`) values to lowercase.
- Renamed `staticLayout` to `layout` in the view config.
- Changed the title text of `LayerController` from "Layer Controller" to "Spatial Layers".
- Moved the Spatial layer initialization from `LayerControllerSubscriber` to `SpatialSubscriber`.
    - Changed the `LayerControllerSubscriber` to a "controlled" component which obtains layer state information from the `spatialLayers` coordination object.
    - Eliminated usage of randomly-generated uuids for layer and channel states.
- Changed the `Spatial` component implementation (back) to a React class component, after experiencing difficult-to-debug performance issues with the function component implementation.
- Simplified the `GenesSubscriber` implementation such that it no longer handles converting gene expression data to colors. Instead, the plot components (spatial, scatterplot, and heatmap) must look up the gene expression data and handle color conversion themselves, de-coupling them from `GenesSubscriber`.
- Added a file `src/components/data-hooks.js` containing React hook functions for initial data load (and data update subscriptions) for each data type.
    - Added error handling for data loading errors within the hook functions, which emit the `STATUS_WARN` event and subsequently call the `Vitessce` component's `onWarn` prop.
- Added a file `src/components/hooks.js` containing custom React hook functions which are un-related to dataset management (see above bullet).
    - Moved existing hook functions out of `src/components/utils.js` and into this `src/components/hooks.js` file.
- Removed the global app-level "please wait" spinner, and replaced with component-level spinners, to account for the multi-dataset support (for example if the dataset coordination object for a component changes then the component will need to obtain a different dataset, and this may occur at any time).
- Moved auto image layer initialization out of `LayerControllerSubscriber` and into `SpatialSubscriber` to allow initialization even when no `layerController` component exists.
- Removed usage of random uuid values from image layer identifiers, and instead replace with the `index` property, which refers to the index of the layer within the `raster.json` layer array.
- Switched from a local layer controller state management approach (via local reducer functions) to a global coordination object layer state management approach.
- Switched from using the property `visibility` to `visible` in image channel state to be more consistent with DeckGL layer `visible` convention.
- Moved a `range()` function call out of a "hot" loop in `src/components/heatmap/utils.js` to cache the value and prevent calling every iteration (every row and column during heatmap tile creation).
- Updated `___TooltipSubscriber` components and the `Status` component to use the `cellHighlight` and `geneHighlight` coordination object values. This allows highlight functionality to be local to a particular coordination scope (rather than global to the whole app).
- Updated the `DescriptionSubscriber` to use the image layer definitions in the `spatialLayers` coordination object.
- Refactored the `Status` and `StatusSubscriber` components to move the `TitleInfo` child component out of `Status` and into `StatusSubscriber` to be consistent with the other subscriber components.
- Separate out development from production builds.
- Only test/publish on production builds.
- Don't include dependencies in production ES build.
- Added terms and diagrams related to the coordination model to the `GLOSSARY.md` document.
- Update README screenshots.
- Use a random `uuid` when upgrading `v0.1.0` view configs to `v1.0.0` to enable the data hook `dataset` dependency to detect dataset updates resulting from passing new view configs.
- Fixed bug in `Status` component in which `cellHighlight` and `geneHighlight` were incorrectly expected to be objects.
- Fix `Spatial` initialization bug.
- Remove dead code from Rollup config in `packages/workers`.
- Remove Showcase section from `About` page now that we have a standalone Showcase documentation page.

## [0.2.5](https://www.npmjs.com/package/vitessce/v/0.2.5) - 2020-08-31

### Added
- Add contributor information to homepage.

### Changed
- Updated styling and text of homepage.

## [0.2.4](https://www.npmjs.com/package/vitessce/v/0.2.4) - 2020-08-24

### Added
- Added the `higlass-zarr-datafetchers` dependency.
- Added a demo containing a HiGlass component with a `horizontal-multivec` track using a `zarr-multivec` plugin data fetcher.
- Add auto-sliders to layer controller.

### Changed
- In the SpatialSubscriber component, no longer display counts for cells, molecules, or locations if the count value is zero.
- Upgrade Viv to 0.4.2.
- Fix channel names bug (#721) where they do not show if they are not the first dimension.
- Make sliders nicer for 32 bit data.

## [0.2.3](https://www.npmjs.com/package/vitessce/v/0.2.3) - 2020-08-04

### Changed
- Upgrade Viv to 0.3.3 to fix a tiff parsing issue.
- Removed the lines between the radio buttons in the cell set manager to make a more compact interface.


## [0.2.2](https://www.npmjs.com/package/vitessce/v/0.2.2) - 2020-08-03

### Changed
- Upgrade `vitessce-grid` to 0.0.10 to fix problem switching view configurations.
- Copied the `vitessce-grid` source files into the `vitessce` repository to reduce friction when updating the `vitessce-grid` code (avoids an extra NPM publish / pull-down).
- Fixed tests in `VitessceGrid.test.js`.


## [0.2.1](https://www.npmjs.com/package/vitessce/v/0.2.1) - 2020-07-30

### Changed
- Fixed a bug (typo in prop name) in which the heatmap axis title overrides were not passed correctly from HeatmapSubscriber to Heatmap.


## [0.2.0](https://www.npmjs.com/package/vitessce/v/0.2.0) - 2020-07-30

### Added
- Added the `fileType` property to the view config `layers` objects, which is used to choose a data loader class.

### Changed
- Improved the heatmap by re-implementing using DeckGL layers.
- Update Download button style/action in `TitleInfo` as per #681.
- Bump Viv to 0.3.2.
- Prevent CellSetManager leaf node "switcher icons" from calling the TreeNode component's `onNodeExpand` function.


## [0.1.10](https://www.npmjs.com/package/vitessce/v/0.1.10) - 2020-07-24

### Added

### Changed
- Fix #674 bug around flipped scatterplots.
- Fix #645 bug around clearing genes and heatmap.
- Add heatmap label override.
- Fix #682 `TitleInfo` spacing bug.
- Remove Global dimensions when there is only one value (for OME-TIFF, mostly).


## [0.1.9](https://www.npmjs.com/package/vitessce/v/0.1.9) - 2020-07-23

### Added
- Add `labelOverride` prop for genes component.
- Cell boundaries are visible when opacity drops below a cutoff.
- Add download lists for files to components that display data.
- Added `onWarn` callback to the `<Vitessce/>` component to allow a consumer app to manage display of warning messages.
- Set RGB defaults for Viv.

### Changed
- Remove layers menu and add functionality to layer controller + opacity control.
- Update genes schema to take non-integer values.
- Changed the `SelectionLayer` picking approach to use a quadtree rather than the built-in deck.gl pixel-based method.
- Flip y-axis for our graphics use-case.
- Clean up pubsub events in layer controller.
- Slider range remains as unchanged as possible under domain changes.
- Take away some spacing from `LayerController`.
- Make `LayerControllerSubscriber` names booleans-questions.
- Fix reisizing bug.
- Bump `vitessce-data` to 0.0.30.
- Changed the "Please wait" modal to a spinner.
- Bump `viv` to 0.3.1.
- Fix Heatmap regression/bug.
- Fix Cypress tests.
- Make cell boundaries depend on a pixel size setting.
- Fix small slider bug so the range stays the same.
- Filter our zarr from file list.

## [0.1.8](https://www.npmjs.com/package/vitessce/v/0.1.8) - 2020-07-02

### Added
- Trevor's slides from NLM conference to README.md.
- Added a `cell-sets.json` schema version `0.1.3` to support probabilistic cell set assignments, with backwards compatibility with schema version `0.1.2`.
- Added a `RESET` event so that the `SourcePublisher` can notify other components that a new viewconfig and dataset has been loaded.
- Added a callback for the `RESET` event in the `SpatialSubscriber` component to clear previous cells, molecules, neighborhoods, and imaging data.
- Added a callback for the `RESET` event in the `DescriptionSubscriber` component to clear previous imaging metadata tables.
- Added a callback for the `RESET` event in the `CellSetsManagerSubscriber` component to clear previous cell sets.
- Added a publisher for `GRID_RESIZE` when `rowHeight` changes in `PubSubVitessceGrid` to allow the `useGridItemSize` hook to update in this additional case. 

### Changed
- Updated the `cell-sets.json` schemas to allow both leaf nodes and non-leaf nodes in the same tree level.
- Updated the `cell-sets.json` schemas to allow both leaf nodes and non-leaf nodes in the same tree level.
- Update layer controller overflow.
- Updated the `Spatial` component data processing of `cells`, `molecules`, and `neighborhoods` with `useMemo` (rather than `useRef` + `useEffect`).
- Temporarily removed the `React.lazy` wrapper for the `Vega` component from `react-vega`, as a workaround for https://github.com/hubmapconsortium/portal-ui/issues/571 (using Vitessce viewconfigs with React.lazy components is causing the HuBMAP portal interface to crash).
- Increased the `isNarrow` threshold from `300` to `500` for the `CellTooltip` component, to use a smaller font size at a wider plot width.


## [0.1.7](https://www.npmjs.com/package/vitessce/v/0.1.7) - 2020-06-25

## Added
- Testing protocol calls for all three browsers now.

### Changed
- Fix Safari channel controller bug.
- Fix Safari heatmap display bug.
- Heatmap color canvas has precedence over selection canvas when resizing.

## [0.1.6](https://www.npmjs.com/package/vitessce/v/0.1.6) - 2020-06-23

### Added
- Added the `cellOpacity` prop for the `Scatterplot` and `Spatial` components, to pass a value to the `opacity` deck.gl `ScatterplotLayer` and `PolygonLayer` prop.
- Imaging support for Safari via a new Viv version.

### Changed
- Change one of the initial colors from red to magenta.
- Use kebab-case for cell sets files (`cell_sets` becomes `cell-sets`).
- Upgraded HiGlass to v1.9.5 and scoped the HiGlass external CSS under the `vitessce-container` class using SCSS nesting.
- Remove height css from color palette.

## [0.1.5](https://www.npmjs.com/package/vitessce/v/0.1.5) - 2020-06-15

### Added
- Initial slider/selection values and light theme for channel controller.
- Added a `VegaPlot` component, a Vega-Lite implementation of a cell set size bar plot, and a `useGridItemSize` hook to enable responsive charts.
- Compute the `cellRadiusScale` prop of `Scatterplot` relative to the extent of the `cells` mapping coordinates.

### Changed
- Updated the selection coloring for the `Scatterplot` and `Spatial` layers to take the theme background color into account.
- Switched to a black background color for `Spatial` regardless of theme.
- Pass the `height` prop to `VitessceGrid` so that the `WidthProvider` component can detect `height` changes.
- Updated slider color for white slider with white theme.

## [0.1.4](https://www.npmjs.com/package/vitessce/v/0.1.4) - 2020-06-01

### Added
- Added `METADATA_REMOVE` event to facilitate removal of image layer metadata from the `DescriptionSubscriber` upon layer removal.
- Added support for providing cell sets files in view configs.
- Added support for responsive height in the `Welcome` and `PubSubVitessceGrid` components.

### Changed
- Refactored the Scatterplot and Spatial components. Removed the AbstractSelectableComponent class. Moved getter functions to props.
- Added `src/` to the list of directories to publish to NPM, and renamed build directories (`build-lib/` to `dist/` and `build-demo/` to `dist-demo/`).
- Abstracted the CellTooltip components to allow any child element to be passed as the tooltip content.
- Updated the cell set hierarchy schema.
- Updated the cell set manager, to try to improve usability.
- Updated the default color palette to improve visibility when using the light theme.
- Increased the minimum & maximum scatterplot radius and added the `cellRadiusScale` prop.

## [0.1.3](https://www.npmjs.com/package/vitessce/v/0.1.3) - 2020-05-15

### Added
- Trevor's lab presentation on multimodal imaging (2020-05-14).
- Added support for displaying tables of metadata in the `Description` component by wrapping in a `DescriptionSubscriber` component.

### Changed
- Updated README to note a change to the development process: back to merging feature branches into `master` (rather than a `dev` branch).
- Reduced global style creep by adding a `StylesProvider` with custom `generateClassName` function from [mui](https://material-ui.com/styles/api/#creategenerateclassname-options-class-name-generator). Temporarily commented out HiGlass styles.
- Scrollable image layer popout.
- Upgrade `viv` to 0.2.5.
- Theme for image layer button.

## [0.1.2](https://www.npmjs.com/package/vitessce/v/0.1.2) - 2020-05-12

### Added
- Added a Travis CI `deploy` step for publishing to NPM when on the master branch.
- OMETIFF loading for raster imagery.

### Changed
- Moved `demos.md` to `DEMOS.md`.
- Fixed the example JSON URL config in `TESTING.md`.
- Fixed a horizontal scroll bug caused by overflow of the `{num} genes` subtitle in the Linnarsson demo.
- Fixed a regression caused by the updated bundling scripts minifying HTML assets and removing intentional spaces.
- Upgrade LayerController to be more general.
- In `src/app/app.js` and `src/demo/index.js`, separated rendering from validation.
- Changed export method for components.
- Fixed backwards webpack `externals` object (`react` and `react-dom` were not properly externalized previously).
- Upgrade `viv` and `vitessce-grid` to 0.2.4 and 0.0.7, respectively.

## [0.1.1](https://www.npmjs.com/package/vitessce/v/0.1.1) - 2020-05-05

### Added
- HiGlass integration
- Added multi-modal Spraggins example.
- Added a new event type `METADATA_ADD` for publishing layer metadata (image layer details, heatmap layer details, etc).

### Changed
- Changed rectangle tool interaction to dragging (rather than clicking twice).
- Clicking while using the rectangle or lasso tool now clears the current selection by emitting a new empty selection.
- Upgrade vitessce-image-viewer to `0.2.2`
- Changed `raster.json` schema.
- Changed `Channels` component to more general `LayerController` component which publishes `LAYER_ADD`, `LAYER_REMOVE`, and `LAYER_CHANGE` events.

## [0.1.0](https://www.npmjs.com/package/vitessce/v/0.1.0) - 2020-04-28

### Added
- Added a selectable table component with radio- and checkbox-like functionality.

### Changed
- Changed the bundling process so that subsets of components are bundled into separate JS files by targeting the `src/components/{name}/index.js` files.

## [0.0.25](https://www.npmjs.com/package/vitessce/v/0.0.25) - 2020-03-26
### Added
- Removed nwb, added custom webpack configuration.
- Added glossary.
- Added theme props, with support for "light" and "dark". Added a URL theme parameter for the demo.

### Changed
- Upgrade vitessce-image-viewer to 0.1.3 & use data loaders.
- Rename "LayerPublisher" to "SourcePublisher".
- Converted the polygon tool to a lasso tool.
- Loosened assumptions about cell info object properties when rendering cell hover messages to fix a `TypeError` bug.

## [0.0.24](https://www.npmjs.com/package/vitessce/v/0.0.24) - 2020-03-02
### Added
- Check that HTTP status is good before trying to parse response.
- Please-wait only applies to component.
- Make scatterplot dot size a constant 1px, and molecules 3px.
- Friendlier error if mapping in config doesn't match data.
- Test error handling in Cypress.
- Log a data-URI for the viewconf on load.
- Restore dark background to homepage.

### Changed
- No more missing spaces when we spell out the acronym.

### Removed
- Remove vestigial gh-pages.

## [0.0.23](https://www.npmjs.com/package/vitessce/v/0.0.23) - 2020-02-06
### Added
- HTTP headers to pass can be specified in the layers of the viewconf.
### Changed
- Fix merge-to-master builds on Travis.
- Upgrade vitessce-grid to v0.0.6 to support pane closing.
- Removed bootstrap and moved the small set of bootstrap styles being used into an SCSS mixin.
- Fixed broken rectangular selection tool (broke due to a `nebula.gl` upgrade from v0.12.0 to v0.17.1), but switched the interaction from dragging to clicking.

## [0.0.22](https://www.npmjs.com/package/vitessce/v/0.0.22) - 2019-01-22
### Added
- Now, a plain scatterplot will also clear the please-wait.

## [0.0.21](https://www.npmjs.com/package/vitessce/v/0.0.21) - 2019-01-21
### Added
- Until UI is available, dump viewconf to console.
- Added styles to prevent unintentional text selection during grid item resize in Safari.
### Changed
- Loosen the cells schema to accommodate data from HuBMAP.

## [0.0.20](https://www.npmjs.com/package/vitessce/v/0.0.20) - 2019-01-06
### changed
- Removed OpenSeadragon in favor of deckgl

## [0.0.19](https://www.npmjs.com/package/vitessce/v/0.0.19) - 2019-12-10
### Removed
- Removed Docz and .mdx files and update package.json.
### Added
- Travis checks that changelog was updated.
- Links to component demos.
- Top-level CSS rule to keep component styles from leaking out.
### Changed
- CSS filename in UMD no longer contains hash.
- Update to NodeJS 10 on Travis.

## [0.0.18](https://www.npmjs.com/package/vitessce/v/0.0.18) - 2019-11-18
### Added
- Initial zoom can be specified for scatterplots.
- Allow background imagery to be translated horizontally and vertically.
- Close cell set tabs.
- Color cell sets.
- Split long menu of cell operations into smaller menus from icons.
- Cell sets can be exported and imported as JSON.
- Union, intersection, and complement of cell sets.
- View all set descendants at a particular level.
- More public demos.
- Export `validateAndRender` for use as component.
### Changed
- Gave up on CSS modules. We'll still split out CSS into separate files, but the extra name-munging was just confusing.
- Crosshairs are now full height and width.
- S3 data is now organized by dataset.

## [0.0.17](https://www.npmjs.com/package/vitessce/v/0.0.17) - 2019-07-19
### Added
- Polygon selection tool leveraging the Nebula.gl package.
- Tooltip in heatmap.
- WIP: Using CSS modules.
- Hierarchical cell set manager component with save, name, rename, delete, rearrange, and view functionality.
### Changed
- PubSubVitessceGrid is now exported, and the registry lookup function is a parameter.
- A HiGlass demo no longer requires HiGlass to be checked in as part of this project.

## [0.0.16](https://www.npmjs.com/package/vitessce/v/0.0.16) - 2019-06-26
### Added
- Linked hover effect between spatial, scatterplot, and heatmap.
- Tooltip for cell status text upon hover in spatial and scatterplot views.
### Changed
- Using Deck.gl's built in picking instead of quadtree.

## [0.0.15](https://www.npmjs.com/package/vitessce/v/0.0.15) - 2019-06-07
### Added
- The `<TitleInfo>` component now takes children, and our JSX is tidier.
- Using [docz](https://www.docz.site/) for documentation, and add to the push script.
- Each JSON schema now checks that we are getting all and only the expected fields...
and we have a sort-of schema for the schema to make sure these checks are in place.
- Handle arbitrary mappings, not just t-SNE. Now computing PCA in vitessce-data.
- Flexible configuration: load components by name, or have multiple instances
of the same type of component.
- Half-baked proof-of-concept integration with HiGlass.
- Separate registry that holds Name -> Component mappings.
- Easy deployment to vitessce.io.
- Friendlier error page on AWS deployment.
- Display current version info in deployed demo.
- Can now specify the URL of a JSON config to load.
### Changed
- Make Heatmap more usable as a standalone.
- Fix (?) the scrollbars which had spontaneously appeared.
- Factor out the grid machinery into a separate package, `vitessce-grid`.
- More information on the Welcome page, so changed it to a two-column layout.

## [0.0.14](https://www.npmjs.com/package/vitessce/v/0.0.14) - 2019-04-29
### Added
- Add Cypress.io tests.
- Thank-you to NIH on the front page.
- Add Google Analytics to all pages.
- "Please wait" now waits for all layers.
- Use [react-grid-layout](https://github.com/STRML/react-grid-layout) for draggable panes;
Layouts can be specified either responsively, or with fixed grid positions. Grid height is
based on window height at load.
- Script (`push-demo.sh`) to push demo to S3, without making a new release.
- Use [OpenSeadragon](http://openseadragon.github.io/) for tiled imagery.
### Changed
- Spatial viewport is part of the initial FAKE_API_RESPONSE, instead of being hardcoded.
- Neighborhoods are enabled, but hidden by default.

## [0.0.13](https://www.npmjs.com/package/vitessce/v/0.0.13) - 2019-03-26
### Changed
- Lots of display tweaks to create a consistent dark color scheme.

## [0.0.12](https://www.npmjs.com/package/vitessce/v/0.0.12) - 2019-03-26
### Added
- Heatmap is row-normed. (This is a change in `vitessce-data`.)
- Borders on heatmap components... but this will be reverted.
- Cells are visible on initial load.
### Changed
- Dark color scheme, with better contrast when colored
- Heatmap spans the entire bottom.

## [0.0.11](https://www.npmjs.com/package/vitessce/v/0.0.11) - 2019-03-20
### Added
- Roll up the layers list when not hovered.
- Component titles give summary stats about data.
### Changed
- Change color scales, styling of unselected cells, and marquee rendering, to improve contrast.
- Only update selected set at end of drag.

## [0.0.10](https://www.npmjs.com/package/vitessce/v/0.0.10) - 2019-03-19
### Added
- Heatmap: Gene expression levels occupy most of the space; Above, there are bands showing
the currently selected cell set, and the current cell coloring.
### Changed
- Spatial and t-SNE backgrounds are now black.
- Move the Factor radio buttons to their own component, above Genes.

## [0.0.9](https://www.npmjs.com/package/vitessce/v/0.0.9) - 2019-03-17
### Added
- Neighborhoods layer: no interactivity, and it's obvious that the source data has some problems.
### Changed
- Got the image registration right, finally.
- Initial viewport is hardcoded: Data is no longer centered on (0, 0) origin.

## [0.0.8](https://www.npmjs.com/package/vitessce/v/0.0.8) - 2019-03-16
### Added
- Load and validate JSON for clusters, categorical factors, gene expression levels, and cell neighborhoods.
- Toggle between factor values: Spatial and t-SNE categorical colors are updated.
- Toggle between gene expression levels: Spatial and t-SNE continuous colors are updated.
- Toggle between multiple imagery layers.
### Changed
- The stained imagery is positioned and scaled better, but still slightly off.
- No outlines on cell polygons.

## [0.0.7](https://www.npmjs.com/package/vitessce/v/0.0.7) - 2019-03-07
### Added
- Component diagram and minimal documentation of library.
- Make space for a brief description of the dataset on the welcome page.
- Load background imagery.
- More unit tests.
- Label each component, and identify the current dataset.
- Replace global selection tools with in-component tools.
- Toggle visibility of each layer.
- "Please wait" while molecules load.
- Add placeholder for genes component.
### Changed
- Use a quadtree to identify the cells in the selected region.

## [0.0.6](https://www.npmjs.com/package/vitessce/v/0.0.6) - 2019-02-25
### Added
- Welcome screen where user picks dataset.
- All the cells are selected on start.
### Removed
- No longer supports drag and drop to add file.

## [0.0.5](https://www.npmjs.com/package/vitessce/v/0.0.5) - 2019-02-20
### Added
- Distinguish pan and single-select mode from drag-to-select.
- Drag-to-select supported for both Spatial and Tsne: Selection state is linked.
- Set of selected cells is updated during drag; there is also a grey overlay.
- Add the strict AirBNB linting rules.
- Load Linnarsson cell data by default, rather than starting from a blank screen.
### Changed
- Assume data has been scaled to fit a 2000 pixel-wide window, centered on the origin,
  and adjust line widths and dot sizes accordingly.

## [0.0.4](https://www.npmjs.com/package/vitessce/v/0.0.4) - 2019-02-08
### Added
- Drag and drop JSON files representing cells and molecules.
- There is a helpful link to the sample data download.
- JSON files are validated against schema, and detailed errors go to console.
- Flexbox CSS for clean columns.
