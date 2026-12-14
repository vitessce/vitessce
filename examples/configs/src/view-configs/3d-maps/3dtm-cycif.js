import {
  VitessceConfig,
  CoordinationLevel as CL,
  hconcat,
  vconcat,
  getInitialCoordinationScopePrefix,
} from '@vitessce/config';

const cellTypeColors = [
  { path: ['Cell Types', 'Tumor'], color: [213, 94, 0] }, // Vermilion
  { path: ['Cell Types', 'keratinocytes'], color: [0, 158, 115] }, // Bluish green
  { path: ['Cell Types', 'endothelial'], color: [204, 121, 167] }, // Reddish purple
  { path: ['Cell Types', 'Tissue T'], color: [0, 114, 178] }, // Blue
  { path: ['Cell Types', 'CD4 T'], color: [86, 180, 233] }, // Sky blue
  { path: ['Cell Types', 'CD8 T'], color: [86, 180, 233] }, // Sky blue
  { path: ['Cell Types', 'T reg'], color: [86, 180, 233] }, // Sky blue
  { path: ['Cell Types', 'B cells'], color: [230, 159, 0] }, // Orange
  { path: ['Cell Types', 'Other Immune'], color: [230, 159, 0] }, // Orange
  { path: ['Cell Types', 'Myeloid'], color: [240, 228, 66] }, // Yellow
  { path: ['Cell Types', 'Macrophage'], color: [240, 228, 66] }, // Yellow
  { path: ['Cell Types', 'Dendritic cells'], color: [240, 228, 66] }, // Yellow
  { path: ['Cell Types', 'Unknown'], color: [51, 51, 51] }, // Dark gray
];


function generateSorgerMis3dtm() {
  const config = new VitessceConfig({
    schemaVersion: '1.0.16',
    name: 'Sorger MIS',
  });

  const dataset = config.addDataset('Melanoma dataset from Sorger lab');

  dataset.addFile({
    fileType: 'image.ome-tiff',
    url: 'https://data-2.vitessce.io/data/sorger/Dataset1-LSP13626-melanoma-in-situ.ome.tiff',
    options: {
      offsetsUrl: 'https://data-2.vitessce.io/data/sorger/Dataset1-LSP13626-melanoma-in-situ.offsets.json',
      coordinateTransformations: [
        // DimensionOrder XYZCT → [x, y, z, c, t]
        { type: 'scale', scale: [1 / 0.28, 1 / 0.28, 1 / 0.28, 1, 1] },
      ],
    },
    coordinationValues: {
      fileUid: 'melanoma-mask',
    },
  });

  dataset.addFile({
    fileType: 'obsSegmentations.ng-precomputed',
    url: 'https://data-2.vitessce.io/data/sorger/sorger_mis',
    coordinationValues: {
      fileUid: 'sorger-meshes',
      obsType: 'cell',
    },
  });

  dataset.addFile({
    fileType: 'obsSets.csv',
    url: 'https://data-2.vitessce.io/data/sorger/3dtm/MIS_cells_corrected/MIS_corrected_with_tsne.csv',
    coordinationValues: {
      obsType: 'cell',
    },
    options: {
      obsIndex: 'CellID',
      obsSets: [
        {
          name: 'Cell Types',
          column: 'phenotype',
        },
      ],
    },
  });

  dataset.addFile({
    fileType: 'obsEmbedding.csv',
    url: 'https://data-2.vitessce.io/data/sorger/3dtm/MIS_cells_corrected/MIS_corrected_with_tsne.csv',
    options: {
      obsIndex: 'CellID',
      obsEmbedding: ['tSNE_1', 'tSNE_2'],
    },
    coordinationValues: {
      obsType: 'cell',
      embeddingType: 'TSNE',
    },
  });

  dataset.addFile({
    fileType: 'obsFeatureMatrix.csv',
    url: 'https://data-2.vitessce.io/data/sorger/3dtm/MIS_cells_corrected/MIS_corrected_with_tsne.csv',
    coordinationValues: {
      obsType: 'cell',
      featureType: 'gene',
      featureValueType: 'expression',
    },
  });


  // Cell centroids: rendered implicitly with the segmentation layer of the same obsType.
  dataset.addFile({
    fileType: 'obsLocations.ng-annotations',
    url: 'https://data-2.vitessce.io/data/sorger/3dtm/MIS_cells_corrected/cells',
    options: {
      projectionAnnotationSpacing: 1,
      transform: {
        matrix: [
          [7148.09960682, 0, 0, 0],
          [0, 7148.09960682, 0, 0],
          [0, 0, 3803.92156863, 0],
        ],
        outputDimensions: {
          x: [0.000001, 'm'],
          y: [0.000001, 'm'],
          z: [0.000001, 'm'],
        },
      },
      /*
      This has a single quantitative feature hard-coded in the config,
      and a hard-coded maximum feature value for normalization.
      What happens when there are multiple genes?
      - Can we assume that the annotation value will always be prop_{geneId}();
      in the shader? Then, we could remove qualitativeColorProp from the config
      - Can we assume the annotation values will always be normalized already?
      */
      quantitativeColorProp: 'mx1spots',
      // max value for mx1spots from binary chunks - used to normalize the colormap scale
      quantitativeColorMax: 58,
    },
    coordinationValues: {
      obsType: 'cell',
    },
  });

  const neuroglancerView = config.addView(dataset, 'neuroglancer').setProps({
    initialNgCameraState: {
      position: [2825, 1731, 117.25],
      projectionScale: 5200,
      projectionOrientation: [
        -0.6668370366096497,
        0.5911841988563538,
        -0.1955600529909134,
        0.4093725383281708,
      ],
    },
    showAxisLines: false,
    // Maximum projectionScale at which meshes start loading.
    // Higher = meshes load at lower zoom levels. Lower = requires more zoom before meshes appear.
    meshLoadProjectionScaleThreshold: 600,
  });

  const spatialView = config.addView(dataset, 'spatialBeta');
  const layerController = config.addView(dataset, 'layerControllerBeta');
  const obsSets = config.addView(dataset, 'obsSets');
  const scatterView = config.addView(dataset, 'scatterplot', { mapping: 'TSNE' });
  config.linkViews([scatterView], ['embeddingObsRadiusMode', 'embeddingObsRadius'], ['manual', 4]);

  config.linkViewsByObject([obsSets, scatterView, neuroglancerView], {
    obsType: 'cell',
    obsSetColor: cellTypeColors,
  }, { meta: false });

  config.linkViewsByObject([spatialView, neuroglancerView, layerController], {
    spatialRenderingMode: '3D',
    spatialZoom: 0,
    spatialTargetT: 0,
    spatialTargetX: 0,
    spatialTargetY: 0,
    spatialTargetZ: 0,
    spatialRotationX: 0,
    spatialRotationY: 0,
    spatialRotationZ: 0,
    spatialRotationOrbit: 0,

  }, { meta: false });

  config.linkViewsByObject([scatterView], {
    embeddingObsRadiusMode: 'manual',
    embeddingObsRadius: 1,
  }, { meta: false });

  config.linkViewsByObject([spatialView, layerController], {
    imageLayer: CL([
      {
        fileUid: 'melanoma-mask',
        spatialLayerOpacity: 1,
        spatialTargetResolution: null,
        imageChannel: CL([
          {
            spatialTargetC: 0,
            spatialChannelColor: [255, 255, 255],
            spatialChannelVisible: true,
            spatialChannelOpacity: 1.0,
          },
        ]),
      },
    ]),
  }, { scopePrefix: getInitialCoordinationScopePrefix('A', 'image') });

  config.linkViewsByObject([neuroglancerView, layerController], {
    segmentationLayer: CL([
      {
        fileUid: 'sorger-meshes',
        spatialLayerOpacity: 1,
        spatialLayerVisible: true,
        spatialLayerLabel: 'Meshes & Centroids',
        segmentationChannel: CL([
          {
            obsType: 'cell',
            featureType: 'gene',
            featureValueType: 'expression',
            spatialChannelVisible: true,
            spatialChannelOpacity: 0.6,
            obsHighlight: null,
            obsColorEncoding: 'cellSetSelection',
            featureSelection: ['MX1_SPOTS'],
            // TODO: viridis colormap is inconsistent between points and meshes.
            // NG GLSL viridis ends at yellow (#fde725), but Vitessce's applyColormap('viridis')
            // ends at cyan (#69fcea). Use 'plasma' colormap for consistent colors.
            featureValueColormap: 'plasma',
            featureValueColormapRange: [0.0, 1.0],
            spatialSegmentationStrokeWidth: 1.0,
            spatialSegmentationFilled: false,
            spatialLayerOpacityUnselected: 0,
            spatialPointRadius: 0.3,
          },
        ]),
      },
    ]),
  }, { scopePrefix: getInitialCoordinationScopePrefix('A', 'obsSegmentations') });

  config.layout(hconcat(vconcat(neuroglancerView, spatialView),
    vconcat(layerController, obsSets, scatterView)));
  const configJSON = config.toJSON();
  return configJSON;
}

export const sorgerMis3dtm = generateSorgerMis3dtm();
