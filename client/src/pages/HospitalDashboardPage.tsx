import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { AppNavbar } from '../components/common/AppNavbar';
import { FacilityDashboard } from '../components/FacilityDashboard';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import { BloodInventoryBatch, MedicineInventoryBatch, AuthUser } from '../types/api';
import { Building2, Droplet, Pill, CheckCircle2, MapPin, Phone, Mail } from 'lucide-react';

export const HospitalDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'dashboard';

  const [bloodBatches, setBloodBatches] = useState<BloodInventoryBatch[]>([]);
  const [medBatches, setMedBatches] = useState<MedicineInventoryBatch[]>([]);
  const [loadingInv, setLoadingInv] = useState(false);

  useEffect(() => {
    if (!user?.facilityId) return;
    setLoadingInv(true);
    Promise.all([
      apiClient.listFacilityBloodInventory(user.facilityId).catch(() => []),
      apiClient.listFacilityMedicineInventory(user.facilityId).catch(() => []),
    ])
      .then(([blood, meds]) => {
        setBloodBatches(blood);
        setMedBatches(meds);
      })
      .finally(() => setLoadingInv(false));
  }, [user?.facilityId]);

  const authUserPayload: AuthUser | null = user
    ? {
        id: user.id,
        email: user.email,
        fullName: user.fullName || user.name,
        phone: user.phone || '',
        role: (user.role as any) || 'HOSPITAL',
        facilityId: user.facilityId || null,
        hospitalName: user.hospitalName || user.facilityName || null,
        contactPerson: user.contactPerson || null,
        address: user.address || null,
        approvalStatus: user.approvalStatus || 'APPROVED',
      }
    : null;

  return (
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1200px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
              {user?.hospitalName || user?.facilityName || 'Hospital Operations Portal'}
            </h1>
            <p style={{ color: '#64748b', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              Manage your facility&apos;s verified inventory, incoming requests, and institutional profile.
            </p>
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.35rem 0.75rem', borderRadius: '9999px', background: '#dcfce7', color: '#166534', fontSize: '0.78rem', fontWeight: 700 }}>
            <CheckCircle2 size={14} /> APPROVED HOSPITAL
          </span>
        </div>

        {activeTab === 'profile' ? (
          <div style={{ background: '#ffffff', borderRadius: '0.75rem', border: '1px solid #e2e8f0', padding: '1.75rem' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#0f172a', margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Building2 size={20} color="#0284c7" /> Facility Profile
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', fontSize: '0.9rem' }}>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem' }}>Hospital / Institution Name</span>
                <strong>{user?.hospitalName || user?.name}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem' }}>Contact Person</span>
                <strong>{user?.contactPerson || '—'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem' }}>Official Email</span>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Mail size={14} /> {user?.email}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem' }}>Phone Number</span>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Phone size={14} /> {user?.phone || '—'}</strong>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem' }}>Address</span>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><MapPin size={14} /> {user?.address || '—'}</strong>
              </div>
              <div>
                <span style={{ color: '#64748b', display: 'block', fontSize: '0.75rem' }}>Linked Facility ID</span>
                <code style={{ fontSize: '0.8rem', background: '#f1f5f9', padding: '0.15rem 0.4rem', borderRadius: '0.25rem' }}>{user?.facilityId || 'Pending assignment'}</code>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            {activeTab === 'dashboard' && (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
                <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>BLOOD BATCHES (OWN FACILITY)</span>
                    <Droplet size={18} color="#ef4444" />
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.5rem' }}>
                    {loadingInv ? '—' : bloodBatches.length}
                  </div>
                  <Link to="/blood-inventory" style={{ fontSize: '0.8rem', color: '#0284c7', fontWeight: 600, textDecoration: 'none', display: 'inline-block', marginTop: '0.5rem' }}>
                    Manage Blood Inventory →
                  </Link>
                </div>

                <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#64748b' }}>MEDICINE BATCHES (OWN FACILITY)</span>
                    <Pill size={18} color="#3b82f6" />
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', marginTop: '0.5rem' }}>
                    {loadingInv ? '—' : medBatches.length}
                  </div>
                </div>
              </div>
            )}

            {/* Incoming Requests & Fulfilment */}
            {authUserPayload && <FacilityDashboard user={authUserPayload} />}
          </>
        )}
      </main>
    </div>
  );
};
