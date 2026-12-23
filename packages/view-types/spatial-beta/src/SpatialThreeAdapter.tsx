import React, { Suspense } from 'react';
import type { ComponentProps, Ref } from 'react';
import { ErrorBoundary } from './ErrorBoundary.js';

const LazySpatialThree = React.lazy(async () => {
  const { SpatialWrapper } = await import('@vitessce/spatial-three');
  return { default: SpatialWrapper };
});

export type SpatialThreeAdapterProps = Omit<ComponentProps<typeof LazySpatialThree>, 'ref'> & {
  ref?: Ref<HTMLDivElement>;
};

export function SpatialThreeAdapter(props: SpatialThreeAdapterProps) {
  const { ref, ...otherProps } = props;
  return (
    <div ref={ref} style={{ width: '100%', height: '100%' }}>
      <ErrorBoundary fallback={<div>3D spatial view is not available in this environment.</div>}>
        <Suspense fallback={<div>Loading...</div>}>
          <LazySpatialThree {...otherProps} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
