import { Component, type ReactNode } from 'react';
import { clearHistory, clearSession } from '../lib/storage';
import { Button } from './ui/Button';

interface Props {
  children: ReactNode;
}

/** Turns a render crash into a recoverable screen instead of a blank page. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;

    return (
      <main className="mx-auto max-w-3xl px-4 py-12" role="alert">
        <h1 className="text-2xl font-bold">Something went wrong</h1>
        <p className="mt-2 text-text-muted">
          Reload the page to try again. If it keeps happening, reset the saved data. That deletes
          your unfinished test and your test history in this browser.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Button onClick={() => window.location.reload()}>Reload</Button>
          <Button
            variant="secondary"
            onClick={() => {
              clearSession();
              clearHistory();
              window.location.reload();
            }}
          >
            Reset saved data
          </Button>
        </div>
      </main>
    );
  }
}
