import React, { useMemo } from 'react';
import {
  TitleInfo,
  useReady,
  useCoordination, useLoaders,
  useDescription, useImageData,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import type { ViewProps } from '@vitessce/vit-s';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import Description from './Description.js';
import type { ImageLayerMetadata } from './Description.js';

/** The image data of the legacy raster loaders, such as raster.json and image.ome-zarr. */
type LegacyImageData = {
  image?: {
    loaders?: { metadata: { format?: () => Record<string, string | number> } }[];
    meta?: { name: string }[];
  } | null;
};

type DescriptionSubscriberProps = ViewProps & {
  description?: string;
  descriptionType?: string;
  title?: string;
  closeButtonVisible?: boolean;
  helpText?: string;
};

/**
 * A subscriber component for a text description component.
 * Also renders a table containing image metadata.
 * @param props.coordinationScopes The mapping from coordination types to coordination
 * scopes.
 * @param props.removeGridComponent The callback function to pass to TitleInfo,
 * to call when the component has been removed from the grid.
 * @param props.title The component title.
 */
export function DescriptionSubscriber(props: DescriptionSubscriberProps) {
  const {
    coordinationScopes: coordinationScopesRaw,
    description: descriptionOverride,
    descriptionType,
    removeGridComponent,
    title = 'Description',
    closeButtonVisible,
    helpText = ViewHelpMapping.DESCRIPTION,
    helpViewTypes,
  } = props;

  const loaders = useLoaders();
  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);

  // Get "props" from the coordination space.
  const [{
    dataset,
    spatialImageLayer: rasterLayers,
  }] = useCoordination(COMPONENT_COORDINATION_TYPES[ViewType.DESCRIPTION], coordinationScopes);

  // Get data from loaders using the data hooks.
  const [description] = useDescription(loaders, dataset);
  const [imageData, imageStatus, , imageError] = useImageData(
    loaders, dataset, false, {}, {},
    {}, // TODO: which properties to match on. Revisit after #830.
  );
  const errors = [
    imageError,
  ];
  // This view reads the image data of the legacy raster loaders.
  const { image } = (imageData ?? {}) as LegacyImageData;
  const { loaders: imageLayerLoaders = [], meta: imageLayerMeta = [] } = image || {};

  const isReady = useReady([imageStatus]);

  const metadata = useMemo(() => {
    const result = new Map<string, ImageLayerMetadata>();
    if (rasterLayers && rasterLayers.length > 0 && imageLayerMeta && imageLayerLoaders) {
      rasterLayers.forEach((layer) => {
        if (imageLayerMeta[layer.index]) {
          // Want to ensure that layer index is a string.
          const { format } = imageLayerLoaders[layer.index].metadata;
          result.set(`${layer.index}`, {
            name: imageLayerMeta[layer.index].name,
            metadata: format && format(),
          });
        }
      });
    }
    return result;
  }, [rasterLayers, imageLayerMeta, imageLayerLoaders]);

  return (
    <TitleInfo
      title={title}
      closeButtonVisible={closeButtonVisible}
      removeGridComponent={removeGridComponent}
      isScroll
      isReady={isReady}
      helpText={helpText}
      errors={errors}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.DESCRIPTION}
    >
      <Description
        description={descriptionOverride || description}
        descriptionType={descriptionType}
        metadata={metadata}
      />
    </TitleInfo>
  );
}
