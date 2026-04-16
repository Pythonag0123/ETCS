import React, { useState, useContext } from 'react';
import { AuthContext } from '../contexts/AuthContext';
import { Link, Navigate, useNavigate } from 'react-router-dom';

function Login() {
  const { login, token } = useContext(AuthContext);
  const navigate = useNavigate();
  const [formData, setFormData] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (token) return <Navigate to="/tracker" />;

  const onChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    const res = await login(formData);
    setLoading(false);
    if (res.success) {
      const cal = localStorage.getItem('calibration');
      navigate(cal ? '/tracker' : '/calibration');
    } else {
      setError(res.msg || 'Login failed. Please check your credentials.');
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 'var(--space-5)',
        background: 'var(--bg)',
        fontFamily: 'var(--font-body)',
      }}
    >
      <div className="animate-reveal" style={{ width: '100%', maxWidth: 420 }}>

        {/* Logo + heading */}
        <div style={{ textAlign: 'center', marginBottom: 'var(--space-7)' }}>
          <div
            style={{
              width: 48,
              height: 48,
              borderRadius: 'var(--radius-md)',
              background: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto var(--space-4)',
            }}
          >
            <svg width="22" height="14" viewBox="0 0 18 12" fill="none" aria-hidden="true">
              <path d="M9 0C4 0 1 6 1 6s3 6 8 6 8-6 8-6-3-6-8-6Z" stroke="oklch(0.10 0.010 220)" strokeWidth="1.8" fill="none" />
              <circle cx="9" cy="6" r="2.4" fill="oklch(0.10 0.010 220)" />
            </svg>
          </div>
          <h1 style={{ fontSize: 26, fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 var(--space-1)' }}>
            Welcome back
          </h1>
          <p style={{ fontSize: 14, color: 'var(--text-secondary)', margin: 0 }}>
            Sign in to continue to your eye keyboard
          </p>
        </div>

        {/* Form panel */}
        <div
          style={{
            background: 'var(--bg-surface)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-lg)',
            padding: 'var(--space-7)',
          }}
        >
          {error && (
            <div
              role="alert"
              style={{
                marginBottom: 'var(--space-5)',
                padding: 'var(--space-3) var(--space-4)',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--danger-surface)',
                border: '1px solid var(--danger-border)',
                color: 'var(--danger)',
                fontSize: 13,
                display: 'flex',
                alignItems: 'flex-start',
                gap: 'var(--space-2)',
                lineHeight: 1.5,
              }}
            >
              <span aria-hidden="true" style={{ flexShrink: 0, marginTop: 1 }}>⚠</span>
              {error}
            </div>
          )}

          <form onSubmit={onSubmit} noValidate>
            <div style={{ marginBottom: 'var(--space-5)' }}>
              <label
                htmlFor="login-email"
                style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 'var(--space-2)' }}
              >
                Email address
              </label>
              <input
                id="login-email"
                type="email"
                name="email"
                value={formData.email}
                onChange={onChange}
                required
                autoComplete="email"
                className="form-input"
                placeholder="you@example.com"
              />
            </div>

            <div style={{ marginBottom: 'var(--space-6)' }}>
              <label
                htmlFor="login-password"
                style={{ display: 'block', fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 'var(--space-2)' }}
              >
                Password
              </label>
              <input
                id="login-password"
                type="password"
                name="password"
                value={formData.password}
                onChange={onChange}
                required
                autoComplete="current-password"
                className="form-input"
                placeholder="Your password"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="btn-primary"
              style={{ width: '100%', padding: '13px', fontSize: 15 }}
            >
              {loading ? (
                <span style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', justifyContent: 'center' }}>
                  <span className="spinner" />
                  Signing in…
                </span>
              ) : (
                'Sign In →'
              )}
            </button>
          </form>

          <p style={{ marginTop: 'var(--space-6)', textAlign: 'center', fontSize: 13, color: 'var(--text-secondary)' }}>
            No account?{' '}
            <Link to="/register" style={{ color: 'var(--accent)', fontWeight: 700, textDecoration: 'none' }}>
              Register free
            </Link>
          </p>
        </div>

        {/* Footer note */}
        <p style={{ textAlign: 'center', marginTop: 'var(--space-5)', fontSize: 12, color: 'var(--text-disabled)', fontFamily: 'var(--font-mono)' }}>
          ETCS · All processing runs locally in your browser
        </p>
      </div>
    </div>
  );
}

export default Login;