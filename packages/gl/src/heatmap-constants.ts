import type { SamplerProps } from '@luma.gl/core'; // eslint-disable-line import/no-extraneous-dependencies
import type { Color } from '@deck.gl/core'; // eslint-disable-line import/no-extraneous-dependencies
import type { Theme } from '@vitessce/utils';

// Image texture dimensions
export const TILE_SIZE = 4096;
// Reshaped data texture dimensions
export const DATA_TEXTURE_SIZE = 4096;
export const MIN_ROW_AGG = 1;
export const MAX_ROW_AGG = 16;

export const COLOR_BAR_SIZE = 20;
export const AXIS_LABEL_TEXT_SIZE = 11;
export const AXIS_TITLE_TEXT_SIZE = 15;
export const AXIS_MIN_SIZE = 12;
export const AXIS_MAX_SIZE = 120;
export const AXIS_MARGIN = 3;
export const AXIS_PADDING = 10;
export const THEME_TO_TEXT_COLOR: Record<Theme, Color> = {
  dark: [224, 224, 224],
  light: [64, 64, 64],
  light2: [64, 64, 64],
};
export const AXIS_FONT_FAMILY = "-apple-system, 'Helvetica Neue', Arial, sans-serif";

// luma.gl sampler props.
export const PIXELATED_TEXTURE_PARAMETERS: SamplerProps = {
  // Nearest for integer data to prevent interpolation.
  minFilter: 'nearest',
  magFilter: 'nearest',
  mipmapFilter: 'none',
  // Clamp to edge to remove tile artifacts.
  addressModeU: 'clamp-to-edge',
  addressModeV: 'clamp-to-edge',
};
