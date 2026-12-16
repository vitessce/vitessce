import React, { useCallback } from 'react';
import type { ChangeEvent } from 'react';
import { Grid, NativeSelect } from '@vitessce/styles';

type SingleCellSetSelectorProps = {
  multiObsSetSelection: string[][];
  singleObsSetSelection: string[] | undefined;
  setSingleObsSetSelection: (selection: string[][] | null) => void;
};

function pathToKey(pathArr: string[]) {
  return pathArr.join('___');
}

function keyToPath(keyStr: string) {
  return keyStr.split('___');
}

export default function SingleCellSetSelector(props: SingleCellSetSelectorProps) {
  const {
    multiObsSetSelection,
    singleObsSetSelection,
    setSingleObsSetSelection,
  } = props;

  const handleChange = useCallback((event: ChangeEvent<HTMLSelectElement>) => {
    if (event.target.value === '__none__') {
      setSingleObsSetSelection(null);
    } else {
      const nextPath = keyToPath(event.target.value);
      setSingleObsSetSelection([
        nextPath,
      ]);
    }
  }, []);

  const hasMultiOptions = (
    Array.isArray(multiObsSetSelection)
    && multiObsSetSelection.length > 0
  );

  return (
    <Grid container size={12}>
      <NativeSelect
        onChange={handleChange}
        value={singleObsSetSelection ? pathToKey(singleObsSetSelection) : '__none__'}
        variant="standard"
        sx={{ width: '100%' }}
      >
        <option value="__none__">None</option>
        {hasMultiOptions ? (
          <>
            {multiObsSetSelection.map(o => (
              <option value={pathToKey(o)}>{o.at(-1)}</option>
            ))}
          </>
        ) : null}
      </NativeSelect>
    </Grid>
  );
}
