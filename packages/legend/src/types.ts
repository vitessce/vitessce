import type { ImageWrapper } from '@vitessce/image-utils';

export type SetPath = string[];
export type ObsSetColorEntry = { path: SetPath; color: number[] };
export type FeatureColorEntry = { name: string; color: number[] };
// Strings other than the reserved values are interpreted as feature names.
export type FeatureAggregationStrategy = 'first' | 'last' | 'sum' | 'mean' | 'difference' | number | string | null;
export type ObsColorEncoding = 'geneSelection' | 'cellSetSelection' | 'spatialChannelColor'
  | 'spatialLayerColor' | 'random' | 'randomByFeature' | string;

export interface PointLayerCoordinationValues {
  spatialLayerVisible: boolean;
  obsColorEncoding: ObsColorEncoding;
  obsType: string;
  featureType: string;
  featureValueType: string;
  featureSelection: string[];
  featureFilterMode: null | 'featureSelection';
  featureColor: FeatureColorEntry[];
  featureValueColormap: string;
  featureValueColormapRange: [number, number];
  spatialLayerColor: number[];
  legendVisible: boolean;
}

export interface PointLayerSetters {
  setFeatureValueColormapRange?: (range: [number, number]) => void;
}

export interface SpotLayerCoordinationValues extends PointLayerCoordinationValues {
  featureAggregationStrategy: FeatureAggregationStrategy;
  obsSetSelection: SetPath[];
  obsSetColor: ObsSetColorEntry[];
}

export type SpotLayerSetters = PointLayerSetters;

export interface SegmentationLayerCoordinationValues {
  spatialLayerVisible: boolean;
}

export interface SegmentationChannelCoordinationValues {
  spatialChannelVisible: boolean;
  spatialChannelColor: number[];
  obsColorEncoding: ObsColorEncoding;
  featureValueColormap: string;
  featureValueColormapRange: [number, number];
  obsType: string;
  featureType: string;
  featureValueType: string;
  featureSelection: string[];
  featureAggregationStrategy: FeatureAggregationStrategy;
  legendVisible: boolean;
  obsSetSelection: SetPath[];
  obsSetColor: ObsSetColorEntry[];
}

export interface SegmentationChannelSetters {
  setFeatureValueColormapRange?: (range: [number, number]) => void;
}

export interface FeatureLabelsData {
  featureLabelsMap?: Map<string, string>;
}

export type ThemeType = 'light' | 'dark' | 'light2';

// The extent of a feature without values (e.g., all NaN) is [undefined, undefined].
export type Extent = [number, number] | [undefined, undefined]
  | ([number, number] | [undefined, undefined])[] | null;


export interface ImageLayerData {
  image?: {
    instance?: ImageWrapper;
  };
}

export interface ImageLayerCoordinationValues {
  spatialLayerVisible: boolean;
  photometricInterpretation: string;
  spatialChannelLabelsVisible: boolean;
  spatialChannelLabelsOrientation: 'horizontal' | 'vertical';
  spatialChannelLabelSize: number;
  spatialLayerColormap: string | null;
}

export interface ImageChannelCoordinationValues {
  spatialTargetC: number | string;
  spatialChannelVisible: boolean;
  spatialChannelColor: number[];
}
