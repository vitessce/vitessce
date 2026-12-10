import {
  VitessceConfig,
  CoordinationLevel as CL,
  getInitialCoordinationScopePrefix,
} from '@vitessce/config';

const sdataUrl = 'https://data-2.vitessce.io/sdata-xenium/xenium_rep1_io_v2.spatialdata.zarr';

function generateXeniumConfig() {
  const vc = new VitessceConfig({
    schemaVersion: '1.0.18',
    name: '10x Genomics Xenium Human breast cancer (Janesick et al., Nature Communications 2023)',
  });

  const withPoints = true;
  const withImages = true;
  const withPolygons = true;

  let dataset = vc.addDataset('My dataset');

  if (withImages) {
    dataset = dataset.addFile({
      fileType: 'spatialdata.zarr',
      url: sdataUrl,
      options: {
        image: {
          path: 'images/morphology_focus',
        },
        coordinateSystem: 'global',
      },
      coordinationValues: {
        fileUid: 'morphology_focus',
      },
    }).addFile({
      fileType: 'spatialdata.zarr',
      url: sdataUrl,
      options: {
        image: {
          path: 'images/morphology_mip',
        },
        coordinateSystem: 'global',
      },
      coordinationValues: {
        fileUid: 'morphology_mip',
      },
    });
  }

  if (withPolygons) {
    dataset = dataset.addFile({
      fileType: 'spatialdata.zarr',
      url: sdataUrl,
      options: {
        obsFeatureMatrix: {
          path: 'tables/dense_table/X',
        },
        obsSegmentations: {
          path: 'shapes/cell_boundaries',
        },
        coordinateSystem: 'global',
      },
      coordinationValues: {
        obsType: 'cell',
        featureType: 'gene',
      },
    });
  }

  if (withPoints) {
    dataset = dataset.addFile({
      fileType: 'spatialdata.zarr',
      url: sdataUrl,
      options: {
        obsPoints: {
          path: 'points/transcripts_with_morton_codes',
          featureIndexColumn: 'feature_name_codes',
          mortonCodeColumn: 'morton_code_2d',
        },
        coordinateSystem: 'global',
      },
      coordinationValues: {
        obsType: 'point',
        // This will be used to load the obsFeatureMatrix var index
        // corresponding to featureType: 'gene'.
        featureType: 'gene',
      },
    });
  }

  const spatialView = vc.addView(dataset, 'spatialBeta', { x: 0, y: 0, w: 8, h: 8 });
  const lcView = vc.addView(dataset, 'layerControllerBeta', { x: 8, y: 0, w: 4, h: 4 }).setProps({ layerPerFeatureForPoints: true });
  vc.addView(dataset, 'featureList', { x: 8, y: 4, w: 4, h: 4 }).setProps({
    enableMultiSelect: true,
    requireShiftForMultiSelect: false,
  });
  vc.addView(dataset, 'heatmap', { x: 0, y: 8, w: 12, h: 4 }).setProps({ transpose: true });

  if (withImages) {
    vc.linkViewsByObject([spatialView, lcView], {
      imageLayer: CL([
        {
          fileUid: 'morphology_focus',
          photometricInterpretation: 'BlackIsZero',
          spatialLayerOpacity: 1.0,
          spatialLayerVisible: true,
          imageChannel: CL([
            {
              spatialChannelVisible: true,
              spatialTargetC: 0,
              spatialChannelColor: [255, 255, 255],
              spatialChannelOpacity: 1.0,
            },
          ]),
        },
        /*
        {
          fileUid: 'morphology_mip',
          photometricInterpretation: 'BlackIsZero',
          spatialLayerOpacity: 1.0,
          spatialLayerVisible: true,
          imageChannel: CL([
            {
              spatialChannelVisible: true,
              spatialTargetC: 0,
              spatialChannelColor: [0, 255, 0],
              spatialChannelOpacity: 1.0,
            },
          ]),
        },
        */
      ]),
    }, { scopePrefix: getInitialCoordinationScopePrefix('A', 'image') });
  }

  if (withPolygons) {
    vc.linkViewsByObject([spatialView, lcView], {
      segmentationLayer: CL([
        {
          spatialLayerOpacity: 1.0,
          spatialLayerVisible: true,
          segmentationChannel: CL([
            {
              spatialChannelVisible: true,
              spatialChannelOpacity: 0.5,
              obsType: 'cell',
              obsHighlight: null,
              spatialChannelColor: [200, 200, 200],
              obsColorEncoding: 'spatialChannelColor',
              spatialSegmentationFilled: false,
              spatialSegmentationStrokeWidth: 5,
            },
          ]),
        },
      ]),
    }, { scopePrefix: getInitialCoordinationScopePrefix('A', 'obsSegmentations') });
  }

  if (withPoints) {
    vc.linkViewsByObject([spatialView, lcView], {
      spatialTargetZ: null,
      pointLayer: CL([
        {
          obsType: 'point',
          obsHighlight: null,
          spatialPointRadius: 2.5,
          spatialPointStrokeWidth: 0.0,
          featureColor: [
            { name: 'ERBB2', color: [255, 0, 0] },
          ],
        },
      ]),
    }, { scopePrefix: getInitialCoordinationScopePrefix('A', 'obsPoints') });
  }

  // vc.layout(hconcat(spatialView, lcView));
  const configJSON = vc.toJSON();
  return configJSON;
}

export const sdataXeniumConfig = generateXeniumConfig();
