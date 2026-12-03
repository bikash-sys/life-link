import React, { useState, useEffect } from 'react';
import { AppNavbar } from '../../components/common/AppNavbar';
import { apiClient } from '../../api/client';
import { Search, RefreshCw, X, KeyRound, Edit3 } from 'lucide-react';

export const AdminUsersPage: React.FC = () => {
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');

  // User detail modal
  const [selectedUser, setSelectedUser] = useState<any | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [detailData, setDetailData] = useState<any | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Edit user fields
  const [isEditing, setIsEditing] = useState(false);
  const [editFullName, setEditFullName] = useState('');
  const [editPhone, setEditPhone] = useState('');

  // Reset password fields
  const [showResetPwd, setShowResetPwd] = useState(false);
  const [resetPasswordInput, setResetPasswordInput] = useState('');

  const loadUsers = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.listUsers({
        search: search.trim() || undefined,
        role: roleFilter || undefined,
        status: statusFilter || undefined,
        createdFrom: createdFrom || undefined,
        createdTo: createdTo || undefined,
      });
      setUsers(res.data);
    } catch (err: any) {
      setError(err.message || 'Failed to load users');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, [roleFilter, statusFilter, createdFrom, createdTo]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void loadUsers();
  };

  const openUserDetails = async (user: any) => {
    setSelectedUser(user);
    setEditFullName(user.fullName || '');
    setEditPhone(user.phone || '');
    setIsEditing(false);
    setShowResetPwd(false);
    setResetPasswordInput('');
    setLoadingDetail(true);
    setActionError(null);
    setActionSuccess(null);
    try {
      const data = await apiClient.getUserDetails(user.id);
      setDetailData(data);
    } catch (err: any) {
      setActionError(err.message || 'Failed to load user details');
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      const updated = await apiClient.updateUser(selectedUser.id, {
        fullName: editFullName,
        phone: editPhone,
      });
      setSelectedUser(updated);
      setIsEditing(false);
      setActionSuccess('User account information updated.');
      await loadUsers();
    } catch (err: any) {
      setActionError(err.message || 'Failed to update user');
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    setActionError(null);
    setActionSuccess(null);
    try {
      await apiClient.resetUserPassword(selectedUser.id, resetPasswordInput);
      setShowResetPwd(false);
      setResetPasswordInput('');
      setActionSuccess('Account password has been securely reset.');
    } catch (err: any) {
      setActionError(err.message || 'Failed to reset password');
    }
  };

  const handleToggleStatus = async (user: any) => {
    const newStatus = (user.status || 'ACTIVE') === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    setActionError(null);
    setActionSuccess(null);
    try {
      await apiClient.updateUser(user.id, { status: newStatus });
      setActionSuccess(`User status changed to ${newStatus}`);
      await loadUsers();
      if (selectedUser?.id === user.id) {
        await openUserDetails({ ...user, status: newStatus });
      }
    } catch (err: any) {
      setActionError(err.message || 'Failed to update user status');
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('Are you sure you want to permanently delete this user? This action cannot be undone.')) {
      return;
    }
    setActionError(null);
    try {
      await apiClient.deleteUser(userId);
      setSelectedUser(null);
      await loadUsers();
    } catch (err: any) {
      setActionError(err.message || 'Failed to delete user');
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1200px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', margin: 0 }}>User Management</h1>
            <p style={{ color: '#657166', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              Search, filter, inspect request histories, and manage registered platform accounts.
            </p>
          </div>
          <button
            onClick={() => void loadUsers()}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.5rem 0.85rem',
              borderRadius: '0.375rem',
              background: '#ffffff',
              border: '1px solid #cfd6c4',
              color: '#535f56',
              fontWeight: 600,
              fontSize: '0.85rem',
              cursor: 'pointer',
            }}
          >
            <RefreshCw size={15} /> Refresh
          </button>
        </div>

        {/* Filters & Search */}
        <div style={{ background: '#ffffff', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #e2e6da', marginBottom: '1.5rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'flex-end' }}>
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', flex: 1, minWidth: '240px', gap: '0.5rem' }}>
            <div style={{ position: 'relative', flex: 1 }}>
              <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: '#949e95' }} />
              <input
                type="text"
                aria-label="Search users"
                placeholder="Search by name, email, phone, or user ID..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                style={{
                  width: '100%',
                  padding: '0.55rem 0.75rem 0.55rem 2.25rem',
                  borderRadius: '0.375rem',
                  border: '1px solid #cfd6c4',
                  fontSize: '0.875rem',
                }}
              />
            </div>
            <button
              type="submit"
              style={{
                padding: '0.55rem 1rem',
                borderRadius: '0.375rem',
                background: '#657166',
                color: '#ffffff',
                border: 'none',
                fontWeight: 600,
                fontSize: '0.875rem',
                cursor: 'pointer',
              }}
            >
              Search
            </button>
          </form>

          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#657166', marginBottom: '0.2rem' }}>Role</label>
            <select
              aria-label="Filter by role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              style={{ padding: '0.5rem 0.7rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', background: '#ffffff' }}
            >
              <option value="">All Roles</option>
              <option value="USER">Citizens (USER)</option>
              <option value="HOSPITAL">Hospitals</option>
              <option value="ADMIN">Admins</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#657166', marginBottom: '0.2rem' }}>Status</label>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ padding: '0.5rem 0.7rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', background: '#ffffff' }}
            >
              <option value="">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#657166', marginBottom: '0.2rem' }}>Registered From</label>
            <input
              type="date"
              aria-label="Registered from date"
              value={createdFrom}
              onChange={(e) => setCreatedFrom(e.target.value)}
              style={{ padding: '0.47rem 0.6rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.83rem' }}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.72rem', fontWeight: 600, color: '#657166', marginBottom: '0.2rem' }}>Registered To</label>
            <input
              type="date"
              aria-label="Registered to date"
              value={createdTo}
              onChange={(e) => setCreatedTo(e.target.value)}
              style={{ padding: '0.47rem 0.6rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.83rem' }}
            />
          </div>
        </div>

        {error && (
          <div style={{ padding: '1rem', borderRadius: '0.5rem', background: '#fbeae3', border: '1px solid #f3c3b2', color: '#b8503a', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{error}</span>
            <button onClick={() => void loadUsers()} style={{ background: '#b8503a', color: '#fff', border: 'none', padding: '0.35rem 0.75rem', borderRadius: '0.25rem', cursor: 'pointer', fontSize: '0.8rem' }}>Retry</button>
          </div>
        )}

        {/* Users Table */}
        <div style={{ background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e6da', overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#657166' }}>Loading users...</div>
          ) : users.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#657166' }}>No users match your search filters.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.875rem' }}>
              <thead>
                <tr style={{ background: '#f8f4ee', borderBottom: '1px solid #e2e6da', color: '#657166', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>User / Email</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Phone</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Role</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Registered</th>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isActiveStatus = (u.status || 'ACTIVE') === 'ACTIVE';
                  return (
                    <tr key={u.id} style={{ borderBottom: '1px solid #f2f5ef' }}>
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <div style={{ fontWeight: 600, color: '#2c3530' }}>{u.fullName}</div>
                        <div style={{ fontSize: '0.75rem', color: '#657166' }}>{u.email}</div>
                      </td>
                      <td style={{ padding: '0.85rem 1rem', color: '#434e46' }}>{u.phone || '—'}</td>
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '0.25rem',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            background: u.role === 'ADMIN' ? '#daebe3' : u.role === 'HOSPITAL' ? '#e4f2f5' : '#f2f5ef',
                            color: u.role === 'ADMIN' ? '#48524a' : u.role === 'HOSPITAL' ? '#2e6e7b' : '#535f56',
                          }}
                        >
                          {u.role}
                        </span>
                      </td>
                      <td style={{ padding: '0.85rem 1rem' }}>
                        <span
                          style={{
                            display: 'inline-block',
                            padding: '0.2rem 0.5rem',
                            borderRadius: '0.25rem',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            background: isActiveStatus ? '#d3e6d5' : '#f8dcd1',
                            color: isActiveStatus ? '#3e6648' : '#8c3a27',
                          }}
                        >
                          {isActiveStatus ? 'ACTIVE' : 'SUSPENDED'}
                        </span>
                      </td>
                      <td style={{ padding: '0.85rem 1rem', color: '#657166', fontSize: '0.8rem' }}>
                        {u.createdAt ? new Date(u.createdAt).toLocaleDateString() : '—'}
                      </td>
                      <td style={{ padding: '0.85rem 1rem', textAlign: 'right' }}>
                        <button
                          onClick={() => void openUserDetails(u)}
                          style={{
                            padding: '0.35rem 0.65rem',
                            borderRadius: '0.25rem',
                            background: '#f8f4ee',
                            border: '1px solid #cfd6c4',
                            color: '#657166',
                            fontWeight: 600,
                            fontSize: '0.75rem',
                            cursor: 'pointer',
                          }}
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {/* User Details Modal */}
      {selectedUser && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(44, 53, 48, 0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1000,
            padding: '1rem',
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '0.75rem',
              maxWidth: '640px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '1.5rem',
              position: 'relative',
            }}
          >
            <button
              onClick={() => setSelectedUser(null)}
              aria-label="Close modal"
              style={{
                position: 'absolute',
                top: '1rem',
                right: '1rem',
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
                color: '#657166',
              }}
            >
              <X size={20} />
            </button>

            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, color: '#2c3530', margin: '0 0 0.75rem' }}>
              User Account Information
            </h2>

            {actionError && (
              <div style={{ padding: '0.75rem', borderRadius: '0.375rem', background: '#fbeae3', color: '#b8503a', fontSize: '0.85rem', marginBottom: '1rem' }}>
                {actionError}
              </div>
            )}
            {actionSuccess && (
              <div style={{ padding: '0.75rem', borderRadius: '0.375rem', background: '#e5f0e6', color: '#3e6648', fontSize: '0.85rem', marginBottom: '1rem' }}>
                {actionSuccess}
              </div>
            )}

            {isEditing ? (
              <form onSubmit={handleSaveEdit} style={{ marginBottom: '1.25rem', padding: '1rem', background: '#f8f4ee', borderRadius: '0.5rem', border: '1px solid #e2e6da' }}>
                <div style={{ marginBottom: '0.75rem' }}>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Full Name</label>
                  <input
                    type="text"
                    required
                    value={editFullName}
                    onChange={(e) => setEditFullName(e.target.value)}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4' }}
                  />
                </div>
                <div style={{ marginBottom: '0.75rem' }}>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Phone Number</label>
                  <input
                    type="text"
                    required
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4' }}
                  />
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="submit" style={{ padding: '0.45rem 0.9rem', borderRadius: '0.375rem', background: '#657166', color: '#fff', border: 'none', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer' }}>Save Changes</button>
                  <button type="button" onClick={() => setIsEditing(false)} style={{ padding: '0.45rem 0.9rem', borderRadius: '0.375rem', background: '#fff', border: '1px solid #cfd6c4', fontSize: '0.8rem', cursor: 'pointer' }}>Cancel</button>
                </div>
              </form>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem', fontSize: '0.85rem' }}>
                <div>
                  <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Full Name</span>
                  <strong>{selectedUser.fullName}</strong>
                </div>
                <div>
                  <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Email Address</span>
                  <strong>{selectedUser.email}</strong>
                </div>
                <div>
                  <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Phone Number</span>
                  <strong>{selectedUser.phone || '—'}</strong>
                </div>
                <div>
                  <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>User Role</span>
                  <strong>{selectedUser.role}</strong>
                </div>
                <div>
                  <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Account Status</span>
                  <strong style={{ color: (selectedUser.status || 'ACTIVE') === 'ACTIVE' ? '#5c8a66' : '#b8503a' }}>
                    {selectedUser.status || 'ACTIVE'}
                  </strong>
                </div>
                <div>
                  <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>User ID</span>
                  <code style={{ fontSize: '0.72rem', background: '#f2f5ef', padding: '0.1rem 0.3rem', borderRadius: '0.2rem' }}>{selectedUser.id}</code>
                </div>
              </div>
            )}

            {showResetPwd && (
              <form onSubmit={handleResetPassword} style={{ marginBottom: '1.25rem', padding: '1rem', background: '#fdf3e6', borderRadius: '0.5rem', border: '1px solid #f2d3a8' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.35rem', color: '#7c5a25' }}>
                  Set Temporary / New Password (min 8 chars)
                </label>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={resetPasswordInput}
                    onChange={(e) => setResetPasswordInput(e.target.value)}
                    placeholder="Enter new password"
                    style={{ flex: 1, padding: '0.45rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4' }}
                  />
                  <button type="submit" style={{ padding: '0.45rem 0.9rem', borderRadius: '0.375rem', background: '#c68a3f', color: '#fff', border: 'none', fontWeight: 600, fontSize: '0.8rem', cursor: 'pointer' }}>Confirm Reset</button>
                  <button type="button" onClick={() => setShowResetPwd(false)} style={{ padding: '0.45rem 0.75rem', borderRadius: '0.375rem', background: '#fff', border: '1px solid #cfd6c4', fontSize: '0.8rem', cursor: 'pointer' }}>Cancel</button>
                </div>
              </form>
            )}

            {/* Request Summary */}
            <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#2c3530', marginBottom: '0.75rem' }}>
              Request History Summary
            </h3>
            {loadingDetail ? (
              <div style={{ padding: '1.5rem', textAlign: 'center', color: '#657166' }}>Loading history...</div>
            ) : detailData?.requestSummary ? (
              <div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.5rem', marginBottom: '1rem' }}>
                  <div style={{ background: '#f8f4ee', padding: '0.5rem', borderRadius: '0.375rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#2c3530' }}>{detailData.requestSummary.total}</div>
                    <div style={{ fontSize: '0.7rem', color: '#657166' }}>Total</div>
                  </div>
                  <div style={{ background: '#fdf3e6', padding: '0.5rem', borderRadius: '0.375rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#7c5a25' }}>{detailData.requestSummary.pending}</div>
                    <div style={{ fontSize: '0.7rem', color: '#657166' }}>Pending</div>
                  </div>
                  <div style={{ background: '#daebe3', padding: '0.5rem', borderRadius: '0.375rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#48524a' }}>{detailData.requestSummary.approved}</div>
                    <div style={{ fontSize: '0.7rem', color: '#657166' }}>Approved</div>
                  </div>
                  <div style={{ background: '#d3e6d5', padding: '0.5rem', borderRadius: '0.375rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#3e6648' }}>{detailData.requestSummary.completed}</div>
                    <div style={{ fontSize: '0.7rem', color: '#657166' }}>Completed</div>
                  </div>
                  <div style={{ background: '#f8dcd1', padding: '0.5rem', borderRadius: '0.375rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#8c3a27' }}>{detailData.requestSummary.rejected}</div>
                    <div style={{ fontSize: '0.7rem', color: '#657166' }}>Rejected</div>
                  </div>
                  <div style={{ background: '#f2f5ef', padding: '0.5rem', borderRadius: '0.375rem', textAlign: 'center' }}>
                    <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#535f56' }}>{detailData.requestSummary.cancelled}</div>
                    <div style={{ fontSize: '0.7rem', color: '#657166' }}>Cancelled</div>
                  </div>
                </div>

                {detailData.recentRequests?.length > 0 && (
                  <div style={{ maxHeight: '160px', overflowY: 'auto', border: '1px solid #e2e6da', borderRadius: '0.375rem', marginBottom: '1.25rem' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.75rem' }}>
                      <thead style={{ background: '#f8f4ee', color: '#657166' }}>
                        <tr>
                          <th style={{ padding: '0.4rem 0.6rem', textAlign: 'left' }}>Type</th>
                          <th style={{ padding: '0.4rem 0.6rem', textAlign: 'left' }}>Status</th>
                          <th style={{ padding: '0.4rem 0.6rem', textAlign: 'left' }}>Date</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailData.recentRequests.map((r: any) => (
                          <tr key={r.id} style={{ borderTop: '1px solid #f2f5ef' }}>
                            <td style={{ padding: '0.4rem 0.6rem', fontWeight: 600 }}>{r.requestType}</td>
                            <td style={{ padding: '0.4rem 0.6rem' }}>{r.status}</td>
                            <td style={{ padding: '0.4rem 0.6rem', color: '#657166' }}>{new Date(r.createdAt).toLocaleDateString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : null}

            {/* Admin Actions */}
            <div style={{ display: 'flex', gap: '0.5rem', borderTop: '1px solid #e2e6da', paddingTop: '1rem', flexWrap: 'wrap' }}>
              <button
                onClick={() => setIsEditing((prev) => !prev)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.5rem 0.85rem',
                  borderRadius: '0.375rem',
                  border: '1px solid #cfd6c4',
                  background: '#ffffff',
                  color: '#2c3530',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                <Edit3 size={14} /> Edit Info
              </button>

              <button
                onClick={() => setShowResetPwd((prev) => !prev)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.3rem',
                  padding: '0.5rem 0.85rem',
                  borderRadius: '0.375rem',
                  border: '1px solid #f2d3a8',
                  background: '#fdf3e6',
                  color: '#7c5a25',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                <KeyRound size={14} /> Reset Password
              </button>

              {selectedUser.role !== 'ADMIN' && (
                <>
                  <button
                    onClick={() => void handleToggleStatus(selectedUser)}
                    style={{
                      padding: '0.5rem 0.85rem',
                      borderRadius: '0.375rem',
                      border: '1px solid #cfd6c4',
                      background: (selectedUser.status || 'ACTIVE') === 'ACTIVE' ? '#fbeae3' : '#e5f0e6',
                      color: (selectedUser.status || 'ACTIVE') === 'ACTIVE' ? '#b8503a' : '#3e6648',
                      fontWeight: 600,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    {(selectedUser.status || 'ACTIVE') === 'ACTIVE' ? 'Suspend' : 'Reactivate'}
                  </button>

                  <button
                    onClick={() => void handleDeleteUser(selectedUser.id)}
                    style={{
                      padding: '0.5rem 0.85rem',
                      borderRadius: '0.375rem',
                      border: '1px solid #f3c3b2',
                      background: '#f8dcd1',
                      color: '#8c3a27',
                      fontWeight: 600,
                      fontSize: '0.82rem',
                      cursor: 'pointer',
                    }}
                  >
                    Delete
                  </button>
                </>
              )}

              <button
                onClick={() => setSelectedUser(null)}
                style={{
                  marginLeft: 'auto',
                  padding: '0.5rem 0.85rem',
                  borderRadius: '0.375rem',
                  border: '1px solid #cfd6c4',
                  background: '#f8f4ee',
                  color: '#535f56',
                  fontWeight: 600,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
