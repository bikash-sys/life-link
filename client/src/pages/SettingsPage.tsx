import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  User,
  Lock,
  CheckCircle2,
  AlertTriangle,
  LogIn,
  LogOut,
  Save,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';

export const SettingsPage: React.FC = () => {
  const { user, refreshProfile, updateLocalUser, logout } = useAuth();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [address, setAddress] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setFullName(user.name || '');
    setPhone(user.phone || '');
    setContactPerson(user.contactPerson || '');
    setAddress(user.address || '');

    void refreshProfile().then((fresh) => {
      if (fresh) {
        setFullName(fresh.name || '');
        setPhone(fresh.phone || '');
        setContactPerson(fresh.contactPerson || '');
        setAddress(fresh.address || '');
      }
    }).catch(() => {
      // Keep cached user profile if offline
    });
  }, [user?.id]);

  const handleProfileSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);
    setProfileSuccess(null);

    if (fullName.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }
    if (phone.trim().length < 7) {
      setProfileError('Phone number must be at least 7 characters.');
      return;
    }

    setProfileSaving(true);
    try {
      const payload: {
        fullName?: string;
        phone?: string;
        contactPerson?: string;
        address?: string;
      } = {
        fullName: fullName.trim(),
        phone: phone.trim(),
      };
      if (user?.role === 'HOSPITAL') {
        if (contactPerson.trim()) payload.contactPerson = contactPerson.trim();
        if (address.trim()) payload.address = address.trim();
      }
      const updated = await apiClient.updateProfile(payload);
      updateLocalUser(updated);
      setProfileSuccess('Account profile updated and saved.');
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword || !newPassword) {
      setPasswordError('Please fill in your current and new password.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setPasswordSaving(true);
    try {
      await apiClient.changePassword({ currentPassword, newPassword });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setPasswordSuccess('Password updated successfully.');
    } catch (err) {
      setPasswordError(err instanceof Error ? err.message : 'Failed to change password.');
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <AppLayout
      activeNav="settings"
      title="Account Settings"
      subtitle="Manage your LifeLink user profile, security credentials, and active session."
    >
      <div className="page-header-row" style={{ marginBottom: '1.25rem' }}>
        <nav className="breadcrumb-nav" aria-label="Breadcrumb">
          <ol className="breadcrumb-list">
            <li className="breadcrumb-item">
              <Link to="/dashboard" className="breadcrumb-link">Dashboard</Link>
            </li>
            <li className="breadcrumb-separator" aria-hidden="true">
              <ChevronRight size={14} />
            </li>
            <li className="breadcrumb-item breadcrumb-current" aria-current="page">
              Settings
            </li>
          </ol>
        </nav>
      </div>

      {!user ? (
        <section className="panel-card" style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
          <User size={36} color="#2563eb" style={{ margin: '0 auto 0.75rem' }} />
          <h2 className="panel-title">Sign In to Manage Settings</h2>
          <p className="panel-subtitle" style={{ maxWidth: '460px', margin: '0.5rem auto 1.25rem' }}>
            You are currently viewing public availability. Sign in to view your account details, update contact information, or change your password.
          </p>
          <button
            type="button"
            className="btn-primary-action"
            onClick={() => navigate('/login')}
            style={{ margin: '0 auto' }}
          >
            <LogIn size={16} />
            <span>Sign In</span>
          </button>
        </section>
      ) : (
        <div className="dashboard-split-grid">
          {/* Profile Settings Card */}
          <section className="panel-card split-grid-primary">
            <div className="panel-header-row">
              <div>
                <h2 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <User size={18} /> Profile Information
                </h2>
                <p className="panel-subtitle">Role: <strong>{user.role}</strong> · Email: <strong>{user.email}</strong></p>
              </div>
              {user.approvalStatus && (
                <span className="status-badge badge-healthy size-sm">{user.approvalStatus}</span>
              )}
            </div>

            {profileSuccess && (
              <div className="admin-alert-banner alert-success" role="status">
                <CheckCircle2 size={16} /> <span>{profileSuccess}</span>
              </div>
            )}
            {profileError && (
              <div className="admin-alert-banner alert-danger" role="alert">
                <AlertTriangle size={16} /> <span>{profileError}</span>
              </div>
            )}

            <form onSubmit={handleProfileSubmit} className="modal-form" style={{ padding: 0 }}>
              <div className="form-field">
                <label htmlFor="settings-email" className="field-label">Email Address (Read Only)</label>
                <input
                  id="settings-email"
                  type="email"
                  className="field-input"
                  value={user.email}
                  disabled
                />
              </div>

              <div className="form-grid-2col">
                <div className="form-field">
                  <label htmlFor="settings-fullname" className="field-label">Full Name *</label>
                  <input
                    id="settings-fullname"
                    type="text"
                    className="field-input"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-field">
                  <label htmlFor="settings-phone" className="field-label">Phone Number *</label>
                  <input
                    id="settings-phone"
                    type="tel"
                    className="field-input"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>
              </div>

              {user.role === 'HOSPITAL' && (
                <div className="form-grid-2col">
                  <div className="form-field">
                    <label htmlFor="settings-contact" className="field-label">Contact Person</label>
                    <input
                      id="settings-contact"
                      type="text"
                      className="field-input"
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                    />
                  </div>
                  <div className="form-field">
                    <label htmlFor="settings-address" className="field-label">Hospital Address</label>
                    <input
                      id="settings-address"
                      type="text"
                      className="field-input"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                    />
                  </div>
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1rem' }}>
                <button
                  type="button"
                  className="btn-danger-action"
                  onClick={() => {
                    logout();
                    navigate('/login');
                  }}
                >
                  <LogOut size={15} />
                  <span>Sign Out</span>
                </button>

                <button type="submit" className="btn-primary-action" disabled={profileSaving}>
                  <Save size={15} />
                  <span>{profileSaving ? 'Saving...' : 'Save Profile'}</span>
                </button>
              </div>
            </form>
          </section>

          {/* Change Password Card */}
          <section className="panel-card split-grid-secondary">
            <div className="panel-header-row">
              <div>
                <h2 className="panel-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <Lock size={18} /> Security & Password
                </h2>
                <p className="panel-subtitle">Update your account password securely</p>
              </div>
            </div>

            {passwordSuccess && (
              <div className="admin-alert-banner alert-success" role="status">
                <CheckCircle2 size={16} /> <span>{passwordSuccess}</span>
              </div>
            )}
            {passwordError && (
              <div className="admin-alert-banner alert-danger" role="alert">
                <AlertTriangle size={16} /> <span>{passwordError}</span>
              </div>
            )}

            <form onSubmit={handlePasswordSubmit} className="modal-form" style={{ padding: 0 }}>
              <div className="form-field">
                <label htmlFor="settings-curr-pw" className="field-label">Current Password *</label>
                <input
                  id="settings-curr-pw"
                  type="password"
                  className="field-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="settings-new-pw" className="field-label">New Password *</label>
                <input
                  id="settings-new-pw"
                  type="password"
                  className="field-input"
                  placeholder="Min 8 chars, upper, lower, number"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>

              <div className="form-field">
                <label htmlFor="settings-confirm-pw" className="field-label">Confirm New Password *</label>
                <input
                  id="settings-confirm-pw"
                  type="password"
                  className="field-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                <button type="submit" className="btn-primary-action" disabled={passwordSaving}>
                  <Lock size={15} />
                  <span>{passwordSaving ? 'Updating...' : 'Change Password'}</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </AppLayout>
  );
};
