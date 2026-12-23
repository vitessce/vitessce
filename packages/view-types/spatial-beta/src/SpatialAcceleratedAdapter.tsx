import React, { Suspense } from 'react';
import type { ComponentProps, Ref } from 'react';
import { ErrorBoundary } from './ErrorBoundary.js';

const LazySpatialAccelerated = React.lazy(async () => {
  const { SpatialWrapper } = await import('@vitessce/spatial-accelerated');
  return { default: SpatialWrapper };
});

export type SpatialAcceleratedAdapterProps = Omit<ComponentProps<typeof LazySpatialAccelerated>, 'ref'> & {
  ref?: Ref<HTMLDivElement>;
};

export function SpatialAcceleratedAdapter(props: SpatialAcceleratedAdapterProps) {
  const { ref, ...otherProps } = props;
  return (
    <div ref={ref} style={{ width: '100%', height: '100%' }}>
      <ErrorBoundary fallback={<div>3D spatial view is not available in this environment.</div>}>
        <Suspense fallback={<div>Loading...</div>}>
          <LazySpatialAccelerated {...otherProps} />
        </Suspense>
      </ErrorBoundary>
    </div>
  );
}
