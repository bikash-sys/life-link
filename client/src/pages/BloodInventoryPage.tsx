import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ChevronRight, CheckCircle2, AlertTriangle, RefreshCw } from 'lucide-react';
import { Sidebar } from '../components/layout/Sidebar';
import { Header } from '../components/layout/Header';
import { BloodOverviewStrip } from '../components/blood/BloodOverviewStrip';
import { BloodFilters, BloodSortOption } from '../components/blood/BloodFilters';
import { BloodBatchTable } from '../components/blood/BloodBatchTable';
import { AddBloodBatchModal } from '../components/blood/AddBloodBatchModal';
import { EditBloodBatchModal } from '../components/blood/EditBloodBatchModal';
import { BatchDetailModal } from '../components/blood/BatchDetailModal';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { MedicalNotice } from '../components/common/MedicalNotice';
import { BloodGroup, InventoryHealthStatus, BloodBatchItem, BatchStatus } from '../types';
import { BloodComponent, BloodInventoryBatch, Facility } from '../types/api';
import { apiClient } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { canManageInventoryRole, deriveBloodHealthStatus } from '../utils/inventoryConstants';

function mapApiBatchToUi(b: BloodInventoryBatch, facilities: Facility[]): BloodBatchItem {
  const facility = facilities.find((f) => f.id === b.facilityId);
  return {
    id: b.id,
    batchNumber: b.batchNumber,
    facilityId: b.facilityId,
    facilityName: b.facilityName || facility?.name || 'Registered Facility',
    componentId: b.componentId,
    componentCode: b.component?.code || 'BLOOD',
    componentName: b.component?.name || 'Blood Component',
    bloodGroup: b.bloodGroup,
    totalUnits: b.totalUnits,
    reservedUnits: b.reservedUnits,
    availableUnits: b.availableUnits,
    collectionDate: b.collectionDate || b.expiryDate,
    expiryDate: b.expiryDate,
    storageLocation: b.storageLocation || 'Cold Storage',
    status: (b.status as BatchStatus) || 'AVAILABLE',
    healthStatus: deriveBloodHealthStatus(b.availableUnits, b.bloodGroup),
  };
}

const PAGE_SIZE = 10;

export const BloodInventoryPage: React.FC = () => {
  const { user } = useAuth();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [batches, setBatches] = useState<BloodBatchItem[]>([]);
  const [components, setComponents] = useState<BloodComponent[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filter, Sort & Pagination State
  const [selectedGroup, setSelectedGroup] = useState<BloodGroup | 'ALL'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<InventoryHealthStatus | 'ALL'>('ALL');
  const [selectedComponent, setSelectedComponent] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<BloodSortOption>('expiry_asc');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  // Modals State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [inspectingBatch, setInspectingBatch] = useState<BloodBatchItem | null>(null);
  const [editingBatch, setEditingBatch] = useState<BloodBatchItem | null>(null);
  const [deletingBatch, setDeletingBatch] = useState<BloodBatchItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const canModify = canManageInventoryRole(user?.role, user?.approvalStatus);

  const loadData = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const [invRes, compList, facList] = await Promise.all([
        apiClient.listBloodInventory({ limit: 100, page: 1 }),
        apiClient.listBloodComponents(),
        apiClient.listFacilities(),
      ]);
      setComponents(compList);
      setFacilities(facList);
      setBatches(invRes.data.map((b) => mapApiBatchToUi(b, facList)));
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load blood inventory from server.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const showToast = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => {
      setSuccessMsg(null);
    }, 6000);
  };

  const isFiltered =
    selectedGroup !== 'ALL' ||
    selectedStatus !== 'ALL' ||
    selectedComponent !== 'ALL' ||
    searchQuery.trim().length > 0;

  const handleResetFilters = () => {
    setSelectedGroup('ALL');
    setSelectedStatus('ALL');
    setSelectedComponent('ALL');
    setSearchQuery('');
    setPage(1);
  };

  const filteredAndSortedBatches = useMemo(() => {
    const filtered = batches.filter((b) => {
      if (selectedGroup !== 'ALL' && b.bloodGroup !== selectedGroup) return false;
      if (selectedStatus !== 'ALL' && b.healthStatus !== selectedStatus) return false;
      if (selectedComponent !== 'ALL' && b.componentCode !== selectedComponent) return false;

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const matches =
          b.batchNumber.toLowerCase().includes(query) ||
          b.bloodGroup.toLowerCase().includes(query) ||
          b.componentName.toLowerCase().includes(query) ||
          b.componentCode.toLowerCase().includes(query) ||
          b.facilityName.toLowerCase().includes(query) ||
          b.storageLocation.toLowerCase().includes(query);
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
  }, [batches, selectedGroup, selectedStatus, selectedComponent, searchQuery, sortBy]);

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
      await apiClient.deleteBloodBatch(deletingBatch.id);
      const deletedCode = deletingBatch.batchNumber;
      setDeletingBatch(null);
      await loadData();
      showToast(`Blood batch ${deletedCode} deleted from database.`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to delete blood batch.');
      setDeletingBatch(null);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="dashboard-layout">
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeNav="blood-inventory"
      />

      <div className="dashboard-main-wrapper">
        <Header
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          title="Blood Inventory"
          subtitle="Manage blood component availability, collection batches and expiry information."
        />

        <main className="dashboard-content-area blood-page-content">
          <div className="page-header-row">
            <nav className="breadcrumb-nav" aria-label="Breadcrumb">
              <ol className="breadcrumb-list">
                <li className="breadcrumb-item">
                  <Link to="/dashboard" className="breadcrumb-link">
                    Dashboard
                  </Link>
                </li>
                <li className="breadcrumb-separator" aria-hidden="true">
                  <ChevronRight size={14} />
                </li>
                <li className="breadcrumb-item breadcrumb-current" aria-current="page">
                  Blood Inventory
                </li>
              </ol>
            </nav>

            <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
              <button
                type="button"
                className="btn-secondary btn-sm"
                onClick={() => void loadData()}
                disabled={loading}
              >
                <RefreshCw size={14} />
                <span>Refresh</span>
              </button>

              {canModify && (
                <button
                  type="button"
                  className="btn-primary-action"
                  onClick={() => setIsAddModalOpen(true)}
                  id="btn-add-blood-unit"
                >
                  <Plus size={16} />
                  <span>Add Blood Unit</span>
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
              <button
                type="button"
                className="banner-close-btn"
                onClick={() => setSuccessMsg(null)}
                aria-label="Dismiss alert"
              >
                ✕
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="admin-alert-banner alert-danger" role="alert">
              <AlertTriangle size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="notice-container">
            <MedicalNotice />
          </div>

          <section aria-labelledby="overview-strip-heading">
            <h2 id="overview-strip-heading" className="sr-only">Inventory Overview Summary</h2>
            <BloodOverviewStrip batches={batches} />
          </section>

          <section className="inventory-table-container" aria-label="Blood batch records and filters">
            <div className="table-section-header">
              <div>
                <h3 className="table-section-title">Batch Inventory Records</h3>
                <p className="table-section-subtitle">
                  Live cold-chain ABO and Rh blood component collection units stored in PostgreSQL
                </p>
              </div>
            </div>

            <BloodFilters
              selectedGroup={selectedGroup}
              onSelectGroup={(g) => {
                setSelectedGroup(g);
                setPage(1);
              }}
              selectedStatus={selectedStatus}
              onSelectStatus={(s) => {
                setSelectedStatus(s);
                setPage(1);
              }}
              selectedComponent={selectedComponent}
              onSelectComponent={(c) => {
                setSelectedComponent(c);
                setPage(1);
              }}
              sortBy={sortBy}
              onSortChange={setSortBy}
              components={components}
              searchQuery={searchQuery}
              onSearchChange={(q) => {
                setSearchQuery(q);
                setPage(1);
              }}
              onReset={handleResetFilters}
              isFiltered={isFiltered}
              totalFilteredCount={filteredAndSortedBatches.length}
            />

            {loading && batches.length === 0 ? (
              <div style={{ padding: '2rem', textAlign: 'center', color: '#64748b' }}>
                Loading blood inventory batches...
              </div>
            ) : (
              <>
                <BloodBatchTable
                  batches={pagedBatches}
                  canModify={canModify}
                  onInspectBatch={setInspectingBatch}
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
        </main>
      </div>

      <AddBloodBatchModal
        isOpen={isAddModalOpen}
        facilities={facilities}
        components={components}
        defaultFacilityId={user?.facilityId}
        onClose={() => setIsAddModalOpen(false)}
        onBatchCreated={(batchNumber) => {
          void loadData();
          showToast(`Blood batch ${batchNumber} created and saved to inventory.`);
        }}
      />

      <EditBloodBatchModal
        batch={editingBatch}
        onClose={() => setEditingBatch(null)}
        onUpdated={(batchNumber) => {
          void loadData();
          showToast(`Blood batch ${batchNumber} updated successfully.`);
        }}
      />

      <BatchDetailModal
        batch={inspectingBatch}
        onClose={() => setInspectingBatch(null)}
      />

      <ConfirmModal
        isOpen={Boolean(deletingBatch)}
        title="Delete Blood Batch"
        message={
          deletingBatch
            ? `Are you sure you want to permanently delete blood batch ${deletingBatch.batchNumber} (${deletingBatch.bloodGroup}, ${deletingBatch.totalUnits} units)?`
            : ''
        }
        confirmLabel="Delete Batch"
        isSubmitting={deleting}
        onConfirm={() => void handleConfirmDelete()}
        onCancel={() => setDeletingBatch(null)}
      />
    </div>
  );
};
