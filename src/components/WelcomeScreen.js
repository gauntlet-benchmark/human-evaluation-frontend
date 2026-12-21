import { useState } from 'react';
import { getAppName, getAppUrl } from '../api';

export default function WelcomeScreen({ onSuccess }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = code.trim();
    if (!trimmed) return;

    setLoading(true);
    setError('');
    try {
      const [nameRes, urlRes] = await Promise.all([
        getAppName(trimmed),
        getAppUrl(trimmed),
      ]);
      onSuccess(trimmed, nameRes.app_name, urlRes.app_url);
    } catch (err) {
      setError(err.message || 'Invalid auth code');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="screen">
      <div className="welcome-card">
        <h1>Human Evaluation Harness</h1>
        <p className="subtitle">Enter your authentication code to begin the evaluation session.</p>
        <form onSubmit={handleSubmit}>
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Enter auth code"
            className="input"
            autoFocus
            disabled={loading}
          />
          {error && <p className="error-text">{error}</p>}
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading || !code.trim()}
          >
            {loading ? 'Validating...' : 'Continue'}
          </button>
        </form>
      </div>
    </div>
  );
}
