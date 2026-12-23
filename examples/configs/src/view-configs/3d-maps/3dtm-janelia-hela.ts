/* eslint-disable max-len */
import {
  VitessceConfig,
  CoordinationLevel as CL,
  hconcat,
  vconcat,
  getInitialCoordinationScopePrefix,
} from '@vitessce/config';

// paper link: https://janelia.figshare.com/articles/dataset/Isotropic_3D_electron_microscopy_reference_data_of_wild-type_interphase_HeLa_cell_jrc_hela-2_/13114211?file=25178861
// Janelia OpenOrganelle jrc_hela-2 (CC-BY-4.0):
// - EM volume: OME-Zarr 0.4 (Zarr v2), z/y/x, s0 voxel 5.24 x 4 x 4 nm, shape 6368 x 1600 x 12000
// - Mito meshes: precomputed neuroglancer_multilod_draco
const BASE = 'https://janelia-cosem-datasets.s3.amazonaws.com/jrc_hela-2';

function generateJaneliaHela3dtmConfig() {
  const config = new VitessceConfig({
    schemaVersion: '1.0.16',
    name: 'Janelia jrc_hela-2: OME-Zarr EM + precomputed mito meshes',
  });

  const dataset = config.addDataset('jrc_hela-2');
  dataset.addFile({
    fileType: 'image.ome-zarr',
    url: `${BASE}/jrc_hela-2.zarr/recon-1/em/fibsem-uint8`,
    coordinationValues: {
      fileUid: 'em',
    },
  });
  dataset.addFile({
    fileType: 'obsSegmentations.ng-precomputed',
    url: `${BASE}/neuroglancer/mesh/mito_seg`,
    coordinationValues: {
      fileUid: 'mito',
      obsType: 'mito',
    },
  });
  dataset.addFile({
    fileType: 'obsSets.csv',
    // Generated from mito_seg/segment_properties (see below); host it anywhere with CORS.
    url: 'https://data-2.vitessce.io/data/janelia/jrc_hela-2/mito_ids.csv',
    coordinationValues: {
      obsType: 'mito',
    },
    options: {
      obsIndex: 'id',
      obsSets: [{ name: 'Mito', column: 'cell_type' }],
    },
  });

  const mitoSets = config.addView(dataset, 'obsSets');
  const layerController = config.addView(dataset, 'layerControllerBeta').setProps({ forceEnable3d: true });
  const neuroglancerView = config.addView(dataset, 'neuroglancer').setProps({
    initialNgCameraState: {
      // Volume center in nm (x, y, z): 12000*4/2, 1600*4/2, 6368*5.24/2
      position: [24000, 3200, 16684],
      projectionScale: 150000,
      crossSectionScale: 94, // 48000 nm / 512 px
      // layout: 'xy-3d',
      layout: '3d',
    },
  });

  // 3D rendering mode: the image is volume-rendered with the layer's
  // volumetricRenderingAlgorithm (Neuroglancer volumeRendering 'max').
  config.linkViewsByObject([neuroglancerView, layerController], {
    spatialRenderingMode: '3D',
  }, { meta: false });
  const [mitoSetSelection, mitoSetColor] = config.addCoordination('obsSetSelection', 'obsSetColor');

  config.linkViewsByObject([neuroglancerView, layerController], {
    segmentationLayer: CL([
      {
        fileUid: 'mito',
        spatialLayerOpacity: 1,
        spatialLayerVisible: true,
        segmentationChannel: CL([
          {
            obsType: 'mito',
            spatialChannelVisible: true,
            obsHighlight: null,
            spatialChannelColor: [255, 140, 0],
            obsColorEncoding: 'spatialChannelColor',
            obsSetSelection: mitoSetSelection,
            obsSetColor: mitoSetColor,
          },
        ]),
      },
    ]),
  }, { scopePrefix: getInitialCoordinationScopePrefix('A', 'obsSegmentations') });

  config.linkViewsByObject([neuroglancerView, layerController], {
    imageLayer: CL([
      {
        fileUid: 'em',
        spatialLayerOpacity: 1,
        spatialLayerVisible: true,
        volumetricRenderingAlgorithm: 'maximumIntensityProjection',
        imageChannel: CL([
          {
            spatialTargetC: 0,
            spatialChannelColor: [255, 255, 255],
            spatialChannelVisible: true,
            spatialChannelWindow: [0, 255],
          },
        ]),
      },
    ]),
  }, { scopePrefix: getInitialCoordinationScopePrefix('A', 'image') });

  config.linkViewsByObject([mitoSets], {
    obsType: 'mito',
    obsSetSelection: mitoSetSelection,
    obsSetColor: mitoSetColor,
  }, { meta: false });

  config.layout(hconcat(neuroglancerView, vconcat(layerController, mitoSets)));
  return config.toJSON();
}

export const janeliaHela3dtm = generateJaneliaHela3dtmConfig();
