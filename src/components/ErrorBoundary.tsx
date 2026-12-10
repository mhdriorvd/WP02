import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

/** Menangkap error render di bawahnya dan menampilkan pesan pengganti, bukan layar kosong. */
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
        <main className="flex min-h-screen items-center justify-center p-6">
          <div role="alert" className="w-full max-w-md text-center">
            <h1 className="text-2xl font-semibold">Terjadi kesalahan</h1>
            <p className="mt-3 text-sm leading-relaxed opacity-80">
              Halaman gagal ditampilkan. Muat ulang untuk mencoba lagi.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 min-h-12 rounded-full border border-current px-6 text-sm font-semibold"
            >
              Muat ulang
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
