import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { clearDevServiceWorkersAndCaches, isDynamicImportError } from '../utils/lazyWithRetry';

interface State {
  hasError: boolean;
  message: string;
  isModuleLoadError: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '', isModuleLoadError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    const isModuleLoadError = isDynamicImportError(error);
    if (isModuleLoadError) {
      return {
        hasError: true,
        isModuleLoadError: true,
        message:
          'A workspace module could not finish downloading or an updated version is ready. Reload to refresh your workspace.',
      };
    }

    let readable = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(error.message);
      if (parsed && typeof parsed.error === 'string') {
        readable = `Cloud operation (${parsed.operationType} on ${parsed.path ?? 'database'}) failed: ${parsed.error}`;
      }
    } catch {
      // Plain error message
    }
    return { hasError: true, message: readable, isModuleLoadError: false };
  }

  componentDidCatch(error: Error) {
    console.error('Application ErrorBoundary caught:', error);
  }

  private handleReload = async () => {
    try {
      await clearDevServiceWorkersAndCaches();
    } catch {
      // Ignore cleanup errors
    }
    this.setState({ hasError: false, message: '', isModuleLoadError: false });
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#0B1F3B] thdr-blueprint-grid flex items-center justify-center p-6 text-white">
        <div className="max-w-lg w-full thdr-surface-card p-6 space-y-4">
          <div className="flex items-center gap-3 text-white">
            <AlertTriangle className="h-6 w-6 shrink-0 text-[#4DA3FF]" />
            <h1 className="font-display-thdr text-lg font-bold text-white">
              {this.state.isModuleLoadError ? 'Workspace Refresh Needed' : 'Something went wrong'}
            </h1>
          </div>
          <p className="text-sm text-[#E6E6E6] leading-relaxed break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={() => void this.handleReload()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] thdr-btn-electric text-sm font-semibold cursor-pointer"
          >
            <RotateCcw className="h-4 w-4" />
            Reload Workspace
          </button>
        </div>
      </div>
    );
  }
}
