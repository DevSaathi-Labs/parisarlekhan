'use client';

import { Component } from 'react';
import { Button } from '@/components/common/button.jsx';

export class ToolErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorId: null, message: '' };
  }

  static getDerivedStateFromError(error) {
    const errorId =
      error?.errorId ||
      `ERR_UI-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    return {
      hasError: true,
      errorId,
      message: error?.userMessage || error?.message || 'An unexpected UI error occurred.',
    };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const toolName = this.props.toolName || 'ParisarLekhan';
    const reportHref = `/feedback?tool=${encodeURIComponent(toolName)}&errorId=${encodeURIComponent(this.state.errorId)}`;

    return (
      <div
        role="alert"
        style={{
          padding: '1.5rem',
          borderRadius: '0.75rem',
          border: '1px solid var(--color-error-border, #fecaca)',
          background: 'var(--color-error-bg, #fef2f2)',
          color: 'var(--color-error-text, #7f1d1d)',
        }}
      >
        <h2 style={{ fontSize: '1.125rem', fontWeight: 700, marginBottom: '0.5rem' }}>
          Something went wrong in {toolName}
        </h2>
        <p style={{ fontSize: '0.9375rem', marginBottom: '0.75rem' }}>
          {this.state.message} (Error ID: <code>{this.state.errorId}</code>)
        </p>
        <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <Button
            variant="primary"
            size="sm"
            onClick={() => this.setState({ hasError: false, errorId: null, message: '' })}
          >
            Reset Workspace
          </Button>
          <a
            href={reportHref}
            style={{ fontSize: '0.875rem', fontWeight: 600, textDecoration: 'underline' }}
          >
            Report Issue ({this.state.errorId})
          </a>
        </div>
      </div>
    );
  }
}
