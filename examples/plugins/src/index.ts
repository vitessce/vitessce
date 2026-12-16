// Lets TypeScript name the loader parameter type in the emitted declarations.
import type { LoaderParams } from '@vitessce/types';
import { pluginViewType, pluginViewTypeProps } from './plugins/plugin-view-type.js';
import { pluginCoordinationType, pluginCoordinationTypeProps } from './plugins/plugin-coordination-type.js';
import { pluginFileType, pluginFileTypeProps } from './plugins/plugin-file-type.js';
import { pluginImageView, pluginImageViewProps } from './plugins/plugin-image-view.js';
import { pluginHelpView, pluginHelpViewProps } from './plugins/plugin-help-view.js';

export const configsWithPlugins = {
  'plugin-view-type': pluginViewType,
  'plugin-coordination-type': pluginCoordinationType,
  'plugin-file-type': pluginFileType,
  'plugin-image-view': pluginImageView,
  'plugin-help-view': pluginHelpView,
};

/** The plugin props to pass to <Vitessce/> for each example config. */
export const pluginProps: Record<string, Record<string, unknown[]>> = {
  'plugin-view-type': pluginViewTypeProps,
  'plugin-coordination-type': pluginCoordinationTypeProps,
  'plugin-file-type': pluginFileTypeProps,
  'plugin-image-view': pluginImageViewProps,
  'plugin-help-view': pluginHelpViewProps,
};
