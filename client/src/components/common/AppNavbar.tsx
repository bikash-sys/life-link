import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Activity,
  LogOut,
  User,
  Shield,
  Droplet,
  Pill,
  GitPullRequest,
  Users,
  Building2,
  Settings,
  PlusCircle,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

export const AppNavbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const isActive = (path: string) => location.pathname === path;

  return (
    <header
      className="app-header"
      style={{
        padding: '0.75rem 1.5rem',
        background: 'rgba(255, 255, 255, 0.72)',
        borderBottom: '1px solid #e2e6da',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        zIndex: 100,
        flexWrap: 'wrap',
        gap: '0.75rem',
      }}
    >
      {/* Brand + Role Nav */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
        <Link
          to={user?.role === 'ADMIN' ? '/admin' : user?.role === 'HOSPITAL' ? '/hospital' : '/dashboard'}
          style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', textDecoration: 'none' }}
        >
          <div
            style={{
              background: '#657166',
              color: '#ffffff',
              padding: '0.4rem',
              borderRadius: '0.5rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Activity size={20} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: '1.1rem', color: '#2c3530', letterSpacing: '-0.025em', lineHeight: 1 }}>
              LifeLink
            </div>
            <div style={{ fontSize: '0.7rem', color: '#657166', fontWeight: 500 }}>Health Network</div>
          </div>
        </Link>

        <nav aria-label="Primary navigation" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
          {user?.role === 'ADMIN' && (
            <>
              <Link
                to="/admin"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/admin') ? '#657166' : '#535f56',
                  background: isActive('/admin') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Shield size={15} /> Dashboard
              </Link>
              <Link
                to="/admin/users"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/admin/users') ? '#657166' : '#535f56',
                  background: isActive('/admin/users') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Users size={15} /> Users
              </Link>
              <Link
                to="/admin?tab=hospitals"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: location.search.includes('hospitals') ? '#657166' : '#535f56',
                  background: location.search.includes('hospitals') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Building2 size={15} /> Hospitals
              </Link>
              <Link
                to="/admin/requests"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/admin/requests') ? '#657166' : '#535f56',
                  background: isActive('/admin/requests') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <GitPullRequest size={15} /> Requests
              </Link>
              <Link
                to="/blood-inventory"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/blood-inventory') ? '#657166' : '#535f56',
                  background: isActive('/blood-inventory') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Droplet size={15} /> Blood Inventory
              </Link>
              <Link
                to="/medicine-inventory"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/medicine-inventory') ? '#657166' : '#535f56',
                  background: isActive('/medicine-inventory') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Pill size={15} /> Medicine Inventory
              </Link>
              <Link
                to="/admin/settings"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/admin/settings') ? '#657166' : '#535f56',
                  background: isActive('/admin/settings') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Settings size={15} /> Account Settings
              </Link>
            </>
          )}

          {user?.role === 'USER' && (
            <>
              <Link
                to="/dashboard"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/dashboard') ? '#657166' : '#535f56',
                  background: isActive('/dashboard') ? '#eaf0e8' : 'transparent',
                }}
              >
                Dashboard
              </Link>
              <Link
                to="/availability/blood"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/availability/blood') ? '#657166' : '#535f56',
                  background: isActive('/availability/blood') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Droplet size={15} /> Search Blood
              </Link>
              <Link
                to="/availability/medicine"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/availability/medicine') ? '#657166' : '#535f56',
                  background: isActive('/availability/medicine') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Pill size={15} /> Search Medicines
              </Link>
              <Link
                to="/requests/new"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/requests/new') ? '#657166' : '#535f56',
                  background: isActive('/requests/new') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <PlusCircle size={15} /> Raise Request
              </Link>
              <Link
                to="/my-requests"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/my-requests') ? '#657166' : '#535f56',
                  background: isActive('/my-requests') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <GitPullRequest size={15} /> My Requests
              </Link>
              <Link
                to="/profile"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/profile') ? '#657166' : '#535f56',
                  background: isActive('/profile') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <User size={15} /> My Account
              </Link>
            </>
          )}

          {(user?.role === 'HOSPITAL' || user?.role === 'FACILITY_STAFF') && (
            <>
              <Link
                to="/hospital"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/hospital') && !location.search ? '#657166' : '#535f56',
                  background: isActive('/hospital') && !location.search ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Building2 size={15} /> Dashboard
              </Link>
              <Link
                to="/blood-inventory"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/blood-inventory') ? '#657166' : '#535f56',
                  background: isActive('/blood-inventory') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Droplet size={15} /> Blood Inventory
              </Link>
              <Link
                to="/medicine-inventory"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/medicine-inventory') ? '#657166' : '#535f56',
                  background: isActive('/medicine-inventory') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Pill size={15} /> Medicine Inventory
              </Link>
              <Link
                to="/hospital?tab=requests"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: location.search.includes('requests') ? '#657166' : '#535f56',
                  background: location.search.includes('requests') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <GitPullRequest size={15} /> Requests
              </Link>
              <Link
                to="/hospital?tab=profile"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: location.search.includes('profile') ? '#657166' : '#535f56',
                  background: location.search.includes('profile') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Building2 size={15} /> Facility Profile
              </Link>
              <Link
                to="/profile"
                style={{
                  padding: '0.4rem 0.75rem',
                  borderRadius: '0.375rem',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  textDecoration: 'none',
                  color: isActive('/profile') ? '#657166' : '#535f56',
                  background: isActive('/profile') ? '#eaf0e8' : 'transparent',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                }}
              >
                <Settings size={15} /> Account Settings
              </Link>
            </>
          )}
        </nav>
      </div>

      {/* Right User Bar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#36403a' }}>
            {user?.fullName || user?.name || user?.email}
          </div>
          <div style={{ fontSize: '0.72rem', color: '#657166' }}>
            <span
              style={{
                display: 'inline-block',
                padding: '0.1rem 0.4rem',
                borderRadius: '0.25rem',
                fontSize: '0.68rem',
                fontWeight: 700,
                background:
                  user?.role === 'ADMIN' ? '#daebe3' : user?.role === 'HOSPITAL' ? '#e4f2f5' : '#f2f5ef',
                color: user?.role === 'ADMIN' ? '#48524a' : user?.role === 'HOSPITAL' ? '#2e6e7b' : '#535f56',
              }}
            >
              {user?.role}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={handleLogout}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.35rem',
            padding: '0.45rem 0.75rem',
            border: '1px solid #cfd6c4',
            borderRadius: '0.375rem',
            background: '#ffffff',
            color: '#b8503a',
            fontSize: '0.82rem',
            fontWeight: 600,
            cursor: 'pointer',
          }}
          title="Sign out"
        >
          <LogOut size={15} /> Sign Out
        </button>
      </div>
    </header>
  );
};
