/* eslint-disable camelcase */
import { createStoreFromMapContents } from '@vitessce/zarr-utils';
import { vapi } from './utils.js';
import {
  justScatter, justScatterExpression, justSpatial,
  codeluppi2018,
  codeluppiGating,
} from './view-configs/codeluppi.js';
import { eng2019 } from './view-configs/eng.js';
import { wang2018 } from './view-configs/wang.js';
import { spraggins2020, neumann2020 } from './view-configs/spraggins.js';
import { satija2020 } from './view-configs/satija.js';
import { justHiglass } from './view-configs/rao.js';
import { scAtacSeq10xPbmc } from './view-configs/tenx.js';
import { blin2019, multipleOmeZarrViaRasterJson } from './view-configs/blin.js';
import { omeNgffLegacy } from './view-configs/ome-ngff-legacy.js';
import { hubmapIntestineSnAtacSeq } from './view-configs/hubmap.js';
import { geneIdMappingExample } from './view-configs/gene-id-mapping-example.js';
import {
  embeddingZoomConfig,
  embeddingTargetXConfig,
  embeddingTargetYConfig,
  embeddingCellSetPolygonsVisibleConfig,
} from './view-configs/coordination-types/index.js';
import { codeluppiViaCsv } from './view-configs/codeluppi-via-csv.js';
import { codeluppiViaZarr } from './view-configs/codeluppi-via-zarr.js';
import { combat2022cell } from './view-configs/combat_2022_cell.js';
import {
  habib2017natureMethods,
  habib2017natureMethodsZip,
  habib2017natureMethodsH5ad,
  habib2017withQualityMetrics,
} from './view-configs/habib_2017_nature_methods.js';
import { nakshatri2024natureMedH5ad } from './view-configs/nakshatri_2024.js';
import { humanLymphNode10xVisium } from './view-configs/human_lymph_node_10x_visium.js';
import { kuppe2022nature } from './view-configs/kuppe_2022_nature.js';
import { marshall2022iScience } from './view-configs/marshall_2022_iscience.js';
import { meta2022azimuth } from './view-configs/meta_2022_azimuth.js';
import { kpmpSpatialAtlasOct2024 } from './view-configs/kpmp_spatial_atlas_oct_2024.js';
import { rgbOmeTiff } from './view-configs/rgb-ome-tiff.js';
import { segmentationsOmeTiff } from './view-configs/segmentations-ome-tiff.js';
import { visiumSpatialViewer } from './view-configs/visium-spatial-viewer.js';
import { blinOop2019, blinOop2019Zip, blinSideBySide2019 } from './view-configs/spatial-beta/blin.js';
import { codexOop2023 } from './view-configs/spatial-beta/codex.js';
import { visiumImageOop2023 } from './view-configs/spatial-beta/visium-image.js';
import { niftiCtAbdomen, niftiMni152 } from './view-configs/radiology/nifti.js';
import { dicomwebNlstCt, dicomwebJpegLsCt } from './view-configs/radiology/dicomweb.js';
import { dicomNlstCt, dicomJpeg2000Mr, dicomJpegLosslessCt } from './view-configs/radiology/dicom.js';
import { syntheaBrainMri, syntheaBrainMriComparison } from './view-configs/radiology/synthea.js';
import { visiumSpotsOop2023 } from './view-configs/spatial-beta/visium-spots.js';
import { codeluppiOop2018 } from './view-configs/spatial-beta/codeluppi.js';
import { kpmp2023 } from './view-configs/spatial-beta/kpmp.js';
import { spatialDataKpmp2023 } from './view-configs/spatial-beta/spatialdata-kpmp.js';
import { visiumSpatialdata2023 } from './view-configs/spatial-beta/spatialdata-visium.js';
import { visiumIoSpatialdata2023 } from './view-configs/spatial-beta/spatialdata-visium_io.js';
import { mcmicroIoSpatialdata2023 } from './view-configs/spatial-beta/spatialdata-mcmicro_io.js';
import { alignedVisiumXeniumSpatialdata } from './view-configs/spatial-beta/spatialdata-aligned_visium_xenium.js';
import { visiumHdSpatialdata2025 } from './view-configs/spatial-beta/spatialdata-visium-hd.js';
import { exemplarSmall2024, exemplarSmallPartialInit } from './view-configs/spatial-beta/exemplar-small.js';
import { salcher2022 } from './view-configs/salcher_2022.js';
import { emptyConfig } from './view-configs/empty.js';

// Annotations
import { annotationsDemoSpraggins } from './view-configs/annotations-demo-spraggins.js';
import { annotationsDemoSpragginsData } from './view-configs/annotations-demo-spraggins-data.js';
import { annotationsDemoNeumannData } from './view-configs/annotations-demo-neumann-data.js';
import { annotationsDemoNeumann2 } from './view-configs/annotations-demo-neumann-2.js';
import { annotationsDemoLung3Data } from './view-configs/annotations-demo-lung3-data.js';
import { annotationsDemoCodeluppi } from './view-configs/annotations-demo-codeluppi.js';
import { annotationsMinervaOrionCrc04 } from './view-configs/annotations-minerva-orion.js';

// TODO(spatialBeta):
import { kpmpOop2023 } from './view-configs/spatial-beta/kpmp-oop.js';
import { kpmpAutoInit2023 } from './view-configs/spatial-beta/kpmp-auto-init.js';
import { imsAlgorithmComparison } from './view-configs/spatial-beta/ims-algorithm-comparison.js';
import { neumanOop2023, neumannAutoInit } from './view-configs/spatial-beta/neumann-oop.js';
import { lightsheetOop2023 } from './view-configs/spatial-beta/lightsheet-oop.js';
import { visiumPolygonsOop2023 } from './view-configs/spatial-beta/visium-polygons-oop.js';
import { maynard2021 } from './view-configs/spatial-beta/spatialdata-maynard_2021.js';
import { sdataMerfishConfig } from './view-configs/spatial-beta/spatialdata-merfish.js';
import { sdataXeniumConfig } from './view-configs/spatial-beta/spatialdata-xenium_rep1_io.js';
import { spatialdataBlobsConfig } from './view-configs/spatial-beta/spatialdata-blobs.js';
import {
  spatialdataBlobsFixtureConfig_0_3,
  spatialdataBlobsFixtureConfig_0_7,
} from './view-configs/spatial-beta/sdata-blobs-fixture-configs.js';

import exemplarSmallCellsAdata from './json-fixtures/exemplar-small/exemplar-001.crop.cells.adata.json';
import exemplarSmallImageOmeZarr from './json-fixtures/exemplar-small/exemplar-001.crop.image.ome.json';
import exemplarSmallSegmentationsOmeZarr from './json-fixtures/exemplar-small/exemplar-001.crop.segmentations.ome.json';
import blobsCropSdata_0_3 from './json-fixtures/sdata-blobs/blobs.sdata-0.3.json';
import blobsCropSdata_0_7 from './json-fixtures/sdata-blobs/blobs.sdata-0.7.json';

// 3D Maps
import { jainkidneyDecimated } from './view-configs/3d-maps/jain-kidney-decimated.js';
import { humanLiver } from './view-configs/3d-maps/human-liver.js';
import { bloodVessel } from './view-configs/3d-maps/blood-vessel.js';
import { bloodVesselNamed } from './view-configs/3d-maps/blood-vessel-named.js';
import { bloodVesselNeighborhood } from './view-configs/3d-maps/blood-vessel-neighborhood.js';
import { melanomaNeuroglancerSegments } from './view-configs/3d-maps/melanoma-neuroglancer-with-segments.js';
import { neuroglancerMerfish } from './view-configs/3d-maps/neuroglancer-merfish.js';
import { sorgerBiggerNeighborhood } from './view-configs/3d-maps/sorger-bigger.js';
import { cellNeighborhood } from './view-configs/3d-maps/cell-neighborhood-named.js';
import {
  saGloria, saKingsnake, saLsp1, saLsp2, saLsp3,
  saIdr0062A, saIdr0101A, saIdr0048A, saIdr0048ANone, saIdr0048AMean, saIdr0106,
  saIdr0106Tiff, saBrainTiff, saLucaTiff,
  saWashuKidneyTiff, saIdr0048A9846152, saHubmapLymphNodeTiff, saIdr0066, saIdr0044A,
  saHubmapThymusTiff, saIdr0157, saHubmapSpleenTiff, saIdr0062A6001257, saIdr0077Angles,
  saHubmapLymphNodeImcTiff, saKiemenHeTiff, saHubmapSample1620xTiff, saHubmapSample165xTiff,
  saZebrahub, saScivis, saRandom,
} from './view-configs/3d-maps/three-spatial-accelerated.js';
import { saFigures } from './view-configs/3d-maps/three-spatial-accelerated-figures.js';
import { threeMinimal } from './view-configs/3d-maps/three-minimal.js';
import { anisotropicVolume } from './view-configs/3d-maps/anisotropic-volume.js';
import { threeMinimalLight } from './view-configs/3d-maps/three-minimal-light.js';
import { linkControllerDemo } from './view-configs/3d-maps/link-controller.js';
import { linkControllerMinimal } from './view-configs/3d-maps/link-controller-minimal.js';
import { neuroglancerKidneyDetailed } from './view-configs/3d-maps/neuroglancer-kidney-detailed.js';
import { neuroglancerSorgerMis } from './view-configs/3d-maps/neuroglancer-sorger-mis.js';
import { neuroglancerInvasive } from './view-configs/3d-maps/neuroglancer-invasive.js';
import { neuroglancerMisCellOnly } from './view-configs/3d-maps/neuroglancer-mis-cell-only.js';
import { neuroglancerInterscellar } from './view-configs/3d-maps/neuroglancer-mis-interscellar.js';
import { neuroglancerInterscellarDetail } from './view-configs/3d-maps/neuroglancer-mis-interscellar-detail.js';
import { neuroglancerMacosko } from './view-configs/3d-maps/neuroglancer-macosko.js';
import { neuroglancerKiemenTissueClasses } from './view-configs/3d-maps/neuroglancer-kiemen-tissue-class.js';
import { testCubeNeuroglancer } from './view-configs/3d-maps/neuroglancer-cube.js';
import { neuroglancerTwoPointsLayers } from './view-configs/3d-maps/neuroglancer-multiple-points-layer.js';
import { neuroglancerMisGzmb } from './view-configs/3d-maps/neuroglancer-mis-gzmb.js';
import { neuroglancerInvGzmb } from './view-configs/3d-maps/neuroglancer-inv-gzmb.js';
import { neuroglancerWashuKidney } from './view-configs/3d-maps/neuroglancer-washu-kidney.js';
import { neuroglancerWashuKidneyZarr } from './view-configs/3d-maps/neuroglancer-washu-kidney-zarr.js';
import { neuroglancerKiemenPanin } from './view-configs/3d-maps/neuroglancer-kiemen-panin.js';
import { neuroglancerMetastatic } from './view-configs/3d-maps/neuroglancer-metastatic.js';
import { neuroglancerKiemenTissueClassesDetailed } from './view-configs/3d-maps/neuroglancer-kiemen-tissue-class-detailed.js';
import { neuroglancerSkin } from './view-configs/3d-maps/neuroglancer-skin.js';
import { neuroglancerJaneliaHela } from './view-configs/3d-maps/neuroglancer-janelia-hela.js';
// Nature Methods figures
import { citeSeq } from './view-configs/paper-figures/cite-seq.js';
import { codex } from './view-configs/paper-figures/codex.js';
import { ims } from './view-configs/paper-figures/ims.js';
import { multimodalIms } from './view-configs/paper-figures/multimodal-ims.js';
import { multiome } from './view-configs/paper-figures/multiome.js';
import { osmFish } from './view-configs/paper-figures/osmfish.js';
import { visium } from './view-configs/paper-figures/visium.js';

// pageMode
import { lake2023, lake2023component } from './view-configs/lake-2023.js';
import { kpmpPremiere, kpmpPremiereComponent } from './view-configs/kpmp-premiere.js';
import { kpmpAug2025, kpmpAug2025Component } from './view-configs/kpmp-aug-2025.js';
import { hubmapHeart, hubmapHeartComponent } from './view-configs/hubmap-heart.js';

export const coordinationTypeConfigs = {
  [vapi.ct.EMBEDDING_ZOOM]: embeddingZoomConfig,
  [vapi.ct.EMBEDDING_TARGET_X]: embeddingTargetXConfig,
  [vapi.ct.EMBEDDING_TARGET_Y]: embeddingTargetYConfig,
  [vapi.ct.EMBEDDING_OBS_SET_POLYGONS_VISIBLE]: embeddingCellSetPolygonsVisibleConfig,
};

// Note that the ordering of the components in the layout
// can affect the z-index of plot tooltips due to the
// resulting ordering of elements in the DOM.

export const configs = {
  'just-scatter': justScatter,
  'just-scatter-expression': justScatterExpression,
  'just-spatial': justSpatial,
  'just-higlass': justHiglass,
  'codeluppi-2018': codeluppiViaCsv,
  'codeluppi-2018-via-zarr': codeluppiViaZarr,
  'combat-2022': combat2022cell,
  'habib-2017': habib2017natureMethods,
  'habib-2017-zip': habib2017natureMethodsZip,
  'habib-2017-h5ad': habib2017natureMethodsH5ad,
  'habib-2017-with-quality-metrics': habib2017withQualityMetrics,
  'human-lymph-node-10x-visium': humanLymphNode10xVisium,
  'kuppe-2022': kuppe2022nature,
  'marshall-2022': marshall2022iScience,
  'meta-2022-azimuth': meta2022azimuth,
  'kpmp-spatial-atlas-oct-2024': kpmpSpatialAtlasOct2024,
  'eng-2019': eng2019,
  'wang-2018': wang2018,
  'spraggins-2020': spraggins2020,
  'neumann-2020': neumann2020,
  'satija-2020': satija2020,
  'gene-id-mapping-example': geneIdMappingExample,
  'sn-atac-seq-hubmap-2020': hubmapIntestineSnAtacSeq,
  'sc-atac-seq-10x-genomics-pbmc': scAtacSeq10xPbmc,
  'blin-2019': blin2019,
  'blin-2019-zip': blinOop2019Zip,
  'ome-ngff-multi': multipleOmeZarrViaRasterJson,
  'ome-ngff-v0.1': omeNgffLegacy,
  'rgb-ome-tiff': rgbOmeTiff,
  'segmentations-ome-tiff': segmentationsOmeTiff,
  // Keys which enable backwards compatibility with old links.
  'linnarsson-2018': codeluppi2018,
  'visium-spatial-viewer': visiumSpatialViewer,
  'spatialdata-visium': visiumSpatialdata2023,
  'spatialdata-visium_io': visiumIoSpatialdata2023,
  'spatialdata-mcmicro_io': mcmicroIoSpatialdata2023,
  'spatialdata-aligned_visium_xenium': alignedVisiumXeniumSpatialdata,
  'spatialdata-visium_hd': visiumHdSpatialdata2025,
  'spatialdata-blobs': spatialdataBlobsConfig,
  'sdata-blobs-0_3': spatialdataBlobsFixtureConfig_0_3,
  'sdata-blobs-0_7': spatialdataBlobsFixtureConfig_0_7,
  gating: codeluppiGating,
  vanderbilt: spraggins2020,
  'dries-2019': eng2019,
  'lake-2023': lake2023,
  'kpmp-premiere': kpmpPremiere,
  'kpmp-aug-2025': kpmpAug2025,
  'hubmap-heart': hubmapHeart,
  'salcher-2022': salcher2022,
  'maynard-2021': maynard2021,
  'nakshatri-2024': nakshatri2024natureMedH5ad,
  empty: emptyConfig,

  // Annotation configs
  'annotations-demo-spraggins': annotationsDemoSpraggins,
  'annotations-demo-spraggins-data': annotationsDemoSpragginsData,
  'annotations-demo-neumann-data': annotationsDemoNeumannData,
  'annotations-demo-neumann-2': annotationsDemoNeumann2,
  'annotations-demo-lung3-data': annotationsDemoLung3Data,
  'annotations-demo-codeluppi': annotationsDemoCodeluppi,
  'annotations-demo-minerva-orion': annotationsMinervaOrionCrc04,

  'sdata-merfish': sdataMerfishConfig,
  'sdata-xenium_rep1_io': sdataXeniumConfig,

  // Multi-level coordination with spatialBeta view:
  'blin-2019-2': blinOop2019,
  'blin-2019-3': blinSideBySide2019,
  'codex-2023': codexOop2023,
  'visium-2023-image-only': visiumImageOop2023,
  'nifti-ct-abdomen': niftiCtAbdomen,
  'nifti-mni152': niftiMni152,
  'dicomweb-nlst-ct': dicomwebNlstCt,
  'dicom-nlst-ct': dicomNlstCt,
  'dicomweb-jpegls-ct': dicomwebJpegLsCt,
  'dicom-jpeg2000-mr': dicomJpeg2000Mr,
  'dicom-jpeg-lossless-ct': dicomJpegLosslessCt,
  'synthea-brain-mri': syntheaBrainMri,
  'synthea-brain-mri-comparison': syntheaBrainMriComparison,
  'visium-2023': visiumSpotsOop2023,
  'codeluppi-2018-2': codeluppiOop2018,
  'kpmp-2023': kpmp2023,
  'kpmp-2023-2': kpmpOop2023,
  'sdata-kpmp-2023': spatialDataKpmp2023,
  'exemplar-small': exemplarSmall2024,
  'exemplar-small-partial-init': exemplarSmallPartialInit,

  // TODO(spatialBeta): clean up
  'ims-algorithm-comparison': imsAlgorithmComparison,
  'neumann-2020-2': neumanOop2023,
  'neumann-2020-3': neumannAutoInit,
  'lightsheet-2023': lightsheetOop2023,
  'visium-2023-polygons': visiumPolygonsOop2023,
  'kpmp-auto-init': kpmpAutoInit2023,

  // 3D Maps
  'jain-2024': jainkidneyDecimated,
  'tian-2024': humanLiver,
  'sorger-2024': bloodVessel,
  'sorger-2024-2': bloodVesselNamed,
  'sorger-2024-3': sorgerBiggerNeighborhood,
  'sorger-2024-4': bloodVesselNeighborhood,
  'sorger-2024-5': cellNeighborhood,
  'kiemen-2024': threeMinimal,
  'anisotropic-volume': anisotropicVolume,
  'hakimian-2021': threeMinimalLight,
  'link-controller': linkControllerDemo,
  'link-controller-minimal': linkControllerMinimal,
  // Neuroglancer
  'melanoma-neuroglancer-segments': melanomaNeuroglancerSegments,
  'neuroglancer-merfish': neuroglancerMerfish,
  'neuroglancer-kidney-detailed': neuroglancerKidneyDetailed,
  'neuroglancer-sorger-mis': neuroglancerSorgerMis,
  'neuroglancer-skin': neuroglancerSkin,
  'neuroglancer-invasive': neuroglancerInvasive,
  'neuroglancer-mis-cell-only': neuroglancerMisCellOnly,
  'neuroglancer-interscellar': neuroglancerInterscellar,
  'neuroglancer-interscellar-detail': neuroglancerInterscellarDetail,
  'neuroglancer-macosko': neuroglancerMacosko,
  'neuroglancer-kiemen-tissue-classes': neuroglancerKiemenTissueClasses,
  'neuroglancer-cube': testCubeNeuroglancer,
  'neuroglancer-multiple-point-layers': neuroglancerTwoPointsLayers,
  'neuroglancer-mis-gzmb': neuroglancerMisGzmb,
  'neuroglancer-inv-gzmb': neuroglancerInvGzmb,
  'neuroglancer-washu-kidney': neuroglancerWashuKidney,
  'neuroglancer-washu-kidney-zarr': neuroglancerWashuKidneyZarr,
  'neuroglancer-kiemen-panin': neuroglancerKiemenPanin,
  'neuroglancer-metastatic': neuroglancerMetastatic,
  'neuroglancer-kiemen-detailed': neuroglancerKiemenTissueClassesDetailed,
  'neuroglancer-janelia-hela': neuroglancerJaneliaHela,
  // Spatial Accelerated
  's-a-lsp1': saLsp1,
  's-a-lsp2': saLsp2,
  's-a-lsp3': saLsp3,
  's-a-kingsnake': saKingsnake,
  's-a-gloria': saGloria,
  's-a-idr0062A': saIdr0062A,
  's-a-idr0101A': saIdr0101A,
  's-a-idr0048A': saIdr0048A,
  's-a-idr0048A-none': saIdr0048ANone,
  's-a-idr0048A-mean': saIdr0048AMean,
  's-a-idr0106': saIdr0106,
  's-a-idr0106-tiff': saIdr0106Tiff,
  's-a-brain-tiff': saBrainTiff,
  's-a-luca-tiff': saLucaTiff,
  's-a-washu-kidney-tiff': saWashuKidneyTiff,
  's-a-idr0048A-9846152': saIdr0048A9846152,
  's-a-hubmap-lymph-node-tiff': saHubmapLymphNodeTiff,
  's-a-idr0066': saIdr0066,
  's-a-idr0044A': saIdr0044A,
  's-a-hubmap-thymus-tiff': saHubmapThymusTiff,
  's-a-idr0157': saIdr0157,
  's-a-hubmap-spleen-tiff': saHubmapSpleenTiff,
  's-a-idr0062A-6001257': saIdr0062A6001257,
  ...saIdr0077Angles,
  's-a-hubmap-lymph-node-imc-tiff': saHubmapLymphNodeImcTiff,
  's-a-kiemen-he-tiff': saKiemenHeTiff,
  's-a-hubmap-sample16-20x-tiff': saHubmapSample1620xTiff,
  's-a-hubmap-sample16-5x-tiff': saHubmapSample165xTiff,
  ...saZebrahub,
  ...saScivis,
  's-a-random': saRandom,
  ...saFigures,
  // Nature Methods figures
  'figure-cite-seq': citeSeq,
  'figure-codex': codex,
  'figure-ims': ims,
  'figure-multimodal-ims': multimodalIms,
  'figure-multiome': multiome,
  'figure-osmfish': osmFish,
  'figure-visium': visium,

  // For documentation of coordination types:
  ...coordinationTypeConfigs,
};

// The list of configs shown by default on the development site
// (http://localhost:3000 or dev.vitessce.io).
// To adjust the list for the docs site, see docs/src/pages/_DemoList.js
export const publicConfigs = [
  'codeluppi-2018',
  'eng-2019',
  'wang-2018',
  'spraggins-2020',
  'satija-2020',
  'blin-2019',
  'rgb-ome-tiff',
  'segmentations-ome-tiff',
];

const exemplarSmallStores = {
  'exemplar-001.crop.cells.adata.zarr': createStoreFromMapContents(exemplarSmallCellsAdata),
  'exemplar-001.crop.image.ome.zarr': createStoreFromMapContents(exemplarSmallImageOmeZarr),
  'exemplar-001.crop.segmentations.ome.zarr': createStoreFromMapContents(exemplarSmallSegmentationsOmeZarr),
};

export const configStores = {
  'exemplar-small': exemplarSmallStores,
  'exemplar-small-partial-init': exemplarSmallStores,
  'sdata-blobs-0_3': {
    'blobs.sdata.zarr': createStoreFromMapContents(blobsCropSdata_0_3),
  },
  'sdata-blobs-0_7': {
    'blobs.sdata.zarr': createStoreFromMapContents(blobsCropSdata_0_7),
  },
};

export const configPages = {
  'lake-2023': lake2023component,
  'kpmp-premiere': kpmpPremiereComponent,
  'kpmp-aug-2025': kpmpAug2025Component,
  'hubmap-heart': hubmapHeartComponent,
};
