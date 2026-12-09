/* eslint-disable max-len */
import {
  VitessceConfig,
  CoordinationLevel as CL,
  hconcat,
  vconcat,
  getInitialCoordinationScopePrefix,
} from '@vitessce/config';

const ZOOM = 5;
const INITIAL_CAMERA = {
  projectionScale: 750,
  position: [500, 122, 189],
};

function generateNeuroglancerKidneyDetailedConfig() {
  const config = new VitessceConfig({
    schemaVersion: '1.0.16',
    name: 'Melanoma',
  });

  const dataset = config.addDataset('My dataset').addFile({
    fileType: 'obsSegmentations.ng-precomputed',
    url: 'https://data-2.vitessce.io/data/washu-kidney/ng-meshes/20_10_new',
    coordinationValues: {
      fileUid: 'gloms',
      obsType: 'glom',
    },
  });

  dataset.addFile({
    fileType: 'obsSegmentations.ng-precomputed',

    url: 'https://data-2.vitessce.io/data/washu-kidney/ng-meshes/20_10',
    coordinationValues: {
      fileUid: 'nerves',
      obsType: 'nerve',
    },
  });

  dataset.addFile({
    fileType: 'obsSets.csv',
    url: 'https://data-2.vitessce.io/data/washu-kidney/ng-meshes/gloms_layer.csv',
    coordinationValues: {
      obsType: 'glom',
    },
    options: {
      obsIndex: 'id',
      obsSets: [
        {
          name: 'Glom',
          column: 'layer',
        },

      ],
    },
  });

  dataset.addFile({
    fileType: 'obsSets.csv',
    url: 'https://data-2.vitessce.io/data/washu-kidney/ng-meshes/nerves.csv',
    coordinationValues: {
      obsType: 'nerve',
    },
    options: {
      obsIndex: 'id',
      obsSets: [
        {
          name: 'Nerve',
          column: 'layer',
        },

      ],
    },
  });


  const nerveSets = config.addView(dataset, 'obsSets');
  const glomSets = config.addView(dataset, 'obsSets');
  const layerController = config.addView(dataset, 'layerControllerBeta');

  const neuroglancerView = config.addView(dataset, 'neuroglancer').setProps({
    initialNgCameraState: INITIAL_CAMERA,
  });

  const neuroglancerZoomView = config.addView(dataset, 'neuroglancer').setProps({
    title: `Spatial Zoomed (${ZOOM}×)`,
    cameraZoomFactor: ZOOM,
    initialNgCameraState: {
      ...INITIAL_CAMERA,
      projectionScale: INITIAL_CAMERA.projectionScale / ZOOM,
    },
  });

  const [
    nerveSetSelectionScope,
    glomSetSelectionScope,
    nerveSetColor,
    glomSetColor,
  ] = config.addCoordination(
    'obsSetSelection',
    'obsSetSelection',
    'obsSetColor',
    'obsSetColor',
  );

  config.linkViews(
    [neuroglancerView, neuroglancerZoomView],
    ['spatialCameraSnapshot', 'spatialRenderingMode'],
    [null, '3D'],
  );

  config.linkViewsByObject([neuroglancerView, neuroglancerZoomView, layerController], {
    segmentationLayer: CL([
      {
        fileUid: 'gloms',
        spatialLayerOpacity: 1,
        spatialLayerVisible: true,
        segmentationChannel: CL([
          {
            obsType: 'glom',
            spatialChannelVisible: true,
            obsHighlight: null,
            spatialChannelColor: [136, 204, 238],
            obsColorEncoding: 'spatialChannelColor',
            obsSetSelection: glomSetSelectionScope,
            obsSetColor: glomSetColor,
          },
        ]),
      },
      {
        fileUid: 'nerves',
        spatialLayerOpacity: 1,
        spatialLayerVisible: true,
        segmentationChannel: CL([
          {
            obsType: 'nerve',
            spatialChannelVisible: true,
            obsHighlight: null,
            spatialChannelColor: [255, 255, 238],
            obsColorEncoding: 'spatialChannelColor',
            obsSetSelection: nerveSetSelectionScope,
            obsSetColor: nerveSetColor,
          },
        ]),
      },
    ]),
  }, { scopePrefix: getInitialCoordinationScopePrefix('A', 'obsSegmentations') });

  config.linkViewsByObject([glomSets], {
    obsType: 'glom',
    obsSetSelection: glomSetSelectionScope,
    obsSetColor: glomSetColor,
  }, { meta: false });

  config.linkViewsByObject([nerveSets], {
    obsType: 'nerve',
    obsSetSelection: nerveSetSelectionScope,
    obsSetColor: nerveSetColor,
  }, { meta: false });


  config.layout(hconcat(neuroglancerView, neuroglancerZoomView, vconcat(layerController, glomSets, nerveSets)));

  const configJSON = config.toJSON();
  return configJSON;
}

export const neuroglancerKidneyDetailed = generateNeuroglancerKidneyDetailedConfig();
