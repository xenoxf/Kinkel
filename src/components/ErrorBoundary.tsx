import { Component, type ErrorInfo, type ReactNode } from "react";
import { logError } from "../debug/log";

interface Props {
  children: ReactNode;
  /** Nombre del ámbito que se está renderizando (para el log). */
  scope: string;
}

interface State {
  error: Error | null;
}

/**
 * Mantiene viva la app si un componente lanza en render: en lugar de una
 * pantalla en blanco se muestra el error y el stack, y queda registrado en
 * la consola con el prefijo `[kinkel]`.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    logError(this.props.scope, "render-crash", {
      message: error.message,
      stack: error.stack,
      componentStack: info.componentStack,
    });
  }

  private reset = () => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="crash" role="alert">
        <h1 className="crash-title">Algo salió mal en {this.props.scope}</h1>
        <p className="crash-msg">{error.message}</p>
        <pre className="crash-stack">{error.stack ?? ""}</pre>
        <div className="crash-actions">
          <button type="button" className="btn btn--primary" onClick={this.reset}>
            Reintentar
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              try {
                localStorage.clear();
              } catch {
                /* se ignora */
              }
              window.location.reload();
            }}
          >
            Reiniciar datos
          </button>
        </div>
      </div>
    );
  }
}
