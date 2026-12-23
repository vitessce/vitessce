/* eslint-disable max-len */
import { getNextScope } from '@vitessce/utils';
import { CoordinationType } from '@vitessce/constants-internal';
import type { CoordinationScopes, CoordinationScopesBy, CoordinationSpace } from '@vitessce/types';
import {
  asCoordinationScopes,
  asCoordinationScopesBy,
  asObject,
  scopeKey,
  toScopeArray,
} from './coordination-utils.js';

/**
 * Get the name of the metaCoordinationScopes coordination scope
 * for a particular non-meta coordination scope, after accounting for
 * meta-coordination.
 * @param coordinationScopes The coordinationScopes for a view.
 * @param coordinationSpace The coordinationSpace for a config.
 * @param parameter The parameter for which to get the metaScope.
 * @returns The metaCoordinationScopes coordination scope name.
 */
export function getMetaScope(
  coordinationScopes: CoordinationScopes, coordinationSpace: CoordinationSpace | undefined, parameter: string,
): string | undefined {
  let latestMetaScope: string | undefined;
  // Check if there is a matching meta-scope.
  if (coordinationSpace) {
    // Determine if there is a meta-scope that would take precedence.
    const metaScopes = coordinationScopes[CoordinationType.META_COORDINATION_SCOPES];
    const metaSpace = coordinationSpace[CoordinationType.META_COORDINATION_SCOPES];
    if (metaScopes && metaSpace) {
      // The view.coordinationScopes.metaCoordinationScopes might be an array or a string.
      // Convert to an array.
      const metaScopesArr = Array.isArray(metaScopes) ? metaScopes : [metaScopes];
      metaScopesArr.forEach((metaScope) => {
        // Merge the original coordinationScopes with the matching meta-coordinationScopes
        // from the coordinationSpace.
        if (asObject(metaSpace[metaScope])[parameter]) {
          latestMetaScope = metaScope;
        }
      });
    }
  }
  return latestMetaScope;
}

/**
 * Get the name of the metaCoordinationScopesBy coordination scope
 * for a particular non-meta coordination scope, after accounting for
 * meta-coordination.
 * @param coordinationScopes The coordinationScopes for a view.
 * @param coordinationSpace The coordinationSpace for a config.
 * @param byParameter The byParameter for which to get the metaScope.
 * @param parameter The parameter for which to get the metaScope.
 * @param byScope The byScope for the byParameter in which to look for the metaScope.
 * @returns The metaCoordinationScopesBy coordination scope name.
 */
export function getMetaScopeBy(
  coordinationScopes: CoordinationScopes,
  coordinationSpace: CoordinationSpace | undefined,
  byParameter: string,
  parameter: string,
  byScope: string,
): string | undefined {
  let latestMetaScope: string | undefined;
  // Check if there is a matching meta-scope.
  if (coordinationSpace) {
    // Determine if there is a meta-scope that would take precedence.
    const metaScopesBy = coordinationScopes[CoordinationType.META_COORDINATION_SCOPES_BY];
    const metaSpaceBy = coordinationSpace[CoordinationType.META_COORDINATION_SCOPES_BY];
    if (metaSpaceBy && metaScopesBy) {
      // The view.coordinationScopes.metaCoordinationScopes might be an array or a string.
      // Convert to an array.
      const metaScopesArr = Array.isArray(metaScopesBy) ? metaScopesBy : [metaScopesBy];
      metaScopesArr.forEach((metaScope) => {
        // Merge the original coordinationScopesBy with the matching meta-coordinationScopesBy
        // from the coordinationSpace.
        if (asCoordinationScopesBy(metaSpaceBy[metaScope])[byParameter]?.[parameter]?.[byScope]) {
          latestMetaScope = metaScope;
        }
      });
    }
  }
  return latestMetaScope;
}

/**
 * The image channel scopes of an image layer: in the metaCoordinationScopesBy scope
 * when channels are per-layer, otherwise in the metaCoordinationScopes scope.
 */
function getPrevChannels(
  coordinationSpace: CoordinationSpace,
  channelMetaScopeBy: string | undefined,
  channelMetaScope: string | undefined,
  layerScope: string,
): string[] {
  if (channelMetaScopeBy) {
    const metaScopesBy = asCoordinationScopesBy(
      coordinationSpace[CoordinationType.META_COORDINATION_SCOPES_BY]?.[channelMetaScopeBy],
    );
    return toScopeArray(
      metaScopesBy[CoordinationType.IMAGE_LAYER]?.[CoordinationType.IMAGE_CHANNEL]?.[layerScope],
    );
  }
  const metaScopes = asCoordinationScopes(
    coordinationSpace[CoordinationType.META_COORDINATION_SCOPES]?.[scopeKey(channelMetaScope)],
  );
  return toScopeArray(metaScopes[CoordinationType.IMAGE_CHANNEL]);
}

/**
 * The metaCoordinationScopesBy scope with new per-layer image channel scopes for a layer.
 */
function withLayerChannels(
  metaScopesBy: CoordinationScopesBy, layerScope: string, channels: string[],
): CoordinationScopesBy {
  return {
    ...metaScopesBy,
    [CoordinationType.IMAGE_LAYER]: {
      ...metaScopesBy[CoordinationType.IMAGE_LAYER],
      [CoordinationType.IMAGE_CHANNEL]: {
        ...metaScopesBy[CoordinationType.IMAGE_LAYER]?.[CoordinationType.IMAGE_CHANNEL],
        [layerScope]: channels,
      },
    },
  };
}

export function removeImageChannelInMetaCoordinationScopesHelper(
  coordinationScopesRaw: CoordinationScopes,
  layerScope: string,
  channelScope: string,
  coordinationSpace: CoordinationSpace,
): CoordinationSpace {
  const metaCoordinationScopes = coordinationSpace[CoordinationType.META_COORDINATION_SCOPES];
  const metaCoordinationScopesBy = coordinationSpace[CoordinationType.META_COORDINATION_SCOPES_BY];

  let newMetaCoordinationScopes = metaCoordinationScopes;
  let newMetaCoordinationScopesBy = metaCoordinationScopesBy;

  // const layerMetaScope = getMetaScope(coordinationScopesRaw, coordinationSpace, CoordinationType.IMAGE_LAYER);
  const channelMetaScopeBy = getMetaScopeBy(
    coordinationScopesRaw,
    coordinationSpace,
    CoordinationType.IMAGE_LAYER,
    CoordinationType.IMAGE_CHANNEL,
    layerScope,
  );
  // Only used in fallback case.
  const channelMetaScope = getMetaScope(coordinationScopesRaw, coordinationSpace, CoordinationType.IMAGE_CHANNEL);

  const prevChannels = getPrevChannels(
    coordinationSpace, channelMetaScopeBy, channelMetaScope, layerScope,
  );

  const nextChannels = prevChannels.filter(channel => channel !== channelScope);

  if (channelMetaScopeBy) {
    newMetaCoordinationScopesBy = {
      ...metaCoordinationScopesBy,
      [channelMetaScopeBy]: withLayerChannels(
        asCoordinationScopesBy(metaCoordinationScopesBy?.[channelMetaScopeBy]),
        layerScope,
        nextChannels,
      ),
    };
  } else {
    newMetaCoordinationScopes = {
      ...metaCoordinationScopes,
      [scopeKey(channelMetaScope)]: {
        ...asObject(metaCoordinationScopes?.[scopeKey(channelMetaScope)]),
        [CoordinationType.IMAGE_CHANNEL]: nextChannels,
      },
    };
  }

  return {
    ...coordinationSpace,
    [CoordinationType.META_COORDINATION_SCOPES]: newMetaCoordinationScopes,
    [CoordinationType.META_COORDINATION_SCOPES_BY]: newMetaCoordinationScopesBy,
  };
}

export function addImageChannelInMetaCoordinationScopesHelper(
  coordinationScopesRaw: CoordinationScopes,
  layerScope: string,
  coordinationSpace: CoordinationSpace,
): CoordinationSpace {
  const metaCoordinationScopes = coordinationSpace[CoordinationType.META_COORDINATION_SCOPES];
  const metaCoordinationScopesBy = coordinationSpace[CoordinationType.META_COORDINATION_SCOPES_BY];

  let newMetaCoordinationScopes = metaCoordinationScopes;
  let newMetaCoordinationScopesBy = metaCoordinationScopesBy;

  // const layerMetaScope = getMetaScope(coordinationScopesRaw, coordinationSpace, CoordinationType.IMAGE_LAYER);
  const channelMetaScopeBy = getMetaScopeBy(
    coordinationScopesRaw,
    coordinationSpace,
    CoordinationType.IMAGE_LAYER,
    CoordinationType.IMAGE_CHANNEL,
    layerScope,
  );

  // Only used in fallback case.
  const channelMetaScope = getMetaScope(coordinationScopesRaw, coordinationSpace, CoordinationType.IMAGE_CHANNEL);

  const prevChannels = getPrevChannels(
    coordinationSpace, channelMetaScopeBy, channelMetaScope, layerScope,
  );

  const allPrevChannelScopes = Object.keys(coordinationSpace[CoordinationType.IMAGE_CHANNEL] || {});
  const nextChannelScope = getNextScope(allPrevChannelScopes);
  const nextChannels = [...prevChannels, nextChannelScope];

  // Create scope for new channel in coordination space (with dummy initial value). Also,
  // - Create scopes for channel's spatialTargetC, color, window, and opacity (with initial values).
  // - map channelScope to spatialTargetC, color, window, and opacity in metaCoordinationScopesBy.

  let newCoordinationSpace = coordinationSpace;

  const nextTargetCScope = getNextScope(Object.keys(coordinationSpace[CoordinationType.SPATIAL_TARGET_C] || {}));
  const nextColorScope = getNextScope(Object.keys(coordinationSpace[CoordinationType.SPATIAL_CHANNEL_COLOR] || {}));
  const nextWindowScope = getNextScope(Object.keys(coordinationSpace[CoordinationType.SPATIAL_CHANNEL_WINDOW] || {}));
  const nextVisibleScope = getNextScope(Object.keys(coordinationSpace[CoordinationType.SPATIAL_CHANNEL_VISIBLE] || {}));
  const nextOpacityScope = getNextScope(Object.keys(coordinationSpace[CoordinationType.SPATIAL_CHANNEL_OPACITY] || {}));
  const nextMaxResolutionScope = getNextScope(Object.keys(coordinationSpace[CoordinationType.SPATIAL_MAX_RESOLUTION] || {}));

  newCoordinationSpace = {
    ...coordinationSpace,
    [CoordinationType.IMAGE_CHANNEL]: {
      ...coordinationSpace[CoordinationType.IMAGE_CHANNEL],
      [nextChannelScope]: '__dummy__',
    },
    [CoordinationType.SPATIAL_TARGET_C]: {
      ...coordinationSpace[CoordinationType.SPATIAL_TARGET_C],
      [nextTargetCScope]: 0, // TODO: Use the default values for each coordination type.
    },
    [CoordinationType.SPATIAL_CHANNEL_COLOR]: {
      ...coordinationSpace[CoordinationType.SPATIAL_CHANNEL_COLOR],
      [nextColorScope]: [255, 255, 255],
    },
    [CoordinationType.SPATIAL_CHANNEL_WINDOW]: {
      ...coordinationSpace[CoordinationType.SPATIAL_CHANNEL_WINDOW],
      [nextWindowScope]: [0, 255],
    },
    [CoordinationType.SPATIAL_CHANNEL_VISIBLE]: {
      ...coordinationSpace[CoordinationType.SPATIAL_CHANNEL_VISIBLE],
      [nextVisibleScope]: true,
    },
    [CoordinationType.SPATIAL_CHANNEL_OPACITY]: {
      ...coordinationSpace[CoordinationType.SPATIAL_CHANNEL_OPACITY],
      [nextOpacityScope]: 1,
    },
    [CoordinationType.SPATIAL_MAX_RESOLUTION]: {
      ...coordinationSpace[CoordinationType.SPATIAL_MAX_RESOLUTION],
      [nextMaxResolutionScope]: 1,
    },
  };

  // The scopes of the new channel's coordination types.
  const newChannelScopes: Record<string, string> = {
    [CoordinationType.SPATIAL_TARGET_C]: nextTargetCScope,
    [CoordinationType.SPATIAL_CHANNEL_COLOR]: nextColorScope,
    [CoordinationType.SPATIAL_CHANNEL_WINDOW]: nextWindowScope,
    [CoordinationType.SPATIAL_CHANNEL_VISIBLE]: nextVisibleScope,
    [CoordinationType.SPATIAL_CHANNEL_OPACITY]: nextOpacityScope,
    [CoordinationType.SPATIAL_MAX_RESOLUTION]: nextMaxResolutionScope,
  };
  const withChannelScopes = (metaScopesBy: CoordinationScopesBy): CoordinationScopesBy => ({
    ...metaScopesBy,
    [CoordinationType.IMAGE_CHANNEL]: {
      ...metaScopesBy[CoordinationType.IMAGE_CHANNEL],
      ...Object.fromEntries(Object.entries(newChannelScopes).map(([coordinationType, scope]) => ([
        coordinationType,
        {
          ...metaScopesBy[CoordinationType.IMAGE_CHANNEL]?.[coordinationType],
          [nextChannelScope]: scope,
        },
      ]))),
    },
  });

  if (channelMetaScopeBy) {
    // Per-layer channels case.
    newMetaCoordinationScopesBy = {
      ...metaCoordinationScopesBy,
      [channelMetaScopeBy]: withChannelScopes(withLayerChannels(
        asCoordinationScopesBy(metaCoordinationScopesBy?.[channelMetaScopeBy]),
        layerScope,
        nextChannels,
      )),
    };
  } else {
    // Fallback case.
    const metaScopeKey = scopeKey(channelMetaScope);
    newMetaCoordinationScopes = {
      ...metaCoordinationScopes,
      [metaScopeKey]: {
        ...asObject(metaCoordinationScopes?.[metaScopeKey]),
        [CoordinationType.IMAGE_CHANNEL]: nextChannels,
      },
    };
    newMetaCoordinationScopesBy = {
      ...metaCoordinationScopesBy,
      [metaScopeKey]: withChannelScopes(
        asCoordinationScopesBy(metaCoordinationScopesBy?.[metaScopeKey]),
      ),
    };
  }

  return {
    ...newCoordinationSpace,
    [CoordinationType.META_COORDINATION_SCOPES]: newMetaCoordinationScopes,
    [CoordinationType.META_COORDINATION_SCOPES_BY]: newMetaCoordinationScopesBy,
  };
}
