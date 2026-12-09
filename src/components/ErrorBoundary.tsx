import React from 'react';
import { RefreshCw } from 'lucide-react';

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
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col justify-between bg-[#F7F5F0] p-6 text-[#0B0B0B] sm:p-10">
          <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between border-b border-[#D6D2C7] pb-4">
            <span className="font-logo text-lg tracking-[-0.04em]">SARAN K</span>
            <span className="font-mono-tabular text-xs text-[#D9381E]">Recovery Mode</span>
          </div>

          <div className="mx-auto flex w-full max-w-md flex-col items-start gap-4 py-16">
            <p className="font-mono-tabular text-xs text-[#55524C]">Interface Error</p>
            <h1 className="font-heading text-2xl font-bold tracking-tight">
              Unable to render portfolio view
            </h1>
            <p className="text-sm leading-relaxed text-[#55524C]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-2 inline-flex items-center gap-2 rounded-full bg-[#0B0B0B] px-6 py-2.5 text-xs font-semibold text-[#F7F5F0] transition-transform hover:scale-[1.02]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Reload Page
            </button>
          </div>

          <div className="mx-auto w-full max-w-[1440px] border-t border-[#D6D2C7] pt-4 font-mono-tabular text-xs text-[#55524C]">
            Saran K Studio Archive
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
