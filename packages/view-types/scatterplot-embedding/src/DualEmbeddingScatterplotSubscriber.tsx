import React, { useMemo } from 'react';
import {
  useCoordination,
  useCoordinationScopes,
} from '@vitessce/vit-s';
import { ViewType, COMPONENT_COORDINATION_TYPES } from '@vitessce/constants-internal';
import { EmbeddingScatterplotSubscriber } from './EmbeddingScatterplotSubscriber.js';

/**
 * A subscriber component for a pair of embedding scatterplots.
 * This dual implementation
 * interprets a user specification of a pair of CoordinationType.SAMPLE_SET_FILTER
 * coordination types to stratify of the data.
 * @param props.uuid The unique identifier for this component.
 * @param props.theme The current theme name.
 * @param props.coordinationScopes The mapping from coordination types to coordination
 * scopes.
 * @param props.removeGridComponent The callback function to pass to TitleInfo,
 * to call when the component has been removed from the grid.
 * @param props.title An override value for the component title.
 * @param props.averageFillDensity Override the average fill density calculation
 * when using dynamic opacity mode.
 */
export function DualEmbeddingScatterplotSubscriber(props: { uuid: number; theme: string; coordinationScopes: Record<string, unknown>; removeGridComponent: ((...args: unknown[]) => unknown); title: string; averageFillDensity: number; }) {
  const {
    uuid,
    coordinationScopes: coordinationScopesRaw,
  } = props;

  const coordinationScopes = useCoordinationScopes(coordinationScopesRaw);

  // Get "props" from the coordination space.
  const [{
    embeddingType,
    sampleSetSelection,
  }] = useCoordination(COMPONENT_COORDINATION_TYPES[ViewType.DUAL_SCATTERPLOT], coordinationScopes);

  const isCaseCtrl = Array.isArray(sampleSetSelection) && sampleSetSelection.length === 2;

  const caseSampleSetSelection = useMemo(() => (
    sampleSetSelection?.[0]
      ? [sampleSetSelection[0]]
      : null
  ), [sampleSetSelection]);
  const ctrlSampleSetSelection = useMemo(() => (
    sampleSetSelection?.[1]
      ? [sampleSetSelection[1]]
      : null
  ), [sampleSetSelection]);

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'row' }}>
      <div style={{ width: isCaseCtrl ? '50%' : '100%', display: 'flex', flexDirection: 'column' }}>
        <EmbeddingScatterplotSubscriber
          {...props}
          uuid={`${uuid}-case`}
          viewUid={uuid}
          title={(isCaseCtrl
            ? `Scatterplot (${embeddingType}), ${caseSampleSetSelection?.[0]?.at(-1)}`
            : null
          )}
          sampleSetSelection={caseSampleSetSelection}
        />
      </div>
      {isCaseCtrl ? (
        <div style={{ width: '50%', display: 'flex', flexDirection: 'column' }}>
          <EmbeddingScatterplotSubscriber
            {...props}
            uuid={`${uuid}-ctrl`}
            viewUid={uuid}
            title={`Scatterplot (${embeddingType}), ${ctrlSampleSetSelection?.[0]?.at(-1)}`}
            sampleSetSelection={ctrlSampleSetSelection}
          />
        </div>
      ) : null}
    </div>
  );
}
