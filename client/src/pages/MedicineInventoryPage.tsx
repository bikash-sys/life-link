import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ChevronRight, CheckCircle2, AlertTriangle, RefreshCw, Search, RotateCcw } from 'lucide-react';
import { AppLayout } from '../layouts/AppLayout';
import { MedicalNotice } from '../components/common/MedicalNotice';
import { ConfirmModal } from '../components/common/ConfirmModal';
import {
  MedicineBatchTable,
  AddMedicineBatchModal,
  EditMedicineBatchModal,
  AddMasterMedicineModal,
} from '../components/inventory';
import { apiClient } from '../api/client';
import { Facility, Medicine, MedicineInventoryBatch } from '../types/api';
import { useAuth } from '../context/AuthContext';
import { canManageInventoryRole } from '../utils/inventoryConstants';

type ExpiryFilter = 'ALL' | 'ACTIVE' | 'EXPIRING_SOON' | 'EXPIRED';
type MedicineSort = 'expiry_asc' | 'expiry_desc' | 'units_asc' | 'units_desc';

const PAGE_SIZE = 10;

export const MedicineInventoryPage: React.FC = () => {
  const { user } = useAuth();
  const [batches, setBatches] = useState<MedicineInventoryBatch[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Filters & Sorting
  const [searchQuery, setSearchQuery] = useState('');
  const [facilityFilter, setFacilityFilter] = useState('ALL');
  const [expiryFilter, setExpiryFilter] = useState<ExpiryFilter>('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [sortBy, setSortBy] = useState<MedicineSort>('expiry_asc');
  const [page, setPage] = useState(1);

  // Modals
  const [isAddBatchOpen, setIsAddBatchOpen] = useState(false);
  const [isAddMasterOpen, setIsAddMasterOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState<MedicineInventoryBatch | null>(null);
  const [deletingBatch, setDeletingBatch] = useState<MedicineInventoryBatch | null>(null);
  const [deleting, setDeleting] = useState(false);

  const canModify = canManageInventoryRole(user?.role, user?.approvalStatus);
  const isAdmin = user?.role === 'ADMIN';

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [invRes, medList, facList] = await Promise.all([
        apiClient.listMedicineInventory({ limit: 100, page: 1 }),
        apiClient.listMedicines(),
        apiClient.listFacilities(),
      ]);
      setBatches(invRes.data);
      setMedicines(medList);
      setFacilities(facList);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load medicine inventory.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 6000);
  };

  const today = useMemo(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }, []);

  const thirtyDaysAhead = useMemo(() => {
    const d = new Date(today);
    d.setDate(d.getDate() + 30);
    return d;
  }, [today]);

  // Overview stats from real batches
  const totalAvailableUnits = batches.reduce((acc, b) => acc + b.availableUnits, 0);
  const lowStockCount = batches.filter(
    (b) => b.status === 'AVAILABLE' && b.availableUnits > 0 && b.availableUnits < 25
  ).length;
  const expiredCount = batches.filter(
    (b) => b.status === 'EXPIRED' || new Date(b.expiryDate) < today
  ).length;

  const isFiltered =
    searchQuery.trim().length > 0 ||
    facilityFilter !== 'ALL' ||
    expiryFilter !== 'ALL' ||
    lowStockOnly;

  const handleResetFilters = () => {
    setSearchQuery('');
    setFacilityFilter('ALL');
    setExpiryFilter('ALL');
    setLowStockOnly(false);
    setPage(1);
  };

  const filteredAndSortedBatches = useMemo(() => {
    const filtered = batches.filter((b) => {
      if (facilityFilter !== 'ALL' && b.facilityId !== facilityFilter) return false;

      const expDate = new Date(b.expiryDate);
      const isExpired = b.status === 'EXPIRED' || expDate < today;
      const isExpiringSoon = !isExpired && expDate <= thirtyDaysAhead;

      if (expiryFilter === 'ACTIVE' && isExpired) return false;
      if (expiryFilter === 'EXPIRING_SOON' && !isExpiringSoon) return false;
      if (expiryFilter === 'EXPIRED' && !isExpired) return false;
      if (lowStockOnly && (isExpired || b.availableUnits >= 25)) return false;

      if (searchQuery.trim()) {
        const q = searchQuery.trim().toLowerCase();
        const matches =
          b.batchNumber.toLowerCase().includes(q) ||
          (b.medicine?.name || '').toLowerCase().includes(q) ||
          (b.medicine?.genericName || '').toLowerCase().includes(q) ||
          (b.facilityName || '').toLowerCase().includes(q);
        if (!matches) return false;
      }

      return true;
    });

    filtered.sort((a, b) => {
      if (sortBy === 'expiry_asc') return a.expiryDate.localeCompare(b.expiryDate);
      if (sortBy === 'expiry_desc') return b.expiryDate.localeCompare(a.expiryDate);
      if (sortBy === 'units_desc') return b.availableUnits - a.availableUnits;
      return a.availableUnits - b.availableUnits;
    });

    return filtered;
  }, [batches, facilityFilter, expiryFilter, lowStockOnly, searchQuery, sortBy, today, thirtyDaysAhead]);

  const totalPages = Math.max(1, Math.ceil(filteredAndSortedBatches.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedBatches = filteredAndSortedBatches.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const handleConfirmDelete = async () => {
    if (!deletingBatch) return;
    setDeleting(true);
    setErrorMsg(null);
    try {
      await apiClient.deleteMedicineBatch(deletingBatch.id);
      const batchNo = deletingBatch.batchNumber;
      setDeletingBatch(null);
      await loadData();
      showToast(`Medicine batch ${batchNo} deleted.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete medicine batch.');
      setDeletingBatch(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <AppLayout
      activeNav="medicine-inventory"
      title="Medicine Inventory"
      subtitle="Track essential pharmaceutical stock levels, batch expiry dates, and facility availability."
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
              Medicine Inventory
            </li>
          </ol>
        </nav>

        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-secondary btn-sm"
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshCw size={14} />
            <span>Refresh</span>
          </button>

          {isAdmin && (
            <button
              type="button"
              className="btn-secondary btn-sm"
              onClick={() => setIsAddMasterOpen(true)}
            >
              <Plus size={14} />
              <span>New Catalog Medicine</span>
            </button>
          )}

          {canModify && (
            <button
              type="button"
              className="btn-primary-action"
              onClick={() => setIsAddBatchOpen(true)}
            >
              <Plus size={16} />
              <span>Add Medicine Batch</span>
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

      {/* Overview Metrics Strip */}
      <div className="blood-overview-strip" style={{ marginBottom: '1.25rem' }}>
        <div className="overview-metric-cell">
          <span className="overview-label">Available Units</span>
          <div className="overview-value-row">
            <span className="overview-value">{totalAvailableUnits.toLocaleString()}</span>
            <span className="overview-unit">Units</span>
          </div>
          <span className="overview-note">Across {batches.length} tracked batches</span>
        </div>
        <div className="overview-divider" aria-hidden="true" />
        <div className="overview-metric-cell">
          <span className="overview-label">Catalog Formulations</span>
          <div className="overview-value-row">
            <span className="overview-value">{medicines.length}</span>
            <span className="overview-unit">Medicines</span>
          </div>
          <span className="overview-note">Standardized 3NF master formulations</span>
        </div>
        <div className="overview-divider" aria-hidden="true" />
        <div className="overview-metric-cell">
          <span className="overview-label">Low Stock Batches (&lt; 25u)</span>
          <div className="overview-value-row">
            <span className={`overview-value ${lowStockCount > 0 ? 'text-warning' : ''}`}>{lowStockCount}</span>
          </div>
          <span className="overview-note">Batches needing replenishment</span>
        </div>
        <div className="overview-divider" aria-hidden="true" />
        <div className="overview-metric-cell">
          <span className="overview-label">Expired Batches</span>
          <div className="overview-value-row">
            <span className={`overview-value ${expiredCount > 0 ? 'text-critical' : ''}`}>{expiredCount}</span>
          </div>
          <span className="overview-note">Excluded from active allocation</span>
        </div>
      </div>

      <section className="inventory-table-container">
        <div className="table-section-header">
          <div>
            <h3 className="table-section-title">Medicine Inventory Batches</h3>
            <p className="table-section-subtitle">
              Real-time batch quantities, storage locations, and expiration monitoring
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="blood-filter-panel">
          <div className="filter-controls-row">
            <div className="filter-search-wrapper">
              <Search size={16} className="filter-search-icon" aria-hidden="true" />
              <input
                type="text"
                className="filter-search-input"
                placeholder="Search by medicine name, generic name, batch # or facility..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setPage(1);
                }}
                aria-label="Search medicine inventory"
              />
            </div>

            <div className="filter-select-group">
              <div className="filter-select-item">
                <label htmlFor="med-facility-filter" className="filter-control-label">Facility:</label>
                <select
                  id="med-facility-filter"
                  className="filter-select"
                  value={facilityFilter}
                  onChange={(e) => {
                    setFacilityFilter(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="ALL">All Facilities</option>
                  {facilities.map((f) => (
                    <option key={f.id} value={f.id}>{f.name}</option>
                  ))}
                </select>
              </div>

              <div className="filter-select-item">
                <label htmlFor="med-expiry-filter" className="filter-control-label">Expiry Status:</label>
                <select
                  id="med-expiry-filter"
                  className="filter-select"
                  value={expiryFilter}
                  onChange={(e) => {
                    setExpiryFilter(e.target.value as ExpiryFilter);
                    setPage(1);
                  }}
                >
                  <option value="ALL">All Batches</option>
                  <option value="ACTIVE">Active (Not Expired)</option>
                  <option value="EXPIRING_SOON">Expiring Soon (≤ 30d)</option>
                  <option value="EXPIRED">Expired</option>
                </select>
              </div>

              <div className="filter-select-item">
                <label htmlFor="med-sort-filter" className="filter-control-label">Sort:</label>
                <select
                  id="med-sort-filter"
                  className="filter-select"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as MedicineSort)}
                >
                  <option value="expiry_asc">Expiry (Earliest First)</option>
                  <option value="expiry_desc">Expiry (Latest First)</option>
                  <option value="units_asc">Units (Low to High)</option>
                  <option value="units_desc">Units (High to Low)</option>
                </select>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.82rem', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={lowStockOnly}
                  onChange={(e) => {
                    setLowStockOnly(e.target.checked);
                    setPage(1);
                  }}
                />
                <span>Low stock only</span>
              </label>

              {isFiltered && (
                <button type="button" className="btn-filter-reset" onClick={handleResetFilters}>
                  <RotateCcw size={14} />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {loading && batches.length === 0 ? (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
            Loading medicine inventory...
          </div>
        ) : (
          <>
            <MedicineBatchTable
              batches={pagedBatches}
              canModify={canModify}
              onEditBatch={setEditingBatch}
              onDeleteBatch={setDeletingBatch}
              onResetFilters={handleResetFilters}
            />

            {totalPages > 1 && (
              <div className="pagination-bar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.75rem 1rem', borderTop: '1px solid #e2e8f0' }}>
                <span className="muted-text" style={{ fontSize: '0.82rem' }}>
                  Page {currentPage} of {totalPages} ({filteredAndSortedBatches.length} batches)
                </span>
                <div style={{ display: 'flex', gap: '0.4rem' }}>
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  <button
                    type="button"
                    className="btn-secondary btn-xs"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </section>

      <AddMedicineBatchModal
        isOpen={isAddBatchOpen}
        facilities={facilities}
        medicines={medicines}
        defaultFacilityId={user?.facilityId}
        onClose={() => setIsAddBatchOpen(false)}
        onBatchCreated={(batchNo) => {
          void loadData();
          showToast(`Medicine batch ${batchNo} added successfully.`);
        }}
      />

      <EditMedicineBatchModal
        batch={editingBatch}
        onClose={() => setEditingBatch(null)}
        onUpdated={(batchNo) => {
          void loadData();
          showToast(`Medicine batch ${batchNo} updated successfully.`);
        }}
      />

      <AddMasterMedicineModal
        isOpen={isAddMasterOpen}
        onClose={() => setIsAddMasterOpen(false)}
        onCreated={(name) => {
          void loadData();
          showToast(`Master medicine "${name}" added to catalog.`);
        }}
      />

      <ConfirmModal
        isOpen={Boolean(deletingBatch)}
        title="Delete Medicine Batch"
        message={
          deletingBatch
            ? `Are you sure you want to permanently delete medicine batch ${deletingBatch.batchNumber} (${deletingBatch.medicine?.name || 'Medicine'})?`
            : ''
        }
        confirmLabel="Delete Batch"
        isSubmitting={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingBatch(null)}
      />
    </AppLayout>
  );
};
