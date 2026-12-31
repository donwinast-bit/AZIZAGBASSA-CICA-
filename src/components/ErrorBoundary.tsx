import React from 'react';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      errorMessage: error.message || 'Une erreur inattendue est survenue.',
    };
  }

  componentDidCatch(error: Error): void {
    console.error('AZIZAGBASSA ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBF9F5] text-[#1B1917] flex items-center justify-center p-6">
          <div className="max-w-md w-full border border-[#E2DBD0] bg-white p-8 space-y-5">
            <p className="text-xs uppercase tracking-[0.18em] text-[#7C5826]">
              AZIZAGBASSA
            </p>
            <h1 className="font-serif text-3xl font-semibold text-[#1B1917]">
              Interruption momentanée
            </h1>
            <p className="text-sm leading-relaxed text-[#5C564E]">
              L’application a rencontré un problème lors du chargement des données. Veuillez
              recharger la page pour retrouver l’espace du groupe.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 bg-[#8F0C12] text-white text-sm font-medium hover:bg-[#6B080D] transition-colors cursor-pointer"
            >
              Recharger la page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
