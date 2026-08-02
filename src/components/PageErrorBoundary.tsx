import React from 'react';

interface PageErrorBoundaryProps {
  children: React.ReactNode;
  message: string;
  retryLabel: string;
}

interface PageErrorBoundaryState {
  hasError: boolean;
}

export default class PageErrorBoundary extends React.Component<PageErrorBoundaryProps, PageErrorBoundaryState> {
  state: PageErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): PageErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Unable to render the requested page.', error, info);
    void import('@sentry/react').then((Sentry) => {
      Sentry.captureException(error, { contexts: { react: { componentStack: info.componentStack } } });
    }).catch(() => {});
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[400px] items-center justify-center">
          <div className="max-w-md rounded-[2rem] border border-app-border bg-app-card p-8 text-center shadow-xl">
            <p className="text-sm font-bold text-app-muted">{this.props.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 rounded-xl bg-blue-600 px-6 py-3 text-xs font-black text-white transition-colors hover:bg-blue-500"
            >
              {this.props.retryLabel}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
