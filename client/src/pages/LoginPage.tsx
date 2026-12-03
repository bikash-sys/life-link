import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Eye, EyeOff, Lock, Mail, Clock, XCircle, AlertTriangle, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { GoogleSignInButton } from '../components/common/GoogleSignInButton';

type ScreenView = 'FORM' | 'PENDING_APPROVAL' | 'REJECTED';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [screenView, setScreenView] = useState<ScreenView>('FORM');
  const [statusReason, setStatusReason] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }

    setIsLoading(true);
    try {
      const profile = await login(email.trim(), password);
      if (profile.role === 'ADMIN') {
        navigate('/admin');
      } else if (profile.role === 'HOSPITAL') {
        navigate('/hospital');
      } else {
        navigate('/dashboard');
      }
    } catch (err: any) {
      const msg = err.message || 'Authentication failed. Please check your credentials.';
      if (msg.toLowerCase().includes('pending admin approval')) {
        setScreenView('PENDING_APPROVAL');
      } else if (msg.toLowerCase().includes('rejected')) {
        setStatusReason(msg);
        setScreenView('REJECTED');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <div style={{ width: '100%', maxWidth: '440px', background: '#ffffff', borderRadius: '0.75rem', border: '1px solid #e2e6da', boxShadow: '0 4px 16px rgba(44, 53, 48, 0.06)', padding: '2rem' }}>
        {/* LifeLink Brand Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1.75rem' }}>
          <div style={{ background: '#657166', color: '#ffffff', padding: '0.5rem', borderRadius: '0.5rem', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <Activity size={22} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.25rem', color: '#2c3530', letterSpacing: '-0.025em', lineHeight: 1.1 }}>
              LifeLink
            </div>
            <div style={{ fontSize: '0.75rem', color: '#657166', fontWeight: 500 }}>
              Blood &amp; Essential Medicine Network
            </div>
          </div>
        </div>

        {screenView === 'PENDING_APPROVAL' && (
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '9999px', background: '#fde8d3', color: '#c68a3f', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <Clock size={28} />
            </div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#2c3530', margin: '0 0 0.5rem' }}>
              Application Pending Approval
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#535f56', lineHeight: 1.5, marginBottom: '1.5rem' }}>
              Your hospital registration is currently pending administrator approval. You will be able to access hospital services once your registration has been approved.
            </p>
            <button
              type="button"
              onClick={() => { setScreenView('FORM'); setPassword(''); }}
              style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '0.5rem', background: '#657166', color: '#ffffff', border: 'none', fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer' }}
            >
              Back to Login
            </button>
          </div>
        )}

        {screenView === 'REJECTED' && (
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '9999px', background: '#f8dcd1', color: '#b8503a', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <XCircle size={28} />
            </div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#2c3530', margin: '0 0 0.5rem' }}>
              Registration Not Approved
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#8c3a27', background: '#fbeae3', border: '1px solid #f3c3b2', borderRadius: '0.5rem', padding: '0.75rem', lineHeight: 1.5, marginBottom: '1.5rem' }}>
              {statusReason}
            </p>
            <button
              type="button"
              onClick={() => { setScreenView('FORM'); setPassword(''); }}
              style={{ width: '100%', padding: '0.65rem 1rem', borderRadius: '0.5rem', background: '#657166', color: '#ffffff', border: 'none', fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer' }}
            >
              Back to Login
            </button>
          </div>
        )}

        {screenView === 'FORM' && (
          <>
            <div style={{ marginBottom: '1.5rem' }}>
              <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#2c3530', margin: '0 0 0.35rem' }}>
                Sign In to LifeLink
              </h1>
              <p style={{ fontSize: '0.875rem', color: '#657166', margin: 0 }}>
                Enter your account credentials to continue.
              </p>
            </div>

            {errorMsg && (
              <div
                role="alert"
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.5rem',
                  padding: '0.75rem 0.9rem',
                  borderRadius: '0.5rem',
                  background: '#fbeae3',
                  border: '1px solid #f3c3b2',
                  color: '#9f432f',
                  fontSize: '0.85rem',
                  marginBottom: '1.25rem',
                }}
              >
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              <div style={{ marginBottom: '1rem' }}>
                <label htmlFor="login-email" style={{ display: 'block', fontSize: '0.825rem', fontWeight: 600, color: '#434e46', marginBottom: '0.35rem' }}>
                  Email Address
                </label>
                <div style={{ position: 'relative' }}>
                  <Mail size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#949e95' }} />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.6rem 0.75rem 0.6rem 2.35rem',
                      borderRadius: '0.5rem',
                      border: '1px solid #cfd6c4',
                      fontSize: '0.875rem',
                      color: '#2c3530',
                      boxSizing: 'border-box',
                    }}
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1.35rem' }}>
                <label htmlFor="login-password" style={{ display: 'block', fontSize: '0.825rem', fontWeight: 600, color: '#434e46', marginBottom: '0.35rem' }}>
                  Password
                </label>
                <div style={{ position: 'relative' }}>
                  <Lock size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#949e95' }} />
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    required
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    style={{
                      width: '100%',
                      padding: '0.6rem 2.5rem 0.6rem 2.35rem',
                      borderRadius: '0.5rem',
                      border: '1px solid #cfd6c4',
                      fontSize: '0.875rem',
                      color: '#2c3530',
                      boxSizing: 'border-box',
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    style={{
                      position: 'absolute',
                      right: '0.65rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      color: '#657166',
                      cursor: 'pointer',
                      padding: '0.2rem',
                      display: 'flex',
                    }}
                  >
                    {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isLoading}
                style={{
                  width: '100%',
                  padding: '0.7rem 1rem',
                  borderRadius: '0.5rem',
                  background: '#657166',
                  color: '#ffffff',
                  border: 'none',
                  fontWeight: 600,
                  fontSize: '0.9rem',
                  cursor: isLoading ? 'not-allowed' : 'pointer',
                  opacity: isLoading ? 0.75 : 1,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.45rem',
                }}
              >
                {isLoading ? 'Signing in...' : (
                  <>
                    Sign In <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', margin: '1.25rem 0' }}>
              <div style={{ flex: 1, height: '1px', background: '#e2e6da' }} />
              <span style={{ fontSize: '0.75rem', color: '#657166', fontWeight: 600 }}>OR</span>
              <div style={{ flex: 1, height: '1px', background: '#e2e6da' }} />
            </div>

            <GoogleSignInButton
              mode="signin"
              onSuccess={(profile) => {
                if (profile.role === 'ADMIN') navigate('/admin');
                else if (profile.role === 'HOSPITAL') navigate('/hospital');
                else navigate('/dashboard');
              }}
              onError={(msg) => {
                if (msg.toLowerCase().includes('pending admin approval')) {
                  setScreenView('PENDING_APPROVAL');
                } else if (msg.toLowerCase().includes('rejected')) {
                  setStatusReason(msg);
                  setScreenView('REJECTED');
                } else {
                  setErrorMsg(msg);
                }
              }}
            />

            <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid #e2e6da', textAlign: 'center', fontSize: '0.875rem', color: '#535f56' }}>
              Don&apos;t have an account?{' '}
              <Link to="/register" style={{ color: '#657166', fontWeight: 600, textDecoration: 'none' }}>
                Register
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
