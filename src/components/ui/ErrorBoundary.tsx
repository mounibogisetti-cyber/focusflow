import React from 'react';
import { RotateCcw } from 'lucide-react';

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
      message: error.message || 'An unexpected error occurred.',
    };
  }

  componentDidCatch(error: Error) {
    console.error('FocusFlow ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#FAF9FD] dark:bg-[#13111C] text-[#1E1B2E] dark:text-[#F4F2FA]">
          <div className="max-w-md w-full bg-white dark:bg-[#1C1928] rounded-2xl border border-[#EAE4F6] dark:border-[#2C2642] p-6 text-center space-y-4">
            <h1 className="font-display text-lg font-semibold">Something went wrong</h1>
            <p className="text-sm text-[#645E7A] dark:text-[#A49DBB] break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium text-white bg-[#6D4AFF] hover:bg-[#5935EB] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Reload FocusFlow
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
