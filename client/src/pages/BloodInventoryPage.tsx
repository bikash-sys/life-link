import React, { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Plus, ChevronRight, CheckCircle2 } from 'lucide-react';
import { Sidebar } from '../components/layout/Sidebar';
import { Header } from '../components/layout/Header';
import { BloodOverviewStrip } from '../components/blood/BloodOverviewStrip';
import { BloodFilters } from '../components/blood/BloodFilters';
import { BloodBatchTable } from '../components/blood/BloodBatchTable';
import { AddBloodBatchModal } from '../components/blood/AddBloodBatchModal';
import { BatchDetailModal } from '../components/blood/BatchDetailModal';
import { MedicalNotice } from '../components/common/MedicalNotice';
import { BloodGroup, InventoryHealthStatus, BloodBatchItem } from '../types';
import { MOCK_BLOOD_BATCHES } from '../mock/mockData';

export const BloodInventoryPage: React.FC = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [batches, setBatches] = useState<BloodBatchItem[]>(MOCK_BLOOD_BATCHES);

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
    <div className="dashboard-layout">
      {/* Sidebar Navigation */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeNav="blood-inventory"
      />

      {/* Main Content Area */}
      <div className="dashboard-main-wrapper">
        <Header
          onToggleSidebar={() => setSidebarOpen(!sidebarOpen)}
          title="Blood Inventory"
          subtitle="Manage blood component availability, collection batches and expiry information."
        />

        <main className="dashboard-content-area blood-page-content">
          {/* Breadcrumb Navigation & Top Action Row */}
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

            {/* + Add Blood Unit Action Button */}
            <button
              type="button"
              className="btn-primary-action"
              onClick={() => setIsAddModalOpen(true)}
              id="btn-add-blood-unit"
            >
              <Plus size={16} />
              <span>Add Blood Unit</span>
            </button>
          </div>

          {/* Clinical Session Feedback Banner */}
          {sessionNotification && (
            <div className="session-alert-banner" role="status">
              <div className="session-alert-content">
                <CheckCircle2 size={16} className="text-green" />
                <span>{sessionNotification}</span>
                <span className="session-prototype-tag">In-Memory Session</span>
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
      </div>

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
