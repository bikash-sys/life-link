import React, { useState, useMemo, useEffect } from 'react';
import { Plus, CheckCircle2, RefreshCw } from 'lucide-react';
import { AppNavbar } from '../components/common/AppNavbar';
import { BloodOverviewStrip } from '../components/blood/BloodOverviewStrip';
import { BloodFilters } from '../components/blood/BloodFilters';
import { BloodBatchTable } from '../components/blood/BloodBatchTable';
import { AddBloodBatchModal } from '../components/blood/AddBloodBatchModal';
import { BatchDetailModal } from '../components/blood/BatchDetailModal';
import { MedicalNotice } from '../components/common/MedicalNotice';
import { BloodGroup, InventoryHealthStatus, BloodBatchItem } from '../types';
import { apiClient } from '../api/client';
import { OFFICIAL_TEMPLATE_URL } from '../types/api';
import { useAuth } from '../context/AuthContext';

export const BloodInventoryPage: React.FC = () => {
  const { user } = useAuth();
  const [batches, setBatches] = useState<BloodBatchItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadBatches = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const apiBatches = await apiClient.listBloodInventory({
        facilityId: user?.role === 'HOSPITAL' && user.facilityId ? user.facilityId : undefined,
      });
      const mapped: BloodBatchItem[] = apiBatches.map((b: any) => {
        const health: InventoryHealthStatus =
          b.availableUnits === 0
            ? 'Critical'
            : b.availableUnits < 5
            ? 'Low'
            : 'Healthy';
        return {
          id: b.id,
          batchNumber: b.batchNumber,
          bloodGroup: b.bloodGroup as BloodGroup,
          componentId: b.componentId,
          componentCode: b.component?.code || 'PRBC',
          componentName: b.component?.name || 'Blood Component',
          facilityId: b.facilityId,
          facilityName: b.facility?.name || 'Facility',
          facilityCity: b.facility?.city || '',
          collectionDate: b.collectionDate || b.expiryDate,
          expiryDate: b.expiryDate,
          totalUnits: b.totalUnits,
          reservedUnits: b.reservedUnits,
          availableUnits: b.availableUnits,
          status: (b.status as any) || 'AVAILABLE',
          healthStatus: health,
          storageLocation: 'Verified Cold Storage',
          lastUpdated: b.updatedAt || b.createdAt || new Date().toISOString(),
        };
      });
      setBatches(mapped);
    } catch (err: any) {
      setLoadError(err.message || 'Failed to load blood inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBatches();
  }, []);

  // Filter & Search State
  const [selectedGroup, setSelectedGroup] = useState<BloodGroup | 'ALL'>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<InventoryHealthStatus | 'ALL'>('ALL');
  const [selectedComponent, setSelectedComponent] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [inspectingBatch, setInspectingBatch] = useState<BloodBatchItem | null>(null);
  const [sessionNotification, setSessionNotification] = useState<string | null>(null);

  // Filter reset check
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
  };

  // Add new batch handler (Frontend prototype in-memory state)
  const handleAddBatch = (newBatch: BloodBatchItem) => {
    setBatches((prev) => [newBatch, ...prev]);
    setSessionNotification(
      `Batch ${newBatch.batchNumber} (${newBatch.bloodGroup} ${newBatch.componentCode}, ${newBatch.totalUnits} units) added to local session inventory.`,
    );

    // Auto-dismiss notification after 6 seconds
    setTimeout(() => {
      setSessionNotification(null);
    }, 6000);
  };

  // Filtered batches computation
  const filteredBatches = useMemo(() => {
    return batches.filter((b) => {
      // 1. Blood group filter
      if (selectedGroup !== 'ALL' && b.bloodGroup !== selectedGroup) {
        return false;
      }

      // 2. Stock status filter
      if (selectedStatus !== 'ALL' && b.healthStatus !== selectedStatus) {
        return false;
      }

      // 3. Component filter
      if (selectedComponent !== 'ALL' && b.componentCode !== selectedComponent) {
        return false;
      }

      // 4. Search query (Batch number, Blood group, Component name, Location)
      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        const matchBatch = b.batchNumber.toLowerCase().includes(query);
        const matchGroup = b.bloodGroup.toLowerCase() === query || b.bloodGroup.toLowerCase().includes(query);
        const matchCompName = b.componentName.toLowerCase().includes(query);
        const matchCompCode = b.componentCode.toLowerCase().includes(query);
        const matchLoc = b.storageLocation.toLowerCase().includes(query);

        if (!matchBatch && !matchGroup && !matchCompName && !matchCompCode && !matchLoc) {
          return false;
        }
      }

      return true;
    });
  }, [batches, selectedGroup, selectedStatus, selectedComponent, searchQuery]);

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1200px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', margin: 0 }}>
              Blood Inventory
            </h1>
            <p style={{ color: '#657166', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              Live blood component batches, reservations, and expiry monitoring.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <a
              href={OFFICIAL_TEMPLATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.85rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', background: '#f8f4ee', fontWeight: 600, fontSize: '0.85rem', color: '#2c3530', textDecoration: 'none' }}
            >
              Open LifeLink Inventory Template
            </a>
            <button
              type="button"
              onClick={() => void loadBatches()}
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.85rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', background: '#ffffff', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer', color: '#535f56' }}
            >
              <RefreshCw size={15} /> Refresh
            </button>
            <button
              type="button"
              onClick={() => setIsAddModalOpen(true)}
              id="btn-add-blood-unit"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.95rem', borderRadius: '0.375rem', background: '#657166', color: '#ffffff', border: 'none', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}
            >
              <Plus size={16} />
              <span>Add Blood Unit</span>
            </button>
          </div>
        </div>

        {loadError && (
          <div style={{ padding: '1rem', borderRadius: '0.5rem', background: '#fbeae3', border: '1px solid #f3c3b2', color: '#b8503a', marginBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span>{loadError}</span>
            <button onClick={() => void loadBatches()} style={{ background: '#b8503a', color: '#fff', border: 'none', padding: '0.35rem 0.75rem', borderRadius: '0.25rem', cursor: 'pointer', fontSize: '0.8rem' }}>Retry</button>
          </div>
        )}

        {loading && (
          <div style={{ padding: '2rem', textAlign: 'center', color: '#657166' }}>Loading blood inventory from database...</div>
        )}

        {/* Clinical Session Feedback Banner */}
        {sessionNotification && (
          <div className="session-alert-banner" role="status">
            <div className="session-alert-content">
              <CheckCircle2 size={16} className="text-green" />
              <span>{sessionNotification}</span>
            </div>
              <button
                type="button"
                className="banner-close-btn"
                onClick={() => setSessionNotification(null)}
                aria-label="Dismiss alert"
              >
                ✕
              </button>
            </div>
          )}

          {/* Medical Safety Notice */}
          <div className="notice-container">
            <MedicalNotice />
          </div>

          {/* Section 4: Compact Inventory Overview Strip */}
          <section aria-labelledby="overview-strip-heading">
            <h2 id="overview-strip-heading" className="sr-only">Inventory Overview Summary</h2>
            <BloodOverviewStrip batches={batches} />
          </section>

          {/* Section 5 & 6: Search & Blood Group Filters */}
          <section className="inventory-table-container" aria-label="Blood batch records and filters">
            <div className="table-section-header">
              <div>
                <h3 className="table-section-title">Batch Inventory Records</h3>
                <p className="table-section-subtitle">
                  Cold-chain ABO and Rh blood component collection units currently available for reservation
                </p>
              </div>
            </div>

            <BloodFilters
              selectedGroup={selectedGroup}
              onSelectGroup={setSelectedGroup}
              selectedStatus={selectedStatus}
              onSelectStatus={setSelectedStatus}
              selectedComponent={selectedComponent}
              onSelectComponent={setSelectedComponent}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
              onReset={handleResetFilters}
              isFiltered={isFiltered}
              totalFilteredCount={filteredBatches.length}
            />

            {/* Section 7: Blood Batch Inventory Table */}
            <BloodBatchTable
              batches={filteredBatches}
              onInspectBatch={setInspectingBatch}
              onResetFilters={handleResetFilters}
            />
          </section>
      </main>

      {/* Add Blood Unit Modal */}
      <AddBloodBatchModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onAddBatch={handleAddBatch}
      />

      {/* Batch Inspection Details Modal */}
      <BatchDetailModal
        batch={inspectingBatch}
        onClose={() => setInspectingBatch(null)}
      />
    </div>
  );
};
