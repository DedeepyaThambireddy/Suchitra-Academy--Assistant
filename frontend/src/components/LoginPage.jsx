import React, { useState } from 'react';
import axios from 'axios';
import { ShieldCheck, Sparkles, Sun, Moon } from 'lucide-react';

export default function LoginPage({ onAuthSuccess, theme, onToggleTheme }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState('parent');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload = mode === 'login' ? { email, password } : { name, email, password, role };
      const res = await axios.post(endpoint, payload);
      onAuthSuccess(res.data.token, res.data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'Authentication failed. Please check your credentials.');
    } finally {
      setLoading(false);
    }
  };

  const handleSingleDemoLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await axios.post('/api/auth/demo', { role });
      onAuthSuccess(res.data.token, res.data.user);
    } catch (err) {
      setError(err.response?.data?.error || 'Demo login failed. Ensure backend & MongoDB are running.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="orb orb-1" />
      <div className="orb orb-2" />

      <button type="button" className="auth-theme-toggle" onClick={onToggleTheme}>
        {theme === 'dark' ? <Sun size={15} /> : <Moon size={15} />}
        {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
      </button>

      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-crest">
            <ShieldCheck size={30} />
          </div>
          <h1>Suchitra Academy Assistant</h1>
          <p>Scientia Potentia Est • Official Policy &amp; Helpdesk Portal</p>
        </div>

        <div className="auth-tabs">
          <button
            type="button"
            className={`auth-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setError(''); }}
          >
            Sign In
          </button>
          <button
            type="button"
            className={`auth-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => { setMode('register'); setError(''); }}
          >
            Create Account
          </button>
        </div>

        {error && <div className="auth-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="form-group">
              <label>Full Name</label>
              <input
                type="text"
                placeholder="e.g., Ramesh Sharma"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
              />
            </div>
          )}

          <div className="form-group">
            <label>Select Role</label>
            <select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="parent">Parent</option>
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
          </div>

          <div className="form-group">
            <label>Email Address</label>
            <input
              type="email"
              placeholder="you@suchitra.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group"> {/* <-- keep the exact same wrapper class as the field above */}
            <label>Password</label>
            <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }} >
            <input
              type={showPassword ? 'text' : 'password'}
              className="form-input" /* <-- keep the exact same className as the Email input above */
              style={{ paddingRight: '44px' }}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              style={{
              position: 'absolute',
              right: '12px',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'inherit',
              opacity: 0.7,
              display: 'flex',
              alignItems: 'center',
              padding: '4px'
            }} >
            {showPassword ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                <line x1="1" y1="1" x2="23" y2="23" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
              <circle cx="12" cy="12" r="3" />
              </svg>
            )}
            </button>
          </div>
        
        </div>

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading
              ? 'Authenticating...'
              : mode === 'login'
              ? 'Sign In to Assistant'
              : 'Create Account & Enter'}
          </button>
        </form>

        <div className="divider">OR</div>

        <button
          type="button"
          className="btn-demo-single"
          onClick={handleSingleDemoLogin}
          disabled={loading}
        >
          <Sparkles size={16} />
          Demo Login (Instant Access as {role.toUpperCase()})
        </button>
      </div>
    </div>
  );
}
