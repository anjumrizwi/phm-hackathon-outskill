import { useEffect, useState } from 'react';

const widgetScriptUrl = 'https://unpkg.com/atoms-widget-core@1.1.2/dist/embed/widget.umd.js';
let widgetScriptPromise;

function loadWidgetScript() {
  if (window.AtomsWidgetLoader) return Promise.resolve();
  if (!widgetScriptPromise) {
    widgetScriptPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = widgetScriptUrl;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        script.remove();
        widgetScriptPromise = undefined;
        reject(new Error('Smallest.ai widget script could not be loaded. Check your connection, browser extensions, or content security policy.'));
      };
      document.head.appendChild(script);
    });
  }
  return widgetScriptPromise;
}

export default function SmallestWidget() {
  const [status, setStatus] = useState('loading');
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const agentId = import.meta.env.VITE_SMALLEST_AGENT_ID;

  useEffect(() => {
    let mounted = true;
    if (!agentId) {
      setStatus('missing-agent');
      return () => { mounted = false; };
    }

    setStatus('loading');
    setLoadError('');
    loadWidgetScript()
      .then(() => { if (mounted) setStatus('ready'); })
      .catch((error) => {
        if (mounted) {
          setLoadError(error.message);
          setStatus('error');
        }
      });

    return () => { mounted = false; };
  }, [agentId, attempt]);

  return (
    <section className="atoms-launcher smallest-widget-card" aria-label="Smallest AI voice and chat assistant">
      <div className="smallest-widget-copy">
        <strong>Talk with our AI assistant</strong>
        <p>Start a voice or chat conversation with Smallest.ai.</p>
        {status === 'loading' && <span role="status" aria-live="polite">Loading assistant…</span>}
        {status === 'error' && <div className="smallest-widget-error atoms-widget-error" role="alert"><span>{loadError || 'Couldn’t load the assistant.'}</span><button type="button" className="text-button" onClick={() => setAttempt((value) => value + 1)}>Retry</button></div>}
        {status === 'missing-agent' && <span className="smallest-widget-error atoms-widget-error" role="alert">Set SMALLEST_AGENT_ID in the server environment and restart the app.</span>}
      </div>
      {agentId && <atoms-widget assistant-id={agentId}></atoms-widget>}
    </section>
  );
}
