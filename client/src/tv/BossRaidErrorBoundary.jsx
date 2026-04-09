import { Component } from 'react';

// Catches any React render crash inside BossRaidTV so we can see the stack
// trace on screen instead of a blank background color.
export default class BossRaidErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, info: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('[BossRaidErrorBoundary] React crash:', error);
    // eslint-disable-next-line no-console
    console.error('[BossRaidErrorBoundary] Component stack:', info?.componentStack);
    this.setState({ error, info });

    // Also POST to the server so we can see it in docker logs without a browser
    try {
      fetch('/api/debug/tv-error', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: error?.message || String(error),
          stack:   error?.stack || '',
          componentStack: info?.componentStack || '',
          ua: navigator.userAgent,
          time: new Date().toISOString(),
        }),
      }).catch(() => {});
    } catch {}
  }

  reset = () => this.setState({ error: null, info: null });

  render() {
    if (!this.state.error) return this.props.children;

    const msg = this.state.error.message || String(this.state.error);
    const stack = this.state.error.stack || '';
    const compStack = this.state.info?.componentStack || '';

    return (
      <div style={{
        width: '100%',
        height: '100%',
        background: '#1a0000',
        color: '#ff8888',
        fontFamily: 'monospace',
        padding: '24px',
        overflow: 'auto',
        fontSize: '13px',
        lineHeight: 1.45,
        boxSizing: 'border-box',
      }}>
        <div style={{
          color: '#ff4444',
          fontSize: '28px',
          fontWeight: 'bold',
          marginBottom: '12px',
          letterSpacing: '2px',
        }}>
          ⚠ BOSS RAID CRASH
        </div>

        <div style={{ color: '#ffcc66', fontSize: '16px', marginBottom: '6px' }}>
          {msg}
        </div>

        <details open style={{ marginTop: '16px' }}>
          <summary style={{ color: '#ffaa44', cursor: 'pointer', fontSize: '14px' }}>
            Error stack
          </summary>
          <pre style={{
            whiteSpace: 'pre-wrap',
            background: 'rgba(0,0,0,0.4)',
            padding: '10px',
            marginTop: '6px',
            color: '#ff9999',
            fontSize: '11px',
          }}>{stack}</pre>
        </details>

        <details open style={{ marginTop: '10px' }}>
          <summary style={{ color: '#ffaa44', cursor: 'pointer', fontSize: '14px' }}>
            Component stack
          </summary>
          <pre style={{
            whiteSpace: 'pre-wrap',
            background: 'rgba(0,0,0,0.4)',
            padding: '10px',
            marginTop: '6px',
            color: '#ffbbaa',
            fontSize: '11px',
          }}>{compStack}</pre>
        </details>

        <button
          onClick={this.reset}
          style={{
            marginTop: '20px',
            background: '#661111',
            border: '1px solid #ff4444',
            color: '#ffcccc',
            padding: '10px 20px',
            fontFamily: 'monospace',
            fontSize: '14px',
            cursor: 'pointer',
          }}
        >
          RETRY RENDER
        </button>
      </div>
    );
  }
}
