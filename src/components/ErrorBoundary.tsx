import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (import.meta.env.DEV) {
      console.error('Unhandled render error:', error, info.componentStack);
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="min-h-screen bg-[#F5F5EB] text-[#1A1F25] flex items-center justify-center p-6">
          <div
            role="alert"
            className="w-full max-w-md rounded-3xl bg-white border border-[#D8DAC8] p-8 text-center shadow-[0_18px_48px_rgba(26,31,37,0.1)]"
          >
            <h1 className="font-display font-extrabold text-2xl text-[#1A1F25]">
              Something went wrong
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-[#47524C]">
              An unexpected error prevented the page from rendering. Reload to restore the view.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 inline-flex items-center justify-center rounded-full bg-[#BFF16A] hover:bg-[#ACE44E] text-[#1A1F25] font-display font-bold text-sm px-6 min-h-[48px] transition-colors"
            >
              Reload Page
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
