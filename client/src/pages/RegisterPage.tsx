import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Activity, Eye, EyeOff, User, Building2, CheckCircle2, AlertTriangle, ArrowRight, MapPin } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import { GoogleSignInButton } from '../components/common/GoogleSignInButton';
import { SheetColumnMapping, SheetPreviewResult } from '../types/api';
import { GoogleSheetConfigSection } from '../components/common/GoogleSheetConfigSection';
import { useGeolocation } from '../hooks/useGeolocation';

type RegisterType = 'USER' | 'HOSPITAL';

export const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const { register, registerHospital } = useAuth();

  const [registerAs, setRegisterAs] = useState<RegisterType>('USER');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hospitalSubmitted, setHospitalSubmitted] = useState(false);

  // Common fields
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Normal User fields
  const [fullName, setFullName] = useState('');
  const [userCity, setUserCity] = useState('');

  // Hospital fields
  const [contactPerson, setContactPerson] = useState('');
  const [hospitalName, setHospitalName] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [latitude, setLatitude] = useState<string>('');
  const [longitude, setLongitude] = useState<string>('');
  const [geocoding, setGeocoding] = useState(false);
  const [sheetUrl, setSheetUrl] = useState('');
  const [sheetMapping, setSheetMapping] = useState<SheetColumnMapping>({});
  const [sheetPreview, setSheetPreview] = useState<SheetPreviewResult | null>(null);
  const { requestLocation } = useGeolocation();

  const handleRoleSwitch = (type: RegisterType) => {
    setRegisterAs(type);
    setErrorMsg(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (password !== confirmPassword) {
      setErrorMsg('Password and confirm password do not match.');
      return;
    }

    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters long and include uppercase, lowercase, and a number.');
      return;
    }

    setIsLoading(true);
    try {
      if (registerAs === 'USER') {
        await register({
          fullName: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
          city: userCity.trim() || undefined,
          password,
        });
        navigate('/dashboard');
      } else {
        if (!sheetUrl.trim()) {
          setErrorMsg('A public-view Google Sheets inventory URL is required for hospital registration.');
          setIsLoading(false);
          return;
        }
        if (!sheetPreview) {
          setErrorMsg('Please click "Validate & Preview" to verify your Google Sheets inventory before submitting.');
          setIsLoading(false);
          return;
        }
        const latNum = latitude.trim() ? Number(latitude) : null;
        const lonNum = longitude.trim() ? Number(longitude) : null;
        await registerHospital({
          hospitalName: hospitalName.trim(),
          contactPerson: contactPerson.trim(),
          email: email.trim(),
          phone: phone.trim(),
          address: address.trim(),
          city: city.trim() || undefined,
          state: state.trim() || undefined,
          postalCode: postalCode.trim() || undefined,
          password,
          sheetUrl: sheetUrl.trim(),
          sheetMapping,
          latitude: latNum !== null && !Number.isNaN(latNum) ? latNum : null,
          longitude: lonNum !== null && !Number.isNaN(lonNum) ? lonNum : null,
        });
        setHospitalSubmitted(true);
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Registration failed. Please verify your details.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1.5rem' }}>
      <div style={{ width: '100%', maxWidth: '520px', background: '#ffffff', borderRadius: '0.75rem', border: '1px solid #e2e6da', boxShadow: '0 4px 16px rgba(44, 53, 48, 0.06)', padding: '2rem' }}>
        {/* LifeLink Brand Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', marginBottom: '1.5rem' }}>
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

        {hospitalSubmitted ? (
          <div style={{ textAlign: 'center', padding: '1rem 0' }}>
            <div style={{ width: '56px', height: '56px', borderRadius: '9999px', background: '#d3e6d5', color: '#5c8a66', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1rem' }}>
              <CheckCircle2 size={28} />
            </div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#2c3530', margin: '0 0 0.5rem' }}>
              Hospital registration submitted successfully.
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#535f56', lineHeight: 1.55, marginBottom: '1.5rem' }}>
              Your application is pending administrator approval. You will be able to access hospital services once your registration has been approved.
            </p>
            <Link
              to="/login"
              style={{
                display: 'inline-block',
                width: '100%',
                padding: '0.7rem 1rem',
                borderRadius: '0.5rem',
                background: '#657166',
                color: '#ffffff',
                fontWeight: 600,
                fontSize: '0.875rem',
                textDecoration: 'none',
                boxSizing: 'border-box',
              }}
            >
              Return to Login
            </Link>
          </div>
        ) : (
          <>
            <div style={{ marginBottom: '1.25rem' }}>
              <h1 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#2c3530', margin: '0 0 0.3rem' }}>
                Create an Account
              </h1>
              <p style={{ fontSize: '0.875rem', color: '#657166', margin: 0 }}>
                Join LifeLink as a requester or register your healthcare facility.
              </p>
            </div>

            {/* Register As Selector */}
            <div style={{ marginBottom: '1.25rem' }}>
              <span style={{ display: 'block', fontSize: '0.8rem', fontWeight: 700, color: '#434e46', marginBottom: '0.45rem' }}>
                Register as
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                <button
                  type="button"
                  onClick={() => handleRoleSwitch('USER')}
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderRadius: '0.5rem',
                    border: registerAs === 'USER' ? '2px solid #657166' : '1px solid #cfd6c4',
                    background: registerAs === 'USER' ? '#eaf0e8' : '#ffffff',
                    color: registerAs === 'USER' ? '#545f55' : '#535f56',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <User size={16} /> Normal User
                </button>
                <button
                  type="button"
                  onClick={() => handleRoleSwitch('HOSPITAL')}
                  style={{
                    padding: '0.65rem 0.75rem',
                    borderRadius: '0.5rem',
                    border: registerAs === 'HOSPITAL' ? '2px solid #657166' : '1px solid #cfd6c4',
                    background: registerAs === 'HOSPITAL' ? '#eaf0e8' : '#ffffff',
                    color: registerAs === 'HOSPITAL' ? '#545f55' : '#535f56',
                    fontWeight: 600,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '0.45rem',
                  }}
                >
                  <Building2 size={16} /> Hospital
                </button>
              </div>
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
                  marginBottom: '1.15rem',
                }}
              >
                <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: '0.1rem' }} />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleSubmit} noValidate>
              {registerAs === 'USER' ? (
                <>
                  <div style={{ marginBottom: '0.9rem' }}>
                    <label htmlFor="reg-fullname" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                      Full Name
                    </label>
                    <input
                      id="reg-fullname"
                      type="text"
                      required
                      minLength={2}
                      placeholder="Enter your full name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.875rem', boxSizing: 'border-box' }}
                    />
                  </div>
                </>
              ) : (
                <>
                  <div style={{ marginBottom: '0.9rem' }}>
                    <label htmlFor="reg-hosp-name" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                      Hospital / Facility Name
                    </label>
                    <input
                      id="reg-hosp-name"
                      type="text"
                      required
                      minLength={2}
                      placeholder="e.g. City General Hospital"
                      value={hospitalName}
                      onChange={(e) => setHospitalName(e.target.value)}
                      style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.875rem', boxSizing: 'border-box' }}
                    />
                  </div>
                  <div style={{ marginBottom: '0.9rem' }}>
                    <label htmlFor="reg-contact-person" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                      Contact Person&apos;s Name
                    </label>
                    <input
                      id="reg-contact-person"
                      type="text"
                      required
                      minLength={2}
                      placeholder="Primary coordinator name"
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                      style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.875rem', boxSizing: 'border-box' }}
                    />
                  </div>
                </>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.9rem' }}>
                <div>
                  <label htmlFor="reg-email" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                    Email Address
                  </label>
                  <input
                    id="reg-email"
                    type="email"
                    required
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.875rem', boxSizing: 'border-box' }}
                  />
                </div>
                <div>
                  <label htmlFor="reg-phone" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                    Phone Number
                  </label>
                  <input
                    id="reg-phone"
                    type="tel"
                    required
                    minLength={7}
                    placeholder="+91 98XXXXXXXX"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.875rem', boxSizing: 'border-box' }}
                  />
                </div>
              </div>

              {registerAs === 'USER' ? (
                <div style={{ marginBottom: '0.9rem' }}>
                  <label htmlFor="reg-user-city" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                    City / Location (Optional)
                  </label>
                  <input
                    id="reg-user-city"
                    type="text"
                    placeholder="Your city"
                    value={userCity}
                    onChange={(e) => setUserCity(e.target.value)}
                    style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.875rem', boxSizing: 'border-box' }}
                  />
                </div>
              ) : (
                <>
                  <div style={{ marginBottom: '0.9rem' }}>
                    <label htmlFor="reg-address" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                      Facility Address
                    </label>
                    <input
                      id="reg-address"
                      type="text"
                      required
                      minLength={5}
                      placeholder="Street address"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.875rem', boxSizing: 'border-box' }}
                    />
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0.65rem', marginBottom: '0.9rem' }}>
                    <div>
                      <label htmlFor="reg-city" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                        City
                      </label>
                      <input
                        id="reg-city"
                        type="text"
                        required
                        placeholder="City"
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        style={{ width: '100%', padding: '0.58rem 0.65rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-state" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                        State
                      </label>
                      <input
                        id="reg-state"
                        type="text"
                        required
                        placeholder="State"
                        value={state}
                        onChange={(e) => setState(e.target.value)}
                        style={{ width: '100%', padding: '0.58rem 0.65rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', boxSizing: 'border-box' }}
                      />
                    </div>
                    <div>
                      <label htmlFor="reg-postal" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                        Postal Code
                      </label>
                      <input
                        id="reg-postal"
                        type="text"
                        required
                        placeholder="Postal code"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        style={{ width: '100%', padding: '0.58rem 0.65rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', boxSizing: 'border-box' }}
                      />
                    </div>
                  </div>

                  {/* Hospital Coordinates Confirmation */}
                  <div style={{ border: '1px solid #e2e6da', borderRadius: '0.5rem', padding: '0.75rem', background: '#f8f4ee', marginBottom: '0.9rem' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem', marginBottom: '0.5rem' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#434e46', display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <MapPin size={14} color="#2e6e7b" /> Hospital Location Coordinates
                      </span>
                      <div style={{ display: 'flex', gap: '0.4rem' }}>
                        <button
                          type="button"
                          className="ll-btn ll-btn-secondary"
                          style={{ padding: '0.25rem 0.55rem', fontSize: '0.74rem' }}
                          disabled={geocoding || !address.trim()}
                          onClick={async () => {
                            setGeocoding(true);
                            try {
                              const coords = await apiClient.geocodeAddress({ address, city, state, postalCode });
                              if (coords) {
                                setLatitude(String(coords.latitude));
                                setLongitude(String(coords.longitude));
                              }
                            } finally {
                              setGeocoding(false);
                            }
                          }}
                        >
                          {geocoding ? 'Geocoding...' : 'Detect from Address'}
                        </button>
                        <button
                          type="button"
                          className="ll-btn ll-btn-secondary"
                          style={{ padding: '0.25rem 0.55rem', fontSize: '0.74rem' }}
                          onClick={async () => {
                            const c = await requestLocation();
                            if (c) {
                              setLatitude(String(c.latitude));
                              setLongitude(String(c.longitude));
                            }
                          }}
                        >
                          Pin Current GPS
                        </button>
                      </div>
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.65rem' }}>
                      <input
                        id="reg-lat"
                        type="number"
                        step="any"
                        placeholder="Latitude (e.g. 27.7172)"
                        value={latitude}
                        onChange={(e) => setLatitude(e.target.value)}
                        style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '0.45rem', border: '1px solid #cfd6c4', fontSize: '0.82rem', boxSizing: 'border-box', background: '#ffffff' }}
                      />
                      <input
                        id="reg-lon"
                        type="number"
                        step="any"
                        placeholder="Longitude (e.g. 85.3240)"
                        value={longitude}
                        onChange={(e) => setLongitude(e.target.value)}
                        style={{ width: '100%', padding: '0.5rem 0.65rem', borderRadius: '0.45rem', border: '1px solid #cfd6c4', fontSize: '0.82rem', boxSizing: 'border-box', background: '#ffffff' }}
                      />
                    </div>
                  </div>

                  <GoogleSheetConfigSection
                    sheetUrl={sheetUrl}
                    onSheetUrlChange={setSheetUrl}
                    mapping={sheetMapping}
                    onMappingChange={setSheetMapping}
                    preview={sheetPreview}
                    onPreviewChange={setSheetPreview}
                    required
                  />
                </>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div>
                  <label htmlFor="reg-password" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                    Password
                  </label>
                  <div style={{ position: 'relative' }}>
                    <input
                      id="reg-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      placeholder="Min 8 chars, A-z & 0-9"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      style={{ width: '100%', padding: '0.58rem 2.2rem 0.58rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', boxSizing: 'border-box' }}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      style={{ position: 'absolute', right: '0.55rem', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 'none', color: '#657166', cursor: 'pointer', display: 'flex' }}
                    >
                      {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="reg-confirm-password" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#434e46', marginBottom: '0.3rem' }}>
                    Confirm Password
                  </label>
                  <input
                    id="reg-confirm-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={8}
                    placeholder="Re-enter password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    style={{ width: '100%', padding: '0.58rem 0.75rem', borderRadius: '0.5rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', boxSizing: 'border-box' }}
                  />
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
                {isLoading ? 'Creating Account...' : (
                  <>
                    {registerAs === 'USER' ? 'Register Account' : 'Submit Hospital Registration'} <ArrowRight size={16} />
                  </>
                )}
              </button>
            </form>

            {registerAs === 'USER' && (
              <div style={{ marginTop: '1.15rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginBottom: '0.9rem' }}>
                  <div style={{ flex: 1, height: '1px', background: '#e2e6da' }} />
                  <span style={{ fontSize: '0.75rem', color: '#657166', fontWeight: 600 }}>OR</span>
                  <div style={{ flex: 1, height: '1px', background: '#e2e6da' }} />
                </div>
                <GoogleSignInButton
                  mode="signup"
                  onSuccess={() => navigate('/dashboard')}
                  onError={(msg) => setErrorMsg(msg)}
                />
              </div>
            )}

            <div style={{ marginTop: '1.5rem', paddingTop: '1.25rem', borderTop: '1px solid #e2e6da', textAlign: 'center', fontSize: '0.875rem', color: '#535f56' }}>
              Already have an account?{' '}
              <Link to="/login" style={{ color: '#657166', fontWeight: 600, textDecoration: 'none' }}>
                Login
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
