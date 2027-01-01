// src/components/ErrorBoundary.tsx
import { Component, ErrorInfo, ReactNode } from 'react';
// [CANVI]: Importem el nostre nou logger
import { logAppError } from '../utils/errorHandler';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // [CANVI]: Substituïm el console.error estàndard per l'adaptador centralitzat
    logAppError(error, errorInfo, 'ErrorBoundary (React Tree Crash)');
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-clar text-cacau dark:bg-cacau-dark dark:text-clar p-4">
          <div className="max-w-md w-full bg-white dark:bg-cacau rounded-[1.75rem] p-8 text-center">
            <h2 className="font-display font-black text-2xl leading-tight mb-4 tracking-tight">
              Vaja! Alguna cosa ha fallat.
            </h2>
            <p className="mb-6 leading-relaxed">
              L'aplicació ha trobat un error inesperat. No pateixis, les teves dades al servidor estan segures.
            </p>
            
            {import.meta.env.DEV && this.state.error && (
              <pre className="bg-cacau-dark p-4 rounded-2xl text-xs text-left overflow-auto mb-6 max-h-40 text-rose-300 font-mono">
                {this.state.error.toString()}
              </pre>
            )}

            <button
              onClick={this.handleReload}
              className="w-full h-14 px-6 rounded-full bg-cacau text-clar hover:bg-cacau-dark dark:bg-clar dark:text-cacau dark:hover:bg-white font-bold transition-colors"
            >
              Recarregar l'aplicació
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;