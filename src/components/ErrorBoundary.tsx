import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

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
      message: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('MELORA ErrorBoundary caught error:', error, info);
  }

  handleReload = (): void => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-full bg-[#08080a] text-[#f5f5f7] flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-3xl bg-[#111115] border border-white/[0.08] p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-white/[0.06] flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6 text-[#e4e4e7]" />
            </div>
            <h1 className="font-display text-xl font-bold tracking-tight">
              Something went wrong
            </h1>
            <p className="text-sm text-[#9898a2] break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="px-5 py-2.5 rounded-xl bg-[#f5f5f7] text-[#08080a] text-sm font-semibold hover:bg-white transition-colors inline-flex items-center gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              Reload MELORA
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
