import { Component, type ReactNode } from 'react';
export class ChunkBoundary extends Component<
  { message: string; retry: string; children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="error-message" role="alert">
        <p>{this.props.message}</p>
        <button
          className="button secondary"
          onClick={() => window.location.reload()}
        >
          {this.props.retry}
        </button>
      </div>
    ) : (
      this.props.children
    );
  }
}
