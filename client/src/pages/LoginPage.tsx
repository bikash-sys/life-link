import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Activity,
  Lock,
  Mail,
  ShieldCheck,
  CheckCircle2,
  HeartHandshake,
  ArrowRight,
  Database,
  Building2,
  Clock,
  XCircle,
  Phone,
  MapPin,
  User,
  AlertTriangle,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { MedicalNotice } from '../components/common/MedicalNotice';

type AccountRoleTab = 'USER' | 'HOSPITAL' | 'ADMIN';
type AuthMode = 'LOGIN' | 'REGISTER';
type ScreenView = 'FORM' | 'PENDING_APPROVAL' | 'REJECTED';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const { login, register, registerHospital } = useAuth();

  const [activeRole, setActiveRole] = useState<AccountRoleTab>('HOSPITAL');
  const [authMode, setAuthMode] = useState<AuthMode>('LOGIN');
  const [screenView, setScreenView] = useState<ScreenView>('FORM');

  // Form Fields
  const [email, setEmail] = useState('contact@mercygeneral.org');
  const [password, setPassword] = useState('HospitalSecret2026!');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [address, setAddress] = useState('');

  // Status & Feedback
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusReason, setStatusReason] = useState<string>('');

  const handleRoleTabChange = (role: AccountRoleTab) => {
    setActiveRole(role);
    setErrorMsg(null);
    setScreenView('FORM');

    if (role === 'ADMIN') {
      setAuthMode('LOGIN');
      setEmail('bikjha2007@gmail.com');
      setPassword('Bikash123');
    } else if (role === 'HOSPITAL') {
      setEmail('contact@mercygeneral.org');
      setPassword('HospitalSecret2026!');
    } else {
      setEmail('donor.jane@example.com');
      setPassword('SecurePassword123!');
    }
  };

  const handleDemoFill = () => {
    setErrorMsg(null);
    if (activeRole === 'ADMIN') {
      setEmail('bikjha2007@gmail.com');
      setPassword('Bikash123');
    } else if (activeRole === 'HOSPITAL') {
      if (authMode === 'LOGIN') {
        setEmail('contact@mercygeneral.org');
        setPassword('HospitalSecret2026!');
      } else {
        setHospitalName('Metro City Central Hospital');
        setEmail('admin@metrocentral.org');
        setContactPerson('Dr. Angela Davis');
        setPhone('+1-555-8822');
        setAddress('450 Healthcare Way, Suite 100, Metro City');
        setPassword('HospitalPass2026!');
      }
    } else {
      if (authMode === 'LOGIN') {
        setEmail('donor.jane@example.com');
        setPassword('SecurePassword123!');
      } else {
        setFullName('Robert Chen');
        setEmail('robert.chen@example.com');
        setPhone('+1-555-3344');
        setPassword('PatientPass2026!');
      }
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMsg(null);

    try {
      if (authMode === 'LOGIN') {
        const profile = await login(email, password);
        setIsLoading(false);
        if (profile.role === 'ADMIN') {
          navigate('/admin');
        } else {
          navigate('/dashboard');
        }
      } else {
        // Registration Flow
        if (activeRole === 'HOSPITAL') {
          const res = await registerHospital({
            hospitalName,
            email,
            contactPerson,
            phone,
            address,
            password,
          });
          setIsLoading(false);
          setStatusReason(res.message);
          setScreenView('PENDING_APPROVAL');
        } else {
          // Normal User Registration
          await register({
            fullName,
            email,
            phone,
            password,
          });
          setIsLoading(false);
          navigate('/dashboard');
        }
      }
    } catch (err: any) {
      setIsLoading(false);
      const rawMessage: string = err.message || 'Authentication failed. Please verify credentials.';

      if (rawMessage.toLowerCase().includes('pending admin approval') || rawMessage.toLowerCase().includes('pending')) {
        setStatusReason(rawMessage);
        setScreenView('PENDING_APPROVAL');
      } else if (rawMessage.toLowerCase().includes('rejected')) {
        setStatusReason(rawMessage);
        setScreenView('REJECTED');
      } else {
        setErrorMsg(rawMessage);
      }
    }
  };

  return (
    <div className="login-page-container">
      <div className="login-card-wrapper">
        {/* Left Side: Authentication Flow */}
        <div className="login-form-pane">
          <div className="login-brand-header">
            <div className="login-brand-badge">
              <Activity size={24} className="login-brand-icon" />
            </div>
            <div>
              <span className="login-brand-name">LifeLink</span>
              <p className="login-brand-tagline">Connecting Blood, Medicine and Care.</p>
            </div>
          </div>

          {/* SCREEN VIEW: HOSPITAL PENDING APPROVAL */}
          {screenView === 'PENDING_APPROVAL' && (
            <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#fef3c7', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem auto' }}>
                <Clock size={36} color="#d97706" />
              </div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
                Registration Pending Approval
              </h2>
              <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: '6px', padding: '0.85rem 1rem', color: '#92400e', fontSize: '0.88rem', fontWeight: 600, marginBottom: '1.25rem' }}>
                {statusReason || 'Your hospital registration is pending admin approval.'}
              </div>
              <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: 1.5, marginBottom: '1.5rem' }}>
                To maintain healthcare security and cross-matching compliance, all hospital accounts undergo administrative review. An administrator will verify your institutional credentials before access is granted.
              </p>
              <button
                type="button"
                className="btn-login-submit"
                onClick={() => {
                  setScreenView('FORM');
                  setAuthMode('LOGIN');
                  setErrorMsg(null);
                }}
              >
                Back to Sign In
              </button>
            </div>
          )}

          {/* SCREEN VIEW: HOSPITAL REJECTED */}
          {screenView === 'REJECTED' && (
            <div style={{ textAlign: 'center', padding: '1.5rem 0' }}>
              <div style={{ width: '64px', height: '64px', borderRadius: '50%', background: '#fee2e2', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem auto' }}>
                <XCircle size={36} color="#dc2626" />
              </div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem' }}>
                Hospital Registration Rejected
              </h2>
              <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: '6px', padding: '0.85rem 1rem', color: '#991b1b', fontSize: '0.88rem', fontWeight: 600, marginBottom: '1.25rem' }}>
                {statusReason || 'Your hospital account registration was rejected. Please contact administrator.'}
              </div>
              <p style={{ fontSize: '0.85rem', color: '#64748b', lineHeight: 1.5, marginBottom: '1.5rem' }}>
                Your institutional registration could not be verified according to LifeLink clinical regulatory standards. If you believe this is an error, please reach out to our verification team at <strong>support@lifelink.org</strong>.
              </p>
              <button
                type="button"
                className="btn-login-submit"
                onClick={() => {
                  setScreenView('FORM');
                  setAuthMode('LOGIN');
                  setErrorMsg(null);
                }}
              >
                Back to Sign In
              </button>
            </div>
          )}

          {/* SCREEN VIEW: STANDARD LOGIN & REGISTRATION FORMS */}
          {screenView === 'FORM' && (
            <>
              {/* Role Selector Tabs */}
              <div style={{ display: 'flex', background: '#f1f5f9', padding: '4px', borderRadius: '8px', marginBottom: '1.5rem' }}>
                <button
                  type="button"
                  onClick={() => handleRoleTabChange('USER')}
                  style={{
                    flex: 1,
                    padding: '0.5rem 0.25rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    borderRadius: '6px',
                    border: 'none',
                    background: activeRole === 'USER' ? '#ffffff' : 'transparent',
                    color: activeRole === 'USER' ? '#0f172a' : '#64748b',
                    boxShadow: activeRole === 'USER' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    cursor: 'pointer',
                  }}
                >
                  General User
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleTabChange('HOSPITAL')}
                  style={{
                    flex: 1,
                    padding: '0.5rem 0.25rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    borderRadius: '6px',
                    border: 'none',
                    background: activeRole === 'HOSPITAL' ? '#ffffff' : 'transparent',
                    color: activeRole === 'HOSPITAL' ? '#0f172a' : '#64748b',
                    boxShadow: activeRole === 'HOSPITAL' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    cursor: 'pointer',
                  }}
                >
                  Hospital Facility
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleTabChange('ADMIN')}
                  style={{
                    flex: 1,
                    padding: '0.5rem 0.25rem',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    borderRadius: '6px',
                    border: 'none',
                    background: activeRole === 'ADMIN' ? '#ffffff' : 'transparent',
                    color: activeRole === 'ADMIN' ? '#0f172a' : '#64748b',
                    boxShadow: activeRole === 'ADMIN' ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                    cursor: 'pointer',
                  }}
                >
                  Platform Admin
                </button>
              </div>

              {/* Form Heading & Mode Toggle */}
              <div className="login-form-heading" style={{ marginBottom: '1.25rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                  <h1 className="login-title" style={{ fontSize: '1.35rem' }}>
                    Sign In to Platform
                  </h1>

                  {activeRole !== 'ADMIN' && (
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode(authMode === 'LOGIN' ? 'REGISTER' : 'LOGIN');
                        setErrorMsg(null);
                      }}
                      style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', textDecoration: 'underline' }}
                    >
                      {authMode === 'LOGIN' ? 'Need an account? Register' : 'Existing account? Sign In'}
                    </button>
                  )}
                </div>
                <p className="login-subtitle" style={{ fontSize: '0.82rem' }}>
                  {activeRole === 'ADMIN'
                    ? 'Restricted access for system administrators and compliance reviewers.'
                    : activeRole === 'HOSPITAL'
                    ? authMode === 'LOGIN'
                      ? 'Access clinical blood reserves, requisition matching, and inventory dispatch.'
                      : 'Register your healthcare institution. Requires administrator approval before activation.'
                    : authMode === 'LOGIN'
                    ? 'Sign in to submit patient blood requests and view availability.'
                    : 'Create your donor/patient account to discover resources.'}
                </p>
              </div>

              {/* Error Alert */}
              {errorMsg && (
                <div style={{ background: '#fee2e2', border: '1px solid #fca5a5', color: '#991b1b', padding: '0.75rem 1rem', borderRadius: '6px', fontSize: '0.85rem', display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '1.25rem' }}>
                  <AlertTriangle size={16} style={{ flexShrink: 0 }} />
                  <span>{errorMsg}</span>
                </div>
              )}

              {/* Form Body */}
              <form onSubmit={handleSubmit} className="login-form">
                {/* Hospital Registration Specific Fields */}
                {authMode === 'REGISTER' && activeRole === 'HOSPITAL' && (
                  <>
                    <div className="form-group">
                      <label htmlFor="reg-hospital-name" className="form-label">Hospital / Institution Name</label>
                      <div className="input-wrapper">
                        <Building2 size={16} className="input-icon" />
                        <input
                          id="reg-hospital-name"
                          type="text"
                          className="form-input"
                          placeholder="e.g. City General Hospital"
                          value={hospitalName}
                          onChange={(e) => setHospitalName(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="reg-contact-person" className="form-label">Authorized Contact Person</label>
                      <div className="input-wrapper">
                        <User size={16} className="input-icon" />
                        <input
                          id="reg-contact-person"
                          type="text"
                          className="form-input"
                          placeholder="e.g. Dr. Jane Smith"
                          value={contactPerson}
                          onChange={(e) => setContactPerson(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="reg-phone" className="form-label">Contact Phone Number</label>
                      <div className="input-wrapper">
                        <Phone size={16} className="input-icon" />
                        <input
                          id="reg-phone"
                          type="tel"
                          className="form-input"
                          placeholder="e.g. +1-555-0199"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="reg-address" className="form-label">Physical Facility Address</label>
                      <div className="input-wrapper">
                        <MapPin size={16} className="input-icon" />
                        <input
                          id="reg-address"
                          type="text"
                          className="form-input"
                          placeholder="e.g. 100 Medical Blvd, Metropolis"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Normal User Registration Specific Fields */}
                {authMode === 'REGISTER' && activeRole === 'USER' && (
                  <>
                    <div className="form-group">
                      <label htmlFor="reg-fullname" className="form-label">Full Name</label>
                      <div className="input-wrapper">
                        <User size={16} className="input-icon" />
                        <input
                          id="reg-fullname"
                          type="text"
                          className="form-input"
                          placeholder="e.g. Jane Doe"
                          value={fullName}
                          onChange={(e) => setFullName(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label htmlFor="reg-user-phone" className="form-label">Phone Number</label>
                      <div className="input-wrapper">
                        <Phone size={16} className="input-icon" />
                        <input
                          id="reg-user-phone"
                          type="tel"
                          className="form-input"
                          placeholder="e.g. +1-555-0188"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  </>
                )}

                {/* Shared Email Field */}
                <div className="form-group">
                  <label htmlFor="login-email" className="form-label">
                    Email / User ID
                  </label>
                  <div className="input-wrapper">
                    <Mail size={16} className="input-icon" />
                    <input
                      id="login-email"
                      type="email"
                      className="form-input"
                      placeholder="name@hospital.org or email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Shared Password Field */}
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <label htmlFor="login-password" className="form-label">Password</label>
                    {authMode === 'LOGIN' && (
                      <button
                        type="button"
                        className="forgot-password-link"
                        onClick={() => setErrorMsg('For credential recovery, contact system administrator at admin@lifelink.org.')}
                        style={{ background: 'none', border: 'none', color: '#2563eb', fontSize: '0.78rem', cursor: 'pointer' }}
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="input-wrapper">
                    <Lock size={16} className="input-icon" />
                    <input
                      id="login-password"
                      type="password"
                      className="form-input"
                      placeholder="••••••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                {/* Submit Action Button */}
                <button
                  type="submit"
                  className="btn-login-submit"
                  disabled={isLoading}
                  style={{ marginTop: '0.75rem' }}
                >
                  {isLoading ? (
                    'Processing...'
                  ) : authMode === 'LOGIN' ? (
                    <>
                      <span>Access Dashboard</span>
                      <ArrowRight size={16} />
                    </>
                  ) : activeRole === 'HOSPITAL' ? (
                    <>
                      <span>Submit Hospital Application</span>
                      <ArrowRight size={16} />
                    </>
                  ) : (
                    <>
                      <span>Create Account</span>
                      <ArrowRight size={16} />
                    </>
                  )}
                </button>

                {/* Demo Credentials Helper */}
                <div className="demo-credentials-box">
                  <div className="demo-box-header">
                    <Database size={14} />
                    <span>Quick Fill Demo Profile</span>
                  </div>
                  <p className="demo-box-text">
                    Populate valid test credentials for the <strong>{activeRole}</strong> role.
                  </p>
                  <button
                    type="button"
                    onClick={handleDemoFill}
                    className="btn-demo-fill"
                  >
                    Auto-Fill Test Credentials
                  </button>
                </div>
              </form>
            </>
          )}

          <div className="login-footer-notice" style={{ marginTop: '1.5rem' }}>
            <MedicalNotice />
            <div style={{ marginTop: '0.85rem', textAlign: 'center' }}>
              <Link to="/dashboard" style={{ color: '#2563eb', fontSize: '0.84rem', fontWeight: 600, textDecoration: 'none' }}>
                ← Return to Public Availability Dashboard
              </Link>
            </div>
          </div>
        </div>

        {/* Right Side: Informational Healthcare Pane */}
        <div className="login-visual-pane">
          <div>
            <div className="visual-badge">
              <ShieldCheck size={16} />
              <span>Verified Medical Network</span>
            </div>

            <h2 className="visual-hero-title">
              Precision Availability for Life-Saving Resources
            </h2>
            <p className="visual-hero-description">
              LifeLink bridges blood banks, regional medical centers, and essential pharmacies to
              monitor stock levels, coordinate urgent transfers, and eliminate life-critical delays.
            </p>

            <div className="visual-features-list">
              <div className="visual-feature-item">
                <div className="feature-icon-pill">
                  <CheckCircle2 size={18} />
                </div>
                <div>
                  <h3 className="feature-heading">Institutional Verification Protocol</h3>
                  <p className="feature-desc">
                    Hospital accounts undergo compliance authorization by platform administrators
                    prior to reserve requisition capabilities.
                  </p>
                </div>
              </div>

              <div className="visual-feature-item">
                <div className="feature-icon-pill">
                  <Building2 size={18} />
                </div>
                <div>
                  <h3 className="feature-heading">ABO / Rh Emergency Reserve Allocation</h3>
                  <p className="feature-desc">
                    Verified facilities access real-time cold-chain blood reserves and emergency
                    cross-matching availability.
                  </p>
                </div>
              </div>

              <div className="visual-feature-item">
                <div className="feature-icon-pill">
                  <HeartHandshake size={18} />
                </div>
                <div>
                  <h3 className="feature-heading">Strict Role-Based Security Boundary</h3>
                  <p className="feature-desc">
                    Cryptographic tokens isolate administrative, clinical hospital, and patient
                    request privileges across all API endpoints.
                  </p>
                </div>
              </div>
            </div>
          </div>

          <div className="visual-trust-footer">
            <div className="trust-indicator">
              <Database size={15} />
              <span>PostgreSQL Security</span>
            </div>
            <div className="trust-indicator">
              <ShieldCheck size={15} />
              <span>HMAC Signed Sessions</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
