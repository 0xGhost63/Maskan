import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error.message || 'Unexpected error' };
  }

  render() {
    if (this.state.hasError) {
      let parsedError: { error?: string; operationType?: string; path?: string } | null = null;
      try {
        parsedError = JSON.parse(this.state.message) as {
          error?: string;
          operationType?: string;
          path?: string;
        };
      } catch {
        parsedError = null;
      }

      return (
        <div className="mx-auto my-12 max-w-xl rounded-xl border border-rose-200 bg-rose-500/10 p-6 text-foreground">
          <div className="flex items-center gap-2 text-rose-700">
            <AlertTriangle className="h-5 w-5" />
            <h2 className="text-base font-semibold">Application / Permission Error</h2>
          </div>
          <p className="mt-2 text-sm text-foreground/90">
            {parsedError?.error ?? this.state.message}
          </p>
          {parsedError?.path && (
            <div className="mt-2 rounded bg-card/90 p-2.5 text-xs font-mono text-muted-foreground ring-1 ring-rose-200">
              Operation: {parsedError.operationType} · Path: {parsedError.path}
            </div>
          )}
          <button
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-4 inline-flex items-center gap-2 rounded-lg bg-primary px-3.5 py-2 text-xs font-medium text-primary-foreground hover:bg-primary/90"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Recover View
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
