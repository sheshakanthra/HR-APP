import { Component } from "react";
import type { ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { Button, EmptyState } from "./ui";

/** Keeps one page's crash from blanking the whole app. Give it a key to reset it. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <EmptyState
        isPage
        icon={TriangleAlert}
        title="This page stopped working"
        action={<Button onClick={() => window.location.reload()}>Reload the page</Button>}
      >
        Your data is safe. Reloading usually fixes it.
      </EmptyState>
    );
  }
}
