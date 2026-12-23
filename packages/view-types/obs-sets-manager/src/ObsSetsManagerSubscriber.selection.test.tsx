import React from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
import { handleImportJSON, setObsSelection } from '@vitessce/sets-utils';
import type {
  SetColor, SetsTree, SetsTreeNodeLeaf,
} from '@vitessce/types';
import { ObsSetsManagerSubscriber } from './ObsSetsManagerSubscriber.js';
import SetsManager from './SetsManager.js';

type CoordinationValues = {
  dataset: string;
  obsType: string;
  additionalObsSets: SetsTree | null;
  obsSetSelection: string[][] | null;
  obsSetColor: SetColor[] | null;
  obsSetExpansion: string[][] | null;
  obsColorEncoding?: string;
  sampleType?: string;
  sampleSetSelection?: string[][] | null;
};

const state = vi.hoisted(() => ({
  values: {} as CoordinationValues,
  setters: {} as Record<string, (value: unknown) => void>,
  sampleSets: null as SetsTree | null,
  sampleEdges: null as Map<string, string> | null,
}));
vi.mock('@vitessce/vit-s', () => ({
  useCoordination: () => [state.values, state.setters],
  useLoaders: () => ({}),
  useSetWarning: () => () => undefined,
  TitleInfo: ({ children }: { children: ReactNode }) => children,
  useUrls: () => [],
  useReady: () => true,
  useObsSetsData: () => [{ obsIndex: [], obsSets: null }, 'success', [], null],
  useSampleSetsData: () => [{ sampleSets: state.sampleSets }, 'success', [], null],
  useSampleEdgesData: () => [{ sampleEdges: state.sampleEdges }, 'success', [], null],
  useCoordinationScopes: (scopes: unknown) => scopes,
}));
vi.mock('./SetsManager.js', () => ({ default: vi.fn(() => null) }));

const viewProps: ComponentProps<typeof ObsSetsManagerSubscriber> = {
  uuid: 'obs-sets',
  coordinationScopes: {},
  coordinationScopesBy: {},
  theme: 'light',
  removeGridComponent: null,
  viewTypes: undefined,
  fileTypes: undefined,
  coordinationTypes: undefined,
  stores: undefined,
  areAnnotationsEditable: undefined,
  helpViewTypes: undefined,
};

function reset(values: Partial<CoordinationValues> = {}) {
  state.values = {
    dataset: 'A',
    obsType: 'cell',
    additionalObsSets: null,
    obsSetSelection: [],
    obsSetColor: [],
    obsSetExpansion: [],
    ...values,
  };
  state.sampleSets = null;
  state.sampleEdges = null;
  state.setters = Object.fromEntries([
    'AdditionalObsSets', 'ObsSetSelection', 'ObsSetColor', 'ObsSetExpansion', 'ObsColorEncoding',
  ].map(name => [`set${name}`, (value: unknown) => {
    state.values = { ...state.values, [name[0].toLowerCase() + name.slice(1)]: value };
  }]));
}

function getAdditionalObsSets() {
  const { additionalObsSets } = state.values;
  if (!additionalObsSets) throw new Error('No additionalObsSets');
  return additionalObsSets;
}

// The latest props that the subscriber passed to SetsManager.
function lastManagerProps() {
  const call = vi.mocked(SetsManager).mock.lastCall;
  if (!call) throw new Error('SetsManager was not rendered');
  return call[0];
}

function select(ids: string[]) {
  setObsSelection(ids, state.values.additionalObsSets, state.values.obsSetColor,
    state.setters.setObsSetSelection, state.setters.setAdditionalObsSets,
    state.setters.setObsSetColor, state.setters.setObsColorEncoding);
}

describe('selection updates in the sets manager', () => {
  it('does not traverse previous selections when a new lasso selection is added', () => {
    reset();
    select(Array.from({ length: 65536 }, (_, i) => `cell-${i}`));
    const previousSet = getAdditionalObsSets().tree[0].children[0].set;
    if (!previousSet) throw new Error('No previous set');
    const firstMember = previousSet[0];
    const readMember = vi.fn(() => firstMember);
    Object.defineProperty(previousSet, '0', { get: readMember });
    const { rerender } = render(<ObsSetsManagerSubscriber {...viewProps} />);
    readMember.mockClear();

    select(['cell-1', 'cell-3']);
    rerender(<ObsSetsManagerSubscriber {...viewProps} />);

    expect(lastManagerProps().setSelection).toEqual([['My Selections', 'Selection 2']]);
    expect(lastManagerProps().additionalSets?.tree[0].children[1].set)
      .toEqual([['cell-1', null], ['cell-3', null]]);
    // Only names and set sizes are needed to display the manager. Reading old
    // members here revalidates/copies the entire selection history before paint.
    expect(readMember).not.toHaveBeenCalled();
  });

  it('accepts legacy JSON through the import boundary and still rejects malformed imports', () => {
    reset();
    render(<ObsSetsManagerSubscriber {...viewProps} />);
    const imported = handleImportJSON(JSON.stringify({
      version: '0.1.2',
      tree: [{ name: 'Imported', children: [{ name: 'Group', set: ['cell-1'] }] }],
    }), 'obs', 'light');
    lastManagerProps().onImportTree(imported);
    expect(getAdditionalObsSets().tree[0].children[0].set).toEqual([['cell-1', null]]);
    expect(() => handleImportJSON(JSON.stringify({
      version: '0.1.3',
      tree: [{ name: 'Invalid', children: [{ name: 'Group', set: [[123, null]] }] }],
    }), 'obs', 'light')).toThrow('Tree validation failed');
  });

  it('keeps one color per set when a hierarchy is imported', () => {
    const existingColor = { path: ['Existing'], color: [1, 2, 3] };
    reset({ obsSetColor: [existingColor] });
    render(<ObsSetsManagerSubscriber {...viewProps} />);
    lastManagerProps().onImportTree({
      version: '0.1.3',
      tree: [{ name: 'Imported', children: [{ name: 'Group', set: [['cell-1', null]] }] }],
    });
    expect(state.values.obsSetColor?.map(({ path }) => path))
      .toEqual([['Existing'], ['Imported'], ['Imported', 'Group']]);
  });
});

const leaf = (name: string): SetsTreeNodeLeaf => ({ name, set: [[`${name}-cell`, null]] });

// Render the subscriber and return the latest props it passed to SetsManager.
function managerProps() {
  render(<ObsSetsManagerSubscriber {...viewProps} />);
  return lastManagerProps();
}

describe('tree callbacks of the sets manager', () => {
  function resetWithHierarchy(values: Partial<CoordinationValues> = {}) {
    reset({
      additionalObsSets: {
        version: '0.1.3',
        datatype: 'obs',
        tree: [
          { name: 'H', children: [leaf('A'), leaf('B'), leaf('C')] },
          { name: 'G', children: [leaf('D')] },
        ],
      },
      ...values,
    });
  }
  const childNames = (name: string) => getAdditionalObsSets().tree
    .find(n => n.name === name)?.children.map(c => c.name);

  it('adds or removes only the clicked path when a set is checked or unchecked', () => {
    resetWithHierarchy({ obsSetSelection: [['H', 'A']], obsColorEncoding: 'geneSelection' });
    managerProps().onCheckNode(['H', 'B'], true);
    expect(state.values.obsSetSelection).toEqual([['H', 'A'], ['H', 'B']]);
    expect(state.values.obsColorEncoding).toEqual('cellSetSelection');
    managerProps().onCheckNode(['H', 'A'], false);
    expect(state.values.obsSetSelection).toEqual([['H', 'B']]);
  });

  it('keeps a set shown as checked through its checked parent when it is unchecked', () => {
    // Same as with rc-tree: only the clicked path is removed from the selection.
    resetWithHierarchy({ obsSetSelection: [['H']] });
    managerProps().onCheckNode(['H', 'A'], false);
    expect(state.values.obsSetSelection).toEqual([['H']]);
  });

  it('checks or unchecks all sets of a hierarchy, keeping other hierarchies', () => {
    resetWithHierarchy({ obsSetSelection: [['G', 'D'], ['H', 'A']] });
    managerProps().onCheckGroup(['H'], true);
    expect(state.values.obsSetSelection).toEqual([['G', 'D'], ['H', 'A'], ['H', 'B'], ['H', 'C']]);
    managerProps().onCheckGroup(['H'], false);
    expect(state.values.obsSetSelection).toEqual([['G', 'D']]);
  });

  it('adds the path of an expanded item, and removes a collapsed item with its descendants', () => {
    resetWithHierarchy();
    managerProps().onExpandNode([], 'G', true);
    managerProps().onExpandNode([], 'H', true);
    expect(state.values.obsSetExpansion).toEqual([['G'], ['H']]);
    managerProps().onExpandNode([], 'H___A', true);
    expect(state.values.obsSetExpansion).toEqual([['G'], ['H'], ['H', 'A']]);
    // The expanded descendant (H, A) would otherwise keep H expanded.
    managerProps().onExpandNode([], 'H', false);
    expect(state.values.obsSetExpansion).toEqual([['G']]);
  });

  it('reorders sets within the same parent', () => {
    // Drop A before C (index 2): position -1 + 2.
    resetWithHierarchy();
    managerProps().onDropNode('H___C', 'H___A', 1, true);
    expect(childNames('H')).toEqual(['B', 'A', 'C']);
    // Drop A after C (index 2): position 1 + 2.
    resetWithHierarchy();
    managerProps().onDropNode('H___C', 'H___A', 3, true);
    expect(childNames('H')).toEqual(['B', 'C', 'A']);
    // Drop C before A (index 0).
    resetWithHierarchy();
    managerProps().onDropNode('H___A', 'H___C', -1, true);
    expect(childNames('H')).toEqual(['C', 'A', 'B']);
  });

  it('moves a set into another hierarchy and selects it', () => {
    resetWithHierarchy();
    managerProps().onDropNode('G', 'H___B', 1, false);
    expect(childNames('H')).toEqual(['A', 'C']);
    expect(childNames('G')).toEqual(['D', 'B']);
    expect(state.values.obsSetSelection).toEqual([['G', 'B']]);
  });

  it('renames, deletes, and imports hierarchies when the dataset has no obs sets', () => {
    // Without obs sets data, these coordination values are not initialized.
    resetWithHierarchy({ obsSetSelection: null, obsSetColor: null, obsSetExpansion: null });
    managerProps().onNodeSetName(['G'], 'F');
    expect(getAdditionalObsSets().tree.map(n => n.name)).toEqual(['H', 'F']);
    managerProps().onNodeRemove(['F']);
    expect(getAdditionalObsSets().tree.map(n => n.name)).toEqual(['H']);
    reset({ obsSetColor: null });
    managerProps().onImportTree({
      version: '0.1.3',
      tree: [{ name: 'Imported', children: [leaf('A')] }],
    });
    expect(getAdditionalObsSets().tree.map(n => n.name)).toEqual(['Imported']);
    expect(state.values.obsSetColor?.map(({ path }) => path))
      .toEqual([['Imported'], ['Imported', 'A']]);
  });

  it('does not drop a set between level zero nodes', () => {
    resetWithHierarchy();
    managerProps().onDropNode('G', 'H___B', 0, true);
    expect(childNames('H')).toEqual(['A', 'B', 'C']);
  });
});

describe('sample set filtering of set sizes', () => {
  it('does not filter set sizes when no sample sets are selected', () => {
    reset();
    render(<ObsSetsManagerSubscriber {...viewProps} />);
    expect(lastManagerProps().includedObsIds).toBeNull();
    expect(lastManagerProps().isFilteredBySampleSets).toBe(false);
  });

  it('only counts observations from samples in the selected sample sets', () => {
    reset();
    state.sampleSets = {
      version: '0.1.3',
      datatype: 'sample',
      tree: [{
        name: 'Disease',
        children: [
          { name: 'AKI', set: [['s1', null]] },
          { name: 'Healthy', set: [['s2', null]] },
        ],
      }],
    };
    state.sampleEdges = new Map([['cell-1', 's1'], ['cell-2', 's2'], ['cell-3', 's1']]);
    state.values = { ...state.values, sampleType: 'sample', sampleSetSelection: [['Disease', 'AKI']] };
    render(<ObsSetsManagerSubscriber {...viewProps} />);
    expect(lastManagerProps().includedObsIds).toEqual(new Set(['cell-1', 'cell-3']));
    expect(lastManagerProps().isFilteredBySampleSets).toBe(true);
  });
});
