import { Component } from "react";

// Last line of defence: if a page throws while rendering, show a message instead of a blank screen.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error("Page crashed:", error);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="container text-center py-5">
        <h1 className="h3 fw-bold">Something went wrong</h1>
        <p className="text-muted">The page could not be displayed. Please try again.</p>
        <a className="btn btn-primary" href="/">Back to home</a>
      </div>
    );
  }
}
