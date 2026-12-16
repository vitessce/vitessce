import React, { useState } from 'react';
import type { ChangeEvent } from 'react';
import { VERSIONED_CONFIG_SCHEMAS } from '@vitessce/schemas';

const viewConfigVersions = Object.keys(VERSIONED_CONFIG_SCHEMAS);
const defaultPrev = viewConfigVersions[viewConfigVersions.length - 2];
const defaultNext = viewConfigVersions[viewConfigVersions.length - 1];
const defaultRef = 'main';

function getCompareUrl(prevVersion: string, nextVersion: string) {
  return `https://observablehq.com/@keller-mark/vitessce-config-version-diff?ref=${defaultRef}&prev=${prevVersion}&next=${nextVersion}`;
}

export default function DiffViewConfigSchema() {
  const [prev, setPrev] = useState(defaultPrev);
  const [next, setNext] = useState(defaultNext);

  function handlePrevChange(event: ChangeEvent<HTMLSelectElement>) {
    setPrev(event.target.value);
  }

  function handleNextChange(event: ChangeEvent<HTMLSelectElement>) {
    setNext(event.target.value);
  }

  return (
    <p>
      Compare schema versions:&nbsp;
      <select onChange={handlePrevChange} value={prev}>
        {viewConfigVersions.slice(0, viewConfigVersions.length - 1).map(v => (
          <option value={v} key={v}>{v}</option>
        ))}
      </select> vs.&nbsp;
      <select onChange={handleNextChange} value={next}>
        {viewConfigVersions.slice(1).map(v => (
          <option value={v} key={v}>{v}</option>
        ))}
      </select>
      &nbsp;
      <a target="_blank" rel="noopener noreferrer" href={getCompareUrl(prev, next)}>Go</a>
    </p>
  );
}
