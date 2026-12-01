import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Activity,
  LayoutDashboard,
  Droplet,
  Pill,
  GitPullRequest,
  Building2,
  ScrollText,
  Settings,
  LogOut,
  LogIn,
  ShieldCheck,
  X,
  User,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  activeNav?: string;
  onSelectNav?: (navId: string) => void;
}

const ROUTE_MAP: Record<string, string> = {
  dashboard: '/dashboard',
  'blood-inventory': '/blood-inventory',
  'medicine-inventory': '/medicine-inventory',
  requests: '/requests',
  facilities: '/facilities',
  'activity-logs': '/activity',
  settings: '/settings',
  admin: '/admin',
};

export const Sidebar: React.FC<SidebarProps> = ({
  isOpen,
  onClose,
  activeNav = 'dashboard',
  onSelectNav,
}) => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  const navigationItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'blood-inventory', label: 'Blood Inventory', icon: Droplet },
    { id: 'medicine-inventory', label: 'Medicine Inventory', icon: Pill },
    { id: 'requests', label: 'Requests', icon: GitPullRequest },
    { id: 'facilities', label: 'Facilities', icon: Building2 },
    { id: 'activity-logs', label: 'Activity / Logs', icon: ScrollText },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  if (user?.role === 'ADMIN') {
    navigationItems.push({
      id: 'admin',
      label: 'Admin Approvals',
      icon: ShieldCheck,
    });
  }

  const handleNavClick = (id: string) => {
    const targetRoute = ROUTE_MAP[id];
    if (targetRoute) {
      navigate(targetRoute);
    }

    if (onSelectNav) {
      onSelectNav(id);
    }

    if (isOpen) {
      onClose();
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <>
      {isOpen && (
        <div
          className="sidebar-backdrop"
          onClick={onClose}
          aria-hidden="true"
        />
      )}

      <aside className={`app-sidebar ${isOpen ? 'sidebar-open' : ''}`} aria-label="Main Navigation">
        {/* Brand Header */}
        <div className="sidebar-brand">
          <div className="brand-logo-container">
            <Activity className="brand-logo-icon" size={22} />
          </div>
          <div className="brand-text-container">
            <span className="brand-title-text">LifeLink</span>
            <span className="brand-tagline-text">Blood & Medicine Network</span>
          </div>
          <button
            type="button"
            className="mobile-close-btn"
            onClick={onClose}
            aria-label="Close navigation sidebar"
          >
            <X size={20} />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="sidebar-nav">
          <div className="nav-group-title">MAIN NAVIGATION</div>
          <ul className="nav-list">
            {navigationItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeNav === item.id;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    className={`nav-link ${isActive ? 'nav-link-active' : ''}`}
                    onClick={() => handleNavClick(item.id)}
                    aria-current={isActive ? 'page' : undefined}
                  >
                    <Icon className="nav-icon" size={18} />
                    <span className="nav-label">{item.label}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* User Profile & Auth Action Footer */}
        <div className="sidebar-footer">
          <div className="user-profile-card">
            <div className="user-avatar" aria-hidden="true">
              <User size={18} />
            </div>
            <div className="user-info">
              <span className="user-name">{user ? user.name : 'Public Visitor'}</span>
              <span className="user-facility" title={user?.facilityName || 'Guest Read Access'}>
                {user ? user.facilityName || user.role : 'Sign in for full access'}
              </span>
            </div>
          </div>

          {user ? (
            <button
              type="button"
              className="btn-logout"
              onClick={handleLogout}
              title="Log out from LifeLink"
            >
              <LogOut size={16} />
              <span>Sign Out</span>
            </button>
          ) : (
            <button
              type="button"
              className="btn-logout"
              onClick={() => navigate('/login')}
              title="Sign in to LifeLink"
            >
              <LogIn size={16} />
              <span>Sign In</span>
            </button>
          )}
        </div>
      </aside>
    </>
  );
};
