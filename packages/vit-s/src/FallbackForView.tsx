import React from 'react';
import type { FallbackProps } from 'react-error-boundary';
import { getDebugMode } from '@vitessce/globals';

// TODO: Improve styling - perhaps style similar to ./TitleInfo.js
// TODO: Display different info depending on the type of error

// Reference: https://github.com/bvaughn/react-error-boundary?tab=readme-ov-file#errorboundary-with-fallbackcomponent-prop
export function FallbackForView(props: FallbackProps) {
  const {
    error,
    // Call resetErrorBoundary() to reset the error boundary and retry the render.
    // resetErrorBoundary,
  } = props;

  return (
    <div>
      <p>A view-level error occurred.</p>
      {getDebugMode() ? (
        <pre style={{ color: 'red' }}>{error instanceof Error ? error.message : String(error)}</pre>
      ) : null}
    </div>
  );
}
