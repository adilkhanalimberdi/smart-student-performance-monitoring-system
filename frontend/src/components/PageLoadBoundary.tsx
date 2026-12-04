import React from 'react';
import { Btn } from './ui';

/**
 * Catches a page that fails to load or render, so the frame stays and the user can reload. The usual cause is a page
 * whose code file is gone after a new release, while the tab still runs the old version.
 */
export class PageLoadBoundary extends React.Component<{ children: React.ReactNode }, { hasFailed: boolean }> {
  state = { hasFailed: false };

  static getDerivedStateFromError() {
    return { hasFailed: true };
  }

  componentDidCatch(error: unknown) {
    console.error('Page failed to load', error);
  }

  render() {
    if (!this.state.hasFailed) return this.props.children;
    return (
      <div role="alert" className="py-8 border-b border-line">
        <p className="m-0 font-display font-semibold text-2xl tracking-[-0.02em]">This page could not load.</p>
        <p className="m-0 mt-2 text-fg-2 max-w-[560px]">SPMS may have been updated while this tab was open. Reloading gets the current version.</p>
        <Btn className="mt-5" onClick={() => window.location.reload()}>Reload</Btn>
      </div>
    );
  }
}
