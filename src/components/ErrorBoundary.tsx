import React from 'react';
import { downloadBackup } from '../utils/backup';
import { resetStorage } from '../utils/storage';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Непредвиденная ошибка интерфейса',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('[GMHelper ErrorBoundary]', error, info.componentStack);
  }

  private handleBackupDownload = async () => {
    try {
      await downloadBackup();
    } catch (error) {
      this.setState({ errorMessage: error instanceof Error ? error.message : 'Не удалось сохранить копию.' });
    }
  };

  private handleResetStorage = () => {
    if (!window.confirm('Удалить все шаблоны и пользовательские блоки? Сначала скачайте резервную копию.')) return;
    try {
      resetStorage();
      window.location.reload();
    } catch {
      this.setState({ errorMessage: 'Не удалось сбросить данные.' });
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="error-boundary-screen">
        <div className="error-boundary-card">
          <div className="error-boundary-d20">1</div>
          <h2>Критический провал при отображении ширмы</h2>
          <p>
            Произошла неожиданная ошибка. Ваши шаблоны в памяти браузера не удалены — вы можете
            перезагрузить страницу или скачать резервную копию.
          </p>
          <pre className="error-boundary-code">{this.state.errorMessage}</pre>
          <div className="error-boundary-actions">
            <button
              type="button"
              className="btn-primary"
              onClick={() => window.location.reload()}
            >
              Перезагрузить приложение
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={this.handleBackupDownload}
            >
              Скачать бэкап (JSON)
            </button>
            <button
              type="button"
              className="btn-ghost error-danger-btn"
              onClick={this.handleResetStorage}
            >
              Сбросить данные
            </button>
          </div>
        </div>
      </div>
    );
  }
}
