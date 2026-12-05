'use client';

import { Component, type ErrorInfo, type ReactNode } from 'react';

export interface ErrorFallbackProps {
  readonly error: Error;
  /** Renders the children again (after a transient failure). */
  readonly reset: () => void;
}

export interface ErrorBoundaryProps {
  readonly children: ReactNode;
  readonly fallback: (props: ErrorFallbackProps) => ReactNode;
  /** Reports the error (logging); the fallback is shown either way. */
  readonly onError?: ((error: Error, info: ErrorInfo) => void) | undefined;
  /** Clears the error when it changes (e.g. another widget type). */
  readonly resetKey?: unknown;
}

interface ErrorBoundaryState {
  readonly error: Error | null;
}

/**
 * Contains a render error to its subtree: the rest of the page keeps
 * working and the fallback offers a retry.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  override componentDidCatch(error: Error, info: ErrorInfo) {
    this.props.onError?.(error, info);
  }

  override componentDidUpdate(previous: ErrorBoundaryProps) {
    if (this.state.error && previous.resetKey !== this.props.resetKey)
      this.reset();
  }

  private readonly reset = () => {
    this.setState({ error: null });
  };

  override render() {
    const { error } = this.state;
    return error
      ? this.props.fallback({ error, reset: this.reset })
      : this.props.children;
  }
}
