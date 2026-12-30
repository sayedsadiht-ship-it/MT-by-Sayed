import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = 'Something went wrong. Please reload and try again.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        message = 'Could not complete cloud sync right now. Please check your connection or sign in again.';
      }
    } catch {
      if (error?.message) {
        message = error.message.slice(0, 180);
      }
    }
    return { hasError: true, message };
  }

  componentDidCatch(error: Error) {
    console.error('Application error:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#f4f7f5] p-6 text-[#17221d]">
          <div className="w-full max-w-md rounded-[18px] border border-[#dce5df] bg-white p-6 shadow-sm">
            <h1 className="text-[19px] font-bold text-[#173f35]">My Money Tracker</h1>
            <p className="mt-2 text-[14px] leading-relaxed text-[#52645a]">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full rounded-[11px] bg-[#198754] px-4 py-3 text-[14px] font-bold text-white hover:opacity-95"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
