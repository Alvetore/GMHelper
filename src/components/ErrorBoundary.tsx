import React from 'react';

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

  private handleBackupDownload = () => {
    try {
      const backup = {
        exportedAt: new Date().toISOString(),
        templates: JSON.parse(localStorage.getItem('gmhelper_templates_v1') || '[]'),
        customRules: JSON.parse(localStorage.getItem('gmhelper_custom_rules_v1') || '[]'),
      };
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `gmhelper-backup-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  private handleResetStorage = () => {
    try {
      localStorage.removeItem('gmhelper_templates_v1');
      localStorage.removeItem('gmhelper_custom_rules_v1');
    } catch {
      // ignore
    }
    window.location.reload();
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
