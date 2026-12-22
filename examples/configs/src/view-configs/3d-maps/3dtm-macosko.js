/* eslint-disable max-len */
import {
  VitessceConfig,
  CoordinationLevel as CL,
  hconcat,
  vconcat,
  getInitialCoordinationScopePrefix,
} from '@vitessce/config';

function generateMacosko3dtm() {
  const config = new VitessceConfig({
    schemaVersion: '1.0.18',
    name: 'Macosko dataset',
  });

  const pointsUrl = 'https://data-2.vitessce.io/data/macosko/pucks';
  const segmentationsUrl = 'https://data-2.vitessce.io/data/macosko/';

  const withPoints = true;


  const dataset = config.addDataset('My dataset');

  dataset.addFile({
    fileType: 'obsSegmentations.ng-precomputed',
    url: segmentationsUrl,
    options: {
      subsources: {
        default: true,
        bounds: false,
        mesh: true,
      },
      enableDefaultSubsources: false,
    },
    coordinationValues: {
      fileUid: 'macosko-region-meshes',
      obsType: 'region',
    },
  });

  if (withPoints) {
    dataset.addFile({
      fileType: 'obsPoints.ng-annotations',
      url: pointsUrl,
      options: {
        projectionAnnotationSpacing: 2.5,
        featureIndexProp: 'region_id',
        pointIndexProp: 'puck_id',
      },
      coordinationValues: {
        fileUid: 'macosko-puck-beads',
        obsType: 'bead',
        featureType: 'region',
      },
    });
  }

  dataset.addFile({
    fileType: 'obsSets.csv',
    url: 'https://data-2.vitessce.io/data/macosko/brain_regions.csv',
    coordinationValues: {
      obsType: 'region',
    },
    options: {
      obsIndex: 'id',
      obsSets: [
        {
          name: 'Region',
          column: 'layer',
        },

      ],
    },
  });

  const neuroglancerView = config.addView(dataset, 'neuroglancer').setProps({
    // Note: if initialNgCameraState is ot provided, NG will compute one based on the mesh/info files
    initialNgCameraState: {
      position: [
        6853126.5,
        2365343.75,
        5609465,
      ],
      projectionScale: 2586140.338401254,
      projectionOrientation: [
        0.5222588181495667,
        0.35620978474617004,
        -0.7747146487236023,
        -0.013324383646249771,
      ],
    },
  });
  const lcView = config.addView(dataset, 'layerControllerBeta');
  const obsSets = config.addView(dataset, 'obsSets');

  config.linkViewsByObject([obsSets], {
       obsType: 'region',
  }, { meta: false });

  config.linkViewsByObject([neuroglancerView, lcView], {
    segmentationLayer: CL([
      {
        fileUid: 'macosko-region-meshes',
        spatialLayerOpacity: 1,
        spatialLayerVisible: true,
        segmentationChannel: CL([
          {
            obsType: 'region',
            spatialChannelColor: [255, 0, 0],
            spatialChannelVisible: true,
            spatialChannelOpacity: 1.0,
            obsColorEncoding: 'cellSetSelection',
            spatialLayerOpacityUnselected: 0,
          },
        ]),
      },
    ]),
  }, { scopePrefix: getInitialCoordinationScopePrefix('A', 'obsSegmentations') });

    config.linkViewsByObject([neuroglancerView, lcView], {
      pointLayer: CL([
        {
          fileUid: 'macosko-puck-beads',
          obsType: 'bead',
          featureType: 'region',
          spatialLayerOpacity: 1,
          spatialLayerVisible: true,
          obsColorEncoding: 'geneSelection',
          obsColorEncoding: 'randomByFeature',
        },
      ]),
    }, { scopePrefix: getInitialCoordinationScopePrefix('A', 'obsPoints') });

  config.layout(hconcat(neuroglancerView, vconcat(lcView, obsSets)));

  const configJSON = config.toJSON();
  return configJSON;
}

export const macosko3dtm = generateMacosko3dtm();
