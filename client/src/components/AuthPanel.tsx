import React, { useState } from 'react';
import { LogIn, UserPlus, LogOut, ShieldCheck } from 'lucide-react';
import { apiClient, setStoredToken } from '../api/client';
import { AuthUser } from '../types/api';

interface AuthPanelProps {
  user: AuthUser | null;
  onAuthChange: (user: AuthUser | null) => void;
}

export const AuthPanel: React.FC<AuthPanelProps> = ({ user, onAuthChange }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!email.trim() || !password) {
      setError('Email and password are required.');
      return;
    }
    if (mode === 'register' && (!fullName.trim() || !phone.trim())) {
      setError('Full name and phone number are required.');
      return;
    }

    setLoading(true);
    try {
      const result =
        mode === 'login'
          ? await apiClient.login(email.trim(), password)
          : await apiClient.register({
              email: email.trim(),
              password,
              fullName: fullName.trim(),
              phone: phone.trim(),
            });
      setStoredToken(result.token);
      onAuthChange(result.user);
      setPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    setStoredToken(null);
    onAuthChange(null);
  };

  if (user) {
    return (
      <div className="auth-bar">
        <div className="auth-user-info">
          <ShieldCheck size={18} color="#34d399" />
          <div>
            <strong>{user.fullName}</strong>{' '}
            <span className="muted-text">({user.email})</span>
          </div>
          <span className="role-pill">{user.role}</span>
        </div>
        <button type="button" className="btn-secondary btn-sm" onClick={handleLogout}>
          <LogOut size={14} />
          Sign Out
        </button>
      </div>
    );
  }

  return (
    <section className="panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">
            {mode === 'login' ? 'Sign In to LifeLink' : 'Create LifeLink Account'}
          </h2>
          <p className="panel-subtitle">
            Authenticate to submit blood or medicine requests, track status, or manage facility fulfilment.
          </p>
        </div>
        <div className="tab-group">
          <button
            type="button"
            className={`tab-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            <LogIn size={14} />
            Sign In
          </button>
          <button
            type="button"
            className={`tab-btn ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError(null);
            }}
          >
            <UserPlus size={14} />
            Register
          </button>
        </div>
      </div>

      {error && <div className="alert-error" role="alert">{error}</div>}

      <form onSubmit={handleSubmit} className="form-grid">
        {mode === 'register' && (
          <>
            <div className="form-field">
              <label htmlFor="auth-fullname">Full Name</label>
              <input
                id="auth-fullname"
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Dr. Aarav Sharma"
                required
              />
            </div>
            <div className="form-field">
              <label htmlFor="auth-phone">Phone Number</label>
              <input
                id="auth-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+977-9800000000"
                required
              />
            </div>
          </>
        )}

        <div className="form-field">
          <label htmlFor="auth-email">Email Address</label>
          <input
            id="auth-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="user@lifelink.local"
            required
          />
        </div>

        <div className="form-field">
          <label htmlFor="auth-password">Password</label>
          <input
            id="auth-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
          />
        </div>

        <div className="form-actions">
          <button type="submit" className="btn-primary" disabled={loading}>
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </div>
      </form>
    </section>
  );
};

