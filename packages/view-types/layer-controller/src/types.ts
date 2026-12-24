import type { CoordinationValueOf } from '@vitessce/schemas';
import type { ImageLoader } from '@vitessce/spatial-utils';

/** A layer of the spatialImageLayer coordination value. */
export type ImageLayer = NonNullable<CoordinationValueOf<'spatialImageLayer'>>[number];

/** A channel of an image layer. */
export type ImageChannel = ImageLayer['channels'][number];

/** An image loader of the legacy raster loaders, with its channel names. */
export type LayerLoader = ImageLoader & { channels: string[] };

/** The view state to set when the "Re-Center" button or a 3D resolution is clicked. */
export type LayerViewState = {
  target: number[];
  zoom: number;
  rotationX: number | null;
  rotationOrbit: number | null;
  orbitAxis?: string | null;
};

/** Called after the image layer has loaded its data. */
export type LayerCallback = (() => void) | null;

/** A change of one property of a channel. */
export type ChannelPropertyChange =
  | [property: 'selection', value: Record<string, number>]
  | [property: 'slider', value: number[]]
  | [property: 'color', value: number[]]
  | [property: 'visible', value: boolean];

/** The props of RasterChannelController and BitmaskChannelController. */
export type ChannelControllerProps = {
  dimName: string;
  visibility?: boolean;
  selectionIndex: number;
  slider?: number[];
  color?: number[];
  channels: ImageChannel[];
  channelId: number;
  domainType: ImageLayer['domainType'];
  loader: LayerLoader;
  theme: string;
  channelOptions: string[];
  colormapOn: boolean;
  handlePropertyChange: (...change: ChannelPropertyChange) => void;
  handleChannelRemove: () => void;
  handleIQRUpdate: () => void;
  isLoading?: boolean;
  use3d?: boolean;
  channelsSortOrder: string;
};
