import React, { useState, useEffect } from 'react';
import { AppNavbar } from '../components/common/AppNavbar';
import { apiClient } from '../api/client';
import { Medicine, MedicineInventoryBatch, Facility, OFFICIAL_TEMPLATE_URL } from '../types/api';
import { Pill, RefreshCw, Plus, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const MedicineInventoryPage: React.FC = () => {
  const { user } = useAuth();
  const [batches, setBatches] = useState<MedicineInventoryBatch[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [showAdd, setShowAdd] = useState(false);
  const [facilityId, setFacilityId] = useState(user?.facilityId || '');
  const [medicineId, setMedicineId] = useState('');
  const [batchNumber, setBatchNumber] = useState('');
  const [totalUnits, setTotalUnits] = useState(50);
  const [expiryDate, setExpiryDate] = useState('2027-12-31');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [inv, meds, facs] = await Promise.all([
        apiClient.listMedicineInventory({
          facilityId: user?.role === 'HOSPITAL' && user.facilityId ? user.facilityId : undefined,
        }),
        apiClient.listMedicines(),
        apiClient.listFacilities(),
      ]);
      setBatches(inv);
      setMedicines(meds);
      setFacilities(facs);
      if (meds.length > 0 && !medicineId) setMedicineId(meds[0].id);
      if (facs.length > 0 && !facilityId) setFacilityId(user?.facilityId || facs[0].id);
    } catch (err: any) {
      setError(err.message || 'Failed to load medicine inventory');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleAddBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await apiClient.createMedicineBatch({
        facilityId,
        medicineId,
        batchNumber,
        totalUnits,
        expiryDate,
      });
      setShowAdd(false);
      setBatchNumber('');
      await loadData();
    } catch (err: any) {
      setError(err.message || 'Failed to create medicine batch');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredBatches = batches.filter((b: any) => {
    if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const medName = (b.medicine?.name || '').toLowerCase();
      const genName = (b.medicine?.genericName || '').toLowerCase();
      const batchNo = (b.batchNumber || '').toLowerCase();
      const facName = (b.facility?.name || '').toLowerCase();
      if (!medName.includes(q) && !genName.includes(q) && !batchNo.includes(q) && !facName.includes(q)) {
        return false;
      }
    }
    return true;
  });

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1200px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Pill color="#657166" /> Medicine Inventory
            </h1>
            <p style={{ color: '#657166', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              Live essential medicine stock batches, expiries, and facility allocations.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap' }}>
            <a
              href={OFFICIAL_TEMPLATE_URL}
              target="_blank"
              rel="noopener noreferrer"
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.85rem', borderRadius: '0.375rem', background: '#f8f4ee', border: '1px solid #cfd6c4', fontWeight: 600, fontSize: '0.85rem', color: '#2c3530', textDecoration: 'none' }}
            >
              Open LifeLink Inventory Template
            </a>
            <button onClick={() => void loadData()} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.85rem', borderRadius: '0.375rem', background: '#ffffff', border: '1px solid #cfd6c4', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}>
              <RefreshCw size={15} /> Refresh
            </button>
            <button onClick={() => setShowAdd(true)} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.5rem 0.95rem', borderRadius: '0.375rem', background: '#657166', color: '#ffffff', border: 'none', fontWeight: 600, fontSize: '0.85rem', cursor: 'pointer' }}>
              <Plus size={15} /> Add Batch
            </button>
          </div>
        </div>

        {/* Search & Filter Toolbar */}
        <div style={{ background: '#ffffff', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #e2e6da', marginBottom: '1.25rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="text"
            aria-label="Search medicine inventory"
            placeholder="Search by medicine name, generic name, batch #, or facility..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ flex: 1, minWidth: '220px', padding: '0.5rem 0.75rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.85rem' }}
          />
          <select
            aria-label="Filter by stock status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ padding: '0.5rem 0.75rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', fontSize: '0.85rem', background: '#ffffff' }}
          >
            <option value="ALL">All Statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="RESERVED">Reserved</option>
            <option value="EXPIRED">Expired</option>
          </select>
        </div>

        {error && (
          <div style={{ padding: '1rem', borderRadius: '0.5rem', background: '#fbeae3', border: '1px solid #f3c3b2', color: '#b8503a', marginBottom: '1.5rem' }}>
            {error}
          </div>
        )}

        <div style={{ background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e6da', overflowX: 'auto' }}>
          {loading ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#657166' }}>Loading medicine inventory...</div>
          ) : filteredBatches.length === 0 ? (
            <div style={{ padding: '3rem', textAlign: 'center', color: '#657166' }}>No inventory available.</div>
          ) : (
            <table style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left', fontSize: '0.85rem' }}>
              <thead>
                <tr style={{ background: '#f8f4ee', borderBottom: '1px solid #e2e6da', color: '#657166', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.75rem 1rem' }}>Medicine</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Batch #</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Facility</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Available / Total</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Expiry Date</th>
                  <th style={{ padding: '0.75rem 1rem' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {filteredBatches.map((b: any) => (
                  <tr key={b.id} style={{ borderBottom: '1px solid #f2f5ef' }}>
                    <td style={{ padding: '0.8rem 1rem', fontWeight: 600 }}>
                      {b.medicine?.name || b.medicineId.substring(0, 8)} <span style={{ color: '#657166', fontWeight: 400 }}>({b.medicine?.strength || 'Standard'})</span>
                    </td>
                    <td style={{ padding: '0.8rem 1rem', fontFamily: 'monospace', fontSize: '0.78rem' }}>{b.batchNumber}</td>
                    <td style={{ padding: '0.8rem 1rem' }}>{b.facility?.name || b.facilityId.substring(0, 8)}</td>
                    <td style={{ padding: '0.8rem 1rem' }}>
                      <strong>{b.availableUnits}</strong> / {b.totalUnits}
                    </td>
                    <td style={{ padding: '0.8rem 1rem' }}>{b.expiryDate}</td>
                    <td style={{ padding: '0.8rem 1rem' }}>
                      <span style={{ display: 'inline-block', padding: '0.15rem 0.45rem', borderRadius: '0.25rem', fontSize: '0.7rem', fontWeight: 700, background: b.status === 'AVAILABLE' ? '#d3e6d5' : '#f8dcd1', color: b.status === 'AVAILABLE' ? '#3e6648' : '#8c3a27' }}>
                        {b.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </main>

      {showAdd && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(44, 53, 48, 0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
          <div style={{ background: '#ffffff', borderRadius: '0.75rem', maxWidth: '480px', width: '100%', padding: '1.5rem', position: 'relative' }}>
            <button onClick={() => setShowAdd(false)} style={{ position: 'absolute', top: '1rem', right: '1rem', border: 'none', background: 'transparent', cursor: 'pointer', color: '#657166' }}>
              <X size={20} />
            </button>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 800, margin: '0 0 1rem' }}>Add Medicine Batch</h2>
            <form onSubmit={handleAddBatch}>
              {user?.role === 'ADMIN' && (
                <div style={{ marginBottom: '0.85rem' }}>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Facility</label>
                  <select value={facilityId} onChange={(e) => setFacilityId(e.target.value)} style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4' }}>
                    {facilities.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
                  </select>
                </div>
              )}
              <div style={{ marginBottom: '0.85rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Medicine</label>
                <select value={medicineId} onChange={(e) => setMedicineId(e.target.value)} style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4' }}>
                  {medicines.map((m) => <option key={m.id} value={m.id}>{m.name} ({m.strength})</option>)}
                </select>
              </div>
              <div style={{ marginBottom: '0.85rem' }}>
                <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Batch Number</label>
                <input type="text" required value={batchNumber} onChange={(e) => setBatchNumber(e.target.value)} placeholder="e.g. MED-2026-001" style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4' }} />
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.25rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Total Units</label>
                  <input type="number" min={1} required value={totalUnits} onChange={(e) => setTotalUnits(parseInt(e.target.value, 10) || 1)} style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '0.25rem' }}>Expiry Date</label>
                  <input type="date" required value={expiryDate} onChange={(e) => setExpiryDate(e.target.value)} style={{ width: '100%', padding: '0.5rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4' }} />
                </div>
              </div>
              <button type="submit" disabled={submitting} style={{ width: '100%', padding: '0.6rem', background: '#657166', color: '#fff', border: 'none', borderRadius: '0.375rem', fontWeight: 600, cursor: 'pointer' }}>
                {submitting ? 'Saving...' : 'Create Medicine Batch'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
