import React from 'react';
import type { ReactNode } from 'react';

type ErrorBoundaryProps = { children?: ReactNode };

export default class ErrorBoundary
  extends React.Component<ErrorBoundaryProps, { hasError: boolean }> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    // Update state so the next render will show the fallback UI.
    return { hasError: true };
  }

  componentDidCatch() {
    // eslint-disable-next-line no-console
    console.log('Error rendering demo markdown description.');
  }

  render() {
    const { hasError } = this.state;
    if (hasError) {
      // Quietly error.
      return null;
    }
    const { children } = this.props;
    return children;
  }
}
