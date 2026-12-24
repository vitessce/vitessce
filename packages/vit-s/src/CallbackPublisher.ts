import { useEffect } from 'react';
import { log } from '@vitessce/globals';
import { useViewConfigStoreApi, useLoaders, useWarning } from './state/hooks.js';
import type { Loaders } from './vitessce-grid-utils.js';
import type { ViewConfig } from './view-config-types.js';

/** A schema that throws for an invalid view config, such as a Zod schema. */
type ConfigSchema = { parse: (viewConfig: unknown) => unknown };

function validateViewConfig(viewConfig: ViewConfig, pluginSpecificConfigSchema: ConfigSchema) {
  // Need the try-catch here since Zustand will actually
  // just catch and ignore errors in its subscription callbacks.
  try {
    pluginSpecificConfigSchema.parse(viewConfig);
  } catch (e) {
    log.error(e);
  }
  // Do nothing if successful.
}

/**
 * This is a dummy component which handles
 * publishing new view configs and loaders to
 * the provided callbacks on changes.
 * @param props.onConfigChange A callback function
 * to execute on each change of the Vitessce view config.
 * @param props.onLoaderChange A callback function
 * to execute on each change of the loaders object.
 * @param props.validateOnConfigChange Whether to validate
 * against the view config schema when publishing changes.
 */
export default function CallbackPublisher(props: {
  onWarn?: (warning: string) => void;
  onConfigChange?: (viewConfig: ViewConfig) => void;
  onLoaderChange?: (loaders: Loaders) => void;
  validateOnConfigChange: boolean;
  pluginSpecificConfigSchema: ConfigSchema;
}) {
  const {
    onWarn,
    onConfigChange,
    onLoaderChange,
    validateOnConfigChange,
    pluginSpecificConfigSchema,
  } = props;

  const warning = useWarning();
  const loaders = useLoaders();

  const viewConfigStoreApi = useViewConfigStoreApi();

  // View config updates are often-occurring, so
  // we want to use the "transient update" approach
  // to subscribe to view config changes.
  // Reference: https://github.com/react-spring/zustand#transient-updates-for-often-occuring-state-changes
  useEffect(() => viewConfigStoreApi.subscribe(
    // The function to specify which part of the store
    // we want to subscribe to.
    state => state.viewConfig,
    // The function to run on each publish.
    (viewConfig) => {
      if (validateOnConfigChange && viewConfig) {
        validateViewConfig(viewConfig, pluginSpecificConfigSchema);
      }
      if (onConfigChange && viewConfig) {
        onConfigChange(viewConfig);
      }
    },
    // TODO: here, should we specify the "shallow" equality function?
  ), [onConfigChange, validateOnConfigChange, viewConfigStoreApi, pluginSpecificConfigSchema]);

  // Emit updates to the warning message.
  useEffect(() => {
    if (onWarn && warning) {
      onWarn(warning);
    }
  }, [warning, onWarn]);

  // Emit updates to the loaders.
  useEffect(() => {
    if (onLoaderChange && loaders) {
      onLoaderChange(loaders);
    }
  }, [loaders, onLoaderChange]);

  // Render nothing.
  return null;
}
