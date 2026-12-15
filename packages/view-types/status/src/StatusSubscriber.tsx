import React from 'react';
import {
  TitleInfo, useCoordination, useWarning,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import { ViewType, COMPONENT_COORDINATION_TYPES, ViewHelpMapping } from '@vitessce/constants-internal';
import Status from './Status.js';

/**
 * A subscriber component for the status component,
 * which renders hovered cell/gene/molecule information
 * as well as schema validation and data loading errors.
 * @param props.theme The current theme name.
 * @param props.coordinationScopes The mapping from coordination types to coordination
 * scopes.
 * @param props.removeGridComponent The callback function to pass to TitleInfo,
 * to call when the component has been removed from the grid.
 * @param props.title The component title.
 */
export function StatusSubscriber(props: { theme: string; coordinationScopes: Record<string, unknown>; removeGridComponent: ((...args: unknown[]) => unknown); title: string; }) {
  const {
    coordinationScopes: coordinationScopesRaw,
    closeButtonVisible,
    removeGridComponent,
    theme,
    title = 'Status',
    helpText = ViewHelpMapping.STATUS,
    helpViewTypes,
  } = props;

  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);

  // Get "props" from the coordination space.
  const [{
    obsHighlight: cellHighlight,
    featureHighlight: geneHighlight,
    moleculeHighlight,
  }] = useCoordination(COMPONENT_COORDINATION_TYPES[ViewType.STATUS], coordinationScopes);

  const warn = useWarning();

  const infos = [
    ...(cellHighlight
      ? [`Hovered cell ${cellHighlight}`]
      : []
    ),
    ...(geneHighlight
      ? [`Hovered gene ${geneHighlight}`]
      : []
    ),
    ...(moleculeHighlight
      ? [`Hovered gene ${moleculeHighlight}`]
      : []
    ),
  ];
  const info = infos.join('; ');

  return (
    <TitleInfo
      title={title}
      theme={theme}
      closeButtonVisible={closeButtonVisible}
      removeGridComponent={removeGridComponent}
      isScroll
      isReady
      helpText={helpText}
      helpViewTypes={helpViewTypes}
      viewType={ViewType.STATUS}
    >
      <Status warn={warn} info={info} />
    </TitleInfo>
  );
}
