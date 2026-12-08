import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, ErrorBoundaryState> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Произошла непредвиденная ошибка приложения.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-screen bg-[#091320] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-lg bg-[#0B1523] border border-rose-500/50 p-6 space-y-4 shadow-2xl">
            <h1 className="text-lg font-bold text-rose-300">Сбой диспетчерского терминала</h1>
            <p className="text-xs text-slate-300 leading-relaxed break-words">
              Возникла ошибка при работе с облачными данными или симуляцией. Попробуйте обновить экран.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-sm"
            >
              Перезагрузить приложение
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
