import React, { useState, useEffect } from 'react';
import { AppNavbar } from '../components/common/AppNavbar';
import { MedicalNotice } from '../components/common/MedicalNotice';
import { apiClient } from '../api/client';
import { Facility, BloodInventoryBatch, MedicineInventoryBatch } from '../types/api';
import { Droplet, Pill, Building2 } from 'lucide-react';

export const DashboardPage: React.FC = () => {
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [selectedFacilityId, setSelectedFacilityId] = useState<string>('');
  const [bloodBatches, setBloodBatches] = useState<BloodInventoryBatch[]>([]);
  const [medicineBatches, setMedicineBatches] = useState<MedicineInventoryBatch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiClient
      .listFacilities()
      .then((data) => {
        setFacilities(data);
        if (data.length > 0) {
          setSelectedFacilityId(data[0].id);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    if (!selectedFacilityId) return;
    Promise.all([
      apiClient.listFacilityBloodInventory(selectedFacilityId).catch(() => []),
      apiClient.listFacilityMedicineInventory(selectedFacilityId).catch(() => []),
    ]).then(([blood, meds]) => {
      setBloodBatches(blood);
      setMedicineBatches(meds);
    });
  }, [selectedFacilityId]);

  const totalBloodUnits = bloodBatches.reduce((sum, b) => sum + b.availableUnits, 0);

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />
      <main style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <MedicalNotice />

        <div style={{ margin: '1.5rem 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', margin: 0 }}>Facility Network Overview</h1>
            <p style={{ color: '#657166', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              Live blood and essential medicine availability across connected healthcare facilities.
            </p>
          </div>
          {facilities.length > 0 && (
            <select
              value={selectedFacilityId}
              onChange={(e) => setSelectedFacilityId(e.target.value)}
              style={{ padding: '0.5rem 0.75rem', borderRadius: '0.375rem', border: '1px solid #cfd6c4', background: '#fff' }}
            >
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>{f.name} ({f.city})</option>
              ))}
            </select>
          )}
        </div>

        {loading ? (
          <div style={{ padding: '3rem', textAlign: 'center', color: '#657166' }}>Loading network overview...</div>
        ) : facilities.length === 0 ? (
          <div style={{ padding: '3rem', textAlign: 'center', background: '#fff', borderRadius: '0.5rem', border: '1px solid #e2e6da', color: '#657166' }}>
            No facilities found in the database.
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
            <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e6da' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#657166', fontSize: '0.8rem', fontWeight: 600 }}>
                <span>CONNECTED FACILITIES</span>
                <Building2 size={18} color="#2e6e7b" />
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.5rem' }}>{facilities.length}</div>
            </div>
            <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e6da' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#657166', fontSize: '0.8rem', fontWeight: 600 }}>
                <span>AVAILABLE BLOOD UNITS</span>
                <Droplet size={18} color="#d0694f" />
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.5rem' }}>{totalBloodUnits}</div>
            </div>
            <div style={{ background: '#fff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e6da' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', color: '#657166', fontSize: '0.8rem', fontWeight: 600 }}>
                <span>MEDICINE BATCHES</span>
                <Pill size={18} color="#7e8b7f" />
              </div>
              <div style={{ fontSize: '1.75rem', fontWeight: 800, marginTop: '0.5rem' }}>{medicineBatches.length}</div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
