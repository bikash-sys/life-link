import React, { useState } from 'react';
import { AppNavbar } from '../../components/common/AppNavbar';
import { useAuth } from '../../context/AuthContext';
import { apiClient } from '../../api/client';
import { Check, AlertCircle } from 'lucide-react';

export const UserProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();

  const [fullName, setFullName] = useState(user?.fullName || user?.name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSuccess, setProfileSuccess] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setProfileLoading(true);
    setProfileSuccess(null);
    setProfileError(null);
    try {
      await apiClient.updateMyProfile({ fullName, phone });
      setProfileSuccess('Profile updated successfully.');
      await refreshUser();
    } catch (err: any) {
      setProfileError(err.message || 'Failed to update profile.');
    } finally {
      setProfileLoading(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordLoading(true);
    setPasswordSuccess(null);
    setPasswordError(null);

    if (newPassword !== confirmPassword) {
      setPasswordError('New passwords do not match.');
      setPasswordLoading(false);
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError('Password must be at least 8 characters long.');
      setPasswordLoading(false);
      return;
    }

    try {
      await apiClient.changeMyPassword(currentPassword, newPassword);
      setPasswordSuccess('Password changed successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setPasswordError(err.message || 'Failed to change password.');
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />

      <main style={{ maxWidth: '800px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', margin: '0 0 0.5rem' }}>
          My Account Profile
        </h1>
        <p style={{ color: '#657166', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
          Manage your personal information and login credentials.
        </p>

        <div style={{ background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e6da', padding: '1rem 1.5rem', marginBottom: '1.5rem', display: 'flex', gap: '2rem', fontSize: '0.85rem' }}>
          <div>
            <span style={{ color: '#657166', display: 'block', fontSize: '0.72rem' }}>Account Role</span>
            <strong>{user?.role}</strong>
          </div>
          <div>
            <span style={{ color: '#657166', display: 'block', fontSize: '0.72rem' }}>Account Status</span>
            <strong style={{ color: '#5c8a66' }}>{user?.status || 'ACTIVE'}</strong>
          </div>
          {user?.createdAt && (
            <div>
              <span style={{ color: '#657166', display: 'block', fontSize: '0.72rem' }}>Member Since</span>
              <strong>{new Date(user.createdAt).toLocaleDateString()}</strong>
            </div>
          )}
        </div>

        {/* Profile Card */}
        <div style={{ background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e6da', padding: '1.5rem', marginBottom: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#2c3530', margin: '0 0 1rem' }}>Personal Details</h2>

          {profileSuccess && (
            <div style={{ padding: '0.75rem', borderRadius: '0.375rem', background: '#e5f0e6', color: '#3e6648', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Check size={16} /> {profileSuccess}
            </div>
          )}
          {profileError && (
            <div style={{ padding: '0.75rem', borderRadius: '0.375rem', background: '#fbeae3', color: '#b8503a', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={16} /> {profileError}
            </div>
          )}

          <form onSubmit={handleUpdateProfile}>
            <div style={{ marginBottom: '1rem' }}>
              <label htmlFor="user-email" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#434e46', marginBottom: '0.35rem' }}>Email Address</label>
              <input id="user-email" type="email" disabled value={user?.email || ''} style={{ width: '100%', padding: '0.55rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', background: '#f2f5ef', color: '#657166' }} />
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label htmlFor="user-fullname" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#434e46', marginBottom: '0.35rem' }}>Full Name</label>
              <input id="user-fullname" type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} style={{ width: '100%', padding: '0.55rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.875rem' }} />
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label htmlFor="user-phone" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#434e46', marginBottom: '0.35rem' }}>Phone Number</label>
              <input id="user-phone" type="text" required value={phone} onChange={(e) => setPhone(e.target.value)} style={{ width: '100%', padding: '0.55rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.875rem' }} />
            </div>

            <button type="submit" disabled={profileLoading} style={{ padding: '0.55rem 1.25rem', borderRadius: '0.375rem', background: '#d0694f', color: '#ffffff', border: 'none', fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer' }}>
              {profileLoading ? 'Saving...' : 'Save Profile Changes'}
            </button>
          </form>
        </div>

        {/* Password Card */}
        <div style={{ background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e6da', padding: '1.5rem' }}>
          <h2 style={{ fontSize: '1.15rem', fontWeight: 700, color: '#2c3530', margin: '0 0 1rem' }}>Change Password</h2>

          {passwordSuccess && (
            <div style={{ padding: '0.75rem', borderRadius: '0.375rem', background: '#e5f0e6', color: '#3e6648', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Check size={16} /> {passwordSuccess}
            </div>
          )}
          {passwordError && (
            <div style={{ padding: '0.75rem', borderRadius: '0.375rem', background: '#fbeae3', color: '#b8503a', fontSize: '0.85rem', marginBottom: '1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <AlertCircle size={16} /> {passwordError}
            </div>
          )}

          <form onSubmit={handleChangePassword}>
            <div style={{ marginBottom: '1rem' }}>
              <label htmlFor="user-cur-pwd" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#434e46', marginBottom: '0.35rem' }}>Current Password</label>
              <input id="user-cur-pwd" type="password" required value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} style={{ width: '100%', padding: '0.55rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.875rem' }} />
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label htmlFor="user-new-pwd" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#434e46', marginBottom: '0.35rem' }}>New Password</label>
              <input id="user-new-pwd" type="password" required value={newPassword} onChange={(e) => setNewPassword(e.target.value)} placeholder="At least 8 characters" style={{ width: '100%', padding: '0.55rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.875rem' }} />
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label htmlFor="user-conf-pwd" style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: '#434e46', marginBottom: '0.35rem' }}>Confirm New Password</label>
              <input id="user-conf-pwd" type="password" required value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} style={{ width: '100%', padding: '0.55rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.875rem' }} />
            </div>

            <button type="submit" disabled={passwordLoading} style={{ padding: '0.55rem 1.25rem', borderRadius: '0.375rem', background: '#2c3530', color: '#ffffff', border: 'none', fontWeight: 600, fontSize: '0.875rem', cursor: 'pointer' }}>
              {passwordLoading ? 'Updating Password...' : 'Update Password'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};
