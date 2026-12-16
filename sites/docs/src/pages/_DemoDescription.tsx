import React, { Suspense, lazy, useMemo } from 'react';
import registry from '@generated/registry';

function DemoDescription(props: { demo: string }) {
  const { demo } = props;

  // Try to get the Description component from the markdown file in
  // the docs/demos/ directory (if one exists).
  // Registry entries are [loader, modulePath, moduleId].
  // Adapted from https://github.com/facebook/docusaurus/blob/cf97662/packages/docusaurus/src/client/exports/ComponentCreator.tsx#L56
  const Description = useMemo(() => {
    const entry = Object.values(registry || {})
      .find(c => c[1] === `@site/docs/demos/${demo}.md`);
    return entry ? lazy(entry[0]) : null;
  }, [demo]);

  return Description ? (
    <Suspense fallback={null}>
      <Description />
    </Suspense>
  ) : null;
}

export default DemoDescription;
