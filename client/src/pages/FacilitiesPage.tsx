import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  ChevronRight,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShieldAlert,
  Eye,
  Pencil,
  Trash2,
  Phone,
  MapPin,
  CheckCircle2,
  AlertTriangle,
} from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { MedicalNotice } from '../components/common/MedicalNotice';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { FacilityFormModal, FacilityInventoryModal } from '../components/facilities';
import { apiClient } from '../api/client';
import { Facility } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { canManageInventoryRole } from '../utils/inventoryConstants';

export const FacilitiesPage: React.FC = () => {
  const { user } = useAuth();
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [verifiedFilter, setVerifiedFilter] = useState<string>('ALL');

  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingFacility, setEditingFacility] = useState<Facility | null>(null);
  const [inspectingFacility, setInspectingFacility] = useState<Facility | null>(null);
  const [deletingFacility, setDeletingFacility] = useState<Facility | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = user?.role === 'ADMIN';
  const canCreateFacility = canManageInventoryRole(user?.role, user?.approvalStatus);

  const loadFacilities = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await apiClient.listFacilities({
        search: searchQuery.trim() || undefined,
        facilityType: typeFilter !== 'ALL' ? typeFilter : undefined,
        isVerified: verifiedFilter === 'ALL' ? undefined : verifiedFilter === 'VERIFIED',
      });
      setFacilities(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load facilities from backend.');
    } finally {
      setLoading(false);
    }
  }, [searchQuery, typeFilter, verifiedFilter]);

  useEffect(() => {
    void loadFacilities();
  }, [loadFacilities]);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 6000);
  };

  const handleToggleVerify = async (facility: Facility) => {
    setErrorMsg(null);
    try {
      const updated = await apiClient.verifyFacility(facility.id, !facility.isVerified);
      setFacilities((prev) => prev.map((f) => (f.id === facility.id ? updated : f)));
      showToast(
        `${updated.name} marked as ${updated.isVerified ? 'Verified' : 'Unverified'}.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update verification status.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingFacility) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await apiClient.deleteFacility(deletingFacility.id);
      const removedName = deletingFacility.name;
      setDeletingFacility(null);
      await loadFacilities();
      showToast(`Facility "${removedName}" deleted.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete facility.');
      setDeletingFacility(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout
      activeNav="facilities"
      title="Healthcare Facilities"
      subtitle="Registered hospitals, blood banks, and essential pharmacies connected to LifeLink."
    >
      <div className="page-header-row" style={{ marginBottom: '1rem' }}>
        <nav className="breadcrumb-nav" aria-label="Breadcrumb">
          <ol className="breadcrumb-list">
            <li className="breadcrumb-item">
              <Link to="/dashboard" className="breadcrumb-link">Dashboard</Link>
            </li>
            <li className="breadcrumb-separator" aria-hidden="true">
              <ChevronRight size={14} />
            </li>
            <li className="breadcrumb-item breadcrumb-current" aria-current="page">
              Facilities
            </li>
          </ol>
        </nav>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => void loadFacilities()}
            disabled={loading}
          >
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>

          {isAdmin && (
            <Link to="/admin" className="btn-secondary btn-sm" style={{ textDecoration: 'none' }}>
              <ShieldCheck size={14} />
              <span>Hospital Approvals</span>
            </Link>
          )}

          {canCreateFacility && (
            <button
              type="button"
              className="btn-primary-action"
              onClick={() => {
                setEditingFacility(null);
                setIsFormOpen(true);
              }}
            >
              <Plus size={16} />
              <span>Register Facility</span>
            </button>
          )}
        </div>
      </div>

      {successMsg && (
        <div className="session-alert-banner" role="status">
          <div className="session-alert-content">
            <CheckCircle2 size={16} className="text-green" />
            <span>{successMsg}</span>
          </div>
          <button type="button" className="banner-close-btn" onClick={() => setSuccessMsg(null)}>✕</button>
        </div>
      )}

      {errorMsg && (
        <div className="admin-alert-banner alert-danger" role="alert">
          <AlertTriangle size={18} />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="notice-container" style={{ marginBottom: '1.25rem' }}>
        <MedicalNotice />
      </div>

      <section className="inventory-table-container">
        <div className="blood-filter-panel">
          <div className="filter-controls-row">
            <div className="filter-search-wrapper">
              <Search size={16} className="filter-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="filter-search-input"
                placeholder="Search facilities by name, city, or address..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search facilities"
              />
            </div>

            <div className="filter-select-group">
              <div className="filter-select-item">
                <label htmlFor="fac-type-filter" className="filter-control-label">Type:</label>
                <select
                  id="fac-type-filter"
                  className="filter-select"
                  value={typeFilter}
                  onChange={(e) => setTypeFilter(e.target.value)}
                >
                  <option value="ALL">All Types</option>
                  <option value="HOSPITAL">Hospitals</option>
                  <option value="BLOOD_BANK">Blood Banks</option>
                  <option value="PHARMACY">Pharmacies</option>
                </select>
              </div>

              <div className="filter-select-item">
                <label htmlFor="fac-verified-filter" className="filter-control-label">Verification:</label>
                <select
                  id="fac-verified-filter"
                  className="filter-select"
                  value={verifiedFilter}
                  onChange={(e) => setVerifiedFilter(e.target.value)}
                >
                  <option value="ALL">All Statuses</option>
                  <option value="VERIFIED">Verified Only</option>
                  <option value="UNVERIFIED">Unverified Only</option>
                </select>
              </div>
            </div>
          </div>
        </div>

        {loading && facilities.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
            Loading registered facilities...
          </div>
        ) : facilities.length === 0 ? (
          <div className="table-empty-state">
            <Building2 size={28} color="#94a3b8" />
            <h3 className="empty-state-title">No facilities found</h3>
            <p className="empty-state-desc">No registered facilities match your current filters.</p>
          </div>
        ) : (
          <div className="table-responsive-wrapper">
            <table className="medical-table" aria-label="Registered Healthcare Facilities">
              <thead>
                <tr>
                  <th scope="col">Facility Name</th>
                  <th scope="col">Type</th>
                  <th scope="col">Location</th>
                  <th scope="col">Contact</th>
                  <th scope="col">Verification</th>
                  <th scope="col" className="text-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {facilities.map((facility) => {
                  const canEditThis =
                    isAdmin ||
                    (canCreateFacility &&
                      (user?.facilityId === facility.id || facility.managerUserId === user?.id));

                  return (
                    <tr key={facility.id} className="table-row">
                      <td>
                        <div className="medicine-name-cell">
                          <span className="medicine-primary-name">{facility.name}</span>
                          <span className="medicine-dosage">{facility.address}</span>
                        </div>
                      </td>
                      <td>
                        <span className="category-pill">
                          {facility.facilityType.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.86rem' }}>
                          <MapPin size={13} color="#64748b" />
                          {facility.city}, {facility.state}
                        </span>
                      </td>
                      <td>
                        <div className="medicine-name-cell">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem', fontSize: '0.85rem' }}>
                            <Phone size={13} color="#64748b" />
                            {facility.contactPhone}
                          </span>
                          {facility.contactEmail && (
                            <span className="medicine-dosage">{facility.contactEmail}</span>
                          )}
                        </div>
                      </td>
                      <td>
                        {facility.isVerified ? (
                          <span className="status-badge badge-healthy size-sm">
                            <ShieldCheck size={13} /> Verified
                          </span>
                        ) : (
                          <span className="status-badge badge-warning size-sm">
                            <ShieldAlert size={13} /> Unverified
                          </span>
                        )}
                      </td>
                      <td className="text-center">
                        <div className="row-actions" style={{ justifyContent: 'center' }}>
                          <button
                            type="button"
                            className="btn-action-inspect"
                            onClick={() => setInspectingFacility(facility)}
                          >
                            <Eye size={14} />
                            <span>View Stock</span>
                          </button>

                          {canEditThis && (
                            <button
                              type="button"
                              className="btn-action-inspect"
                              onClick={() => {
                                setEditingFacility(facility);
                                setIsFormOpen(true);
                              }}
                            >
                              <Pencil size={14} />
                              <span>Edit</span>
                            </button>
                          )}

                          {isAdmin && (
                            <>
                              <button
                                type="button"
                                className="btn-secondary btn-xs"
                                onClick={() => void handleToggleVerify(facility)}
                              >
                                {facility.isVerified ? 'Unverify' : 'Verify'}
                              </button>
                              <button
                                type="button"
                                className="btn-danger btn-xs"
                                onClick={() => setDeletingFacility(facility)}
                                aria-label={`Delete facility ${facility.name}`}
                              >
                                <Trash2 size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <FacilityFormModal
        isOpen={isFormOpen}
        editingFacility={editingFacility}
        onClose={() => setIsFormOpen(false)}
        onSaved={(name, isEdit) => {
          void loadFacilities();
          showToast(
            isEdit
              ? `Facility "${name}" updated successfully.`
              : `Facility "${name}" registered successfully.`
          );
        }}
      />

      <FacilityInventoryModal
        facility={inspectingFacility}
        onClose={() => setInspectingFacility(null)}
      />

      <ConfirmModal
        isOpen={Boolean(deletingFacility)}
        title="Delete Facility"
        message={
          deletingFacility
            ? `Are you sure you want to delete "${deletingFacility.name}"? Associated inventory batches will also be removed.`
            : ''
        }
        confirmLabel="Delete Facility"
        isSubmitting={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingFacility(null)}
      />
    </AppLayout>
  );
};
