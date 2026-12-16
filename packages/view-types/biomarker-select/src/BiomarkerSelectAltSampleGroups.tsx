import React, { useMemo } from 'react';
import type { ChangeEvent } from 'react';
import type { KgStratification } from '@vitessce/types';
import { Grid, NativeSelect } from '@vitessce/styles';
import { isEqual } from 'lodash-es';

type RhsOption = {
  name: string;
  path: string[];
  sampleSets: string[][];
  stratificationId: string;
};

type LhsOption = {
  name: string;
  path: string[];
  rhsOptions: RhsOption[];
};

export function BiomarkerSelectAltSampleGroups(props: {
  setSampleSetFilter: (sampleSetFilter: string[][] | null) => void;
  setSampleSetSelection: (sampleSetSelection: string[][] | null) => void;
  sampleSetSelection: string[][] | null;
  stratifications: KgStratification[] | null;
}) {
  const {
    setSampleSetFilter,
    setSampleSetSelection,
    sampleSetSelection,

    stratifications,
  } = props;

  const sampleSetOptions = stratifications?.filter(s => s.stratificationType === 'sampleSet');
  const hasSampleSetOptions = sampleSetOptions && sampleSetOptions.length > 0;

  const lhsOptions = useMemo(() => {
    if (sampleSetOptions) {
      const result: LhsOption[] = [];
      const withDuplicates = sampleSetOptions.flatMap(o => o.sampleSets ?? []);
      withDuplicates.forEach((setPath) => {
        if (!result.find(r => isEqual(r.path, setPath))) {
          const rhsOptionsForLhs: RhsOption[] = [];
          sampleSetOptions.forEach((o) => {
            const pathPair = o.sampleSets;
            if (!pathPair) {
              return;
            }
            if (isEqual(pathPair[0], setPath)) {
              const otherPath = pathPair[1];
              rhsOptionsForLhs.push({
                name: `${otherPath[0]}: ${otherPath[1]}`,
                path: otherPath,
                sampleSets: pathPair,
                stratificationId: o.stratificationId,
              });
            } else if (isEqual(pathPair[1], setPath)) {
              const otherPath = pathPair[0];
              rhsOptionsForLhs.push({
                name: `${otherPath[0]}: ${otherPath[1]}`,
                path: otherPath,
                // Reverse the order.
                sampleSets: [pathPair[1], pathPair[0]],
                stratificationId: o.stratificationId,
              });
            }
          });

          result.push({
            name: `${setPath[0]}: ${setPath[1]}`,
            path: setPath,
            rhsOptions: rhsOptionsForLhs,
          });
        }
      });
      return result;
    }
    return [];
  }, [sampleSetOptions]);

  // The selected groups are derived from the sampleSetSelection coordination value
  // (rather than stored in local state), so that the dropdowns reflect selections
  // that originate elsewhere (e.g., from URL params upon initial page load).
  const lhsSelectedGroup = useMemo(() => {
    const lhsPath = sampleSetSelection?.[0];
    return lhsOptions.find(o => isEqual(o.path, lhsPath))?.name ?? null;
  }, [lhsOptions, sampleSetSelection]);

  const rhsOptions = useMemo(() => {
    if (sampleSetOptions && lhsOptions && lhsSelectedGroup) {
      const lhsOption = lhsOptions.find(o => o.name === lhsSelectedGroup);
      return lhsOption ? lhsOption.rhsOptions : [];
    }
    return [];
  }, [sampleSetOptions, lhsOptions, lhsSelectedGroup]);

  const rhsSelectedGroup = useMemo(() => {
    const rhsPath = sampleSetSelection?.[1];
    return rhsOptions.find(o => isEqual(o.path, rhsPath))?.name ?? null;
  }, [rhsOptions, sampleSetSelection]);

  function handleFirstGroupChange(event: ChangeEvent<HTMLSelectElement>) {
    // Update the sampleSetFilter and sampleSetSelection.
    if (event.target.value === '__all__') {
      setSampleSetFilter(null);
      setSampleSetSelection(null);
    } else {
      const lhsOption = lhsOptions.find(o => o.name === event.target.value);
      if (lhsOption) {
        setSampleSetFilter([lhsOption.path]);
        setSampleSetSelection([lhsOption.path]);
      }
    }
  }

  function handleSecondGroupChange(event: ChangeEvent<HTMLSelectElement>) {
    // Update the sampleSetFilter and sampleSetSelection.
    if (event.target.value === '__none__') {
      const lhsOption = lhsOptions.find(o => o.name === lhsSelectedGroup);
      if (lhsOption) {
        setSampleSetFilter([lhsOption.path]);
        setSampleSetSelection([lhsOption.path]);
      }
    } else {
      const rhsOption = rhsOptions.find(o => o.name === event.target.value);
      if (rhsOption) {
        setSampleSetFilter(rhsOption.sampleSets);
        setSampleSetSelection(rhsOption.sampleSets);
      }
    }
  }

  return (
    <>
      <Grid container size={12}>
        <Grid container size={4}>
          <span style={{ lineHeight: '50px' }}>In group:&nbsp;</span>
        </Grid>
        <Grid container size={8}>
          <NativeSelect
            onChange={handleFirstGroupChange}
            value={lhsSelectedGroup ?? '__all__'}
            variant="standard"
            sx={{ width: '100%' }}
          >
            <option value="__all__">All</option>
            {hasSampleSetOptions ? (
              <>
                {lhsOptions.map(o => (
                  <option key={o.name} value={o.name}>{o.name}</option>
                ))}
              </>
            ) : null}
          </NativeSelect>
        </Grid>
      </Grid>
      <Grid container size={12}>
        <Grid container size={4}>
          <span style={{ lineHeight: '50px' }}>Compare to:&nbsp;</span>
        </Grid>
        <Grid container size={8}>
          <NativeSelect
            onChange={handleSecondGroupChange}
            value={rhsSelectedGroup ?? '__none__'}
            variant="standard"
            sx={{ width: '100%' }}
          >
            <option value="__none__">None</option>
            {hasSampleSetOptions ? (
              <>
                {rhsOptions.map(o => (
                  <option key={o.stratificationId} value={o.name}>{o.name}</option>
                ))}
              </>
            ) : null}
          </NativeSelect>
        </Grid>
      </Grid>
    </>
  );
}
