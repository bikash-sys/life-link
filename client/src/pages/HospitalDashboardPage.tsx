import React, { useEffect, useState } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { AppNavbar } from '../components/common/AppNavbar';
import { FacilityDashboard } from '../components/FacilityDashboard';
import { useAuth } from '../context/AuthContext';
import { apiClient } from '../api/client';
import { BloodInventoryBatch, MedicineInventoryBatch, AuthUser, MyFacilitySheetInfo, SheetColumnMapping, SheetPreviewResult, OFFICIAL_TEMPLATE_URL } from '../types/api';
import { GoogleSheetConfigSection } from '../components/common/GoogleSheetConfigSection';
import { useGeolocation } from '../hooks/useGeolocation';
import { Building2, Droplet, Pill, CheckCircle2, MapPin, Phone, Mail, RefreshCw, AlertTriangle } from 'lucide-react';

export const HospitalDashboardPage: React.FC = () => {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') || 'dashboard';
  const { requestLocation } = useGeolocation();

  const [bloodBatches, setBloodBatches] = useState<BloodInventoryBatch[]>([]);
  const [medBatches, setMedBatches] = useState<MedicineInventoryBatch[]>([]);
  const [loadingInv, setLoadingInv] = useState(false);

  const [facilitySheet, setFacilitySheet] = useState<MyFacilitySheetInfo | null>(null);
  const [sheetUrl, setSheetUrl] = useState('');
  const [sheetMapping, setSheetMapping] = useState<SheetColumnMapping>({});
  const [sheetPreview, setSheetPreview] = useState<SheetPreviewResult | null>(null);
  const [locAddress, setLocAddress] = useState('');
  const [locCity, setLocCity] = useState('');
  const [locState, setLocState] = useState('');
  const [locLat, setLocLat] = useState('');
  const [locLon, setLocLon] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [savingSettings, setSavingSettings] = useState(false);
  const [sheetNotice, setSheetNotice] = useState<string | null>(null);

  const loadFacilityData = async () => {
    try {
      const info = await apiClient.getMyFacilitySheet();
      setFacilitySheet(info);
      setSheetUrl(info.sheetUrl || '');
      setSheetMapping((info.sheetMapping as SheetColumnMapping) || {});
      setLocAddress(info.address || user?.address || '');
      setLocCity(info.city || '');
      setLocState(info.state || '');
      setLocLat(info.latitude !== null && info.latitude !== undefined ? String(info.latitude) : '');
      setLocLon(info.longitude !== null && info.longitude !== undefined ? String(info.longitude) : '');
    } catch {
      // Ignore
    }
  };

  const loadInventory = async () => {
    if (!user?.facilityId) return;
    setLoadingInv(true);
    try {
      const [blood, meds] = await Promise.all([
        apiClient.listFacilityBloodInventory(user.facilityId).catch(() => []),
        apiClient.listFacilityMedicineInventory(user.facilityId).catch(() => []),
      ]);
      setBloodBatches(blood);
      setMedBatches(meds);
    } finally {
      setLoadingInv(false);
    }
  };

  useEffect(() => {
    void loadFacilityData();
    void loadInventory();
  }, [user?.facilityId]);

  const handleManualSync = async () => {
    setSyncing(true);
    setSheetNotice(null);
    try {
      const res = await apiClient.syncMyFacilitySheet();
      await Promise.all([loadFacilityData(), loadInventory()]);
      setSheetNotice(
        res.synced
          ? 'Google Sheets inventory synced successfully.'
          : `Sync failed: ${res.error || 'Unable to fetch sheet'}`
      );
    } catch (err: any) {
      setSheetNotice(err.message || 'Sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleSaveFacilitySettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setSheetNotice(null);
    try {
      const latNum = locLat.trim() ? Number(locLat) : null;
      const lonNum = locLon.trim() ? Number(locLon) : null;
      await apiClient.updateMyFacilitySheet({
        sheetUrl: sheetUrl.trim() || undefined,
        sheetMapping,
        address: locAddress.trim() || undefined,
        city: locCity.trim() || undefined,
        state: locState.trim() || undefined,
        latitude: latNum !== null && !Number.isNaN(latNum) ? latNum : null,
        longitude: lonNum !== null && !Number.isNaN(lonNum) ? lonNum : null,
      });
      await Promise.all([loadFacilityData(), loadInventory()]);
      setSheetNotice('Facility location & Google Sheets settings saved and synced.');
    } catch (err: any) {
      setSheetNotice(err.message || 'Failed to save facility settings.');
    } finally {
      setSavingSettings(false);
    }
  };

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
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1200px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', margin: 0 }}>
              {user?.hospitalName || user?.facilityName || 'Hospital Operations Portal'}
            </h1>
            <p style={{ color: '#657166', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
              Manage your facility&apos;s verified inventory, incoming requests, and institutional profile.
            </p>
          </div>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', padding: '0.35rem 0.75rem', borderRadius: '9999px', background: '#d3e6d5', color: '#3e6648', fontSize: '0.78rem', fontWeight: 700 }}>
            <CheckCircle2 size={14} /> APPROVED HOSPITAL
          </span>
        </div>

        {activeTab === 'profile' ? (
          <div style={{ background: '#ffffff', borderRadius: '0.75rem', border: '1px solid #e2e6da', padding: '1.75rem' }}>
            <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: '#2c3530', margin: '0 0 1rem', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Building2 size={20} color="#2e6e7b" /> Facility Profile
            </h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem', fontSize: '0.9rem' }}>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Hospital / Institution Name</span>
                <strong>{user?.hospitalName || user?.name}</strong>
              </div>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Contact Person</span>
                <strong>{user?.contactPerson || '—'}</strong>
              </div>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Official Email</span>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Mail size={14} /> {user?.email}</strong>
              </div>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Phone Number</span>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><Phone size={14} /> {user?.phone || '—'}</strong>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Address</span>
                <strong style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}><MapPin size={14} /> {user?.address || '—'}</strong>
              </div>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Linked Facility ID</span>
                <code style={{ fontSize: '0.8rem', background: '#f2f5ef', padding: '0.15rem 0.4rem', borderRadius: '0.25rem' }}>{user?.facilityId || 'Pending assignment'}</code>
              </div>
              <div>
                <span style={{ color: '#657166', display: 'block', fontSize: '0.75rem' }}>Sheet Sync Status</span>
                <strong>{facilitySheet?.syncStatus || 'NEVER_SYNCED'}</strong>
                {facilitySheet?.lastSuccessfulSyncAt && (
                  <div style={{ fontSize: '0.75rem', color: '#657166' }}>
                    Last synced: {new Date(facilitySheet.lastSuccessfulSyncAt).toLocaleString()}
                  </div>
                )}
              </div>
            </div>

            {sheetNotice && (
              <div style={{ marginTop: '1rem', padding: '0.75rem', borderRadius: '0.5rem', background: '#eaf0e8', border: '1px solid #cfd6c4', color: '#48524a', fontSize: '0.85rem' }}>
                {sheetNotice}
              </div>
            )}

            <form onSubmit={handleSaveFacilitySettings} style={{ marginTop: '1.5rem', borderTop: '1px solid #e2e6da', paddingTop: '1.25rem' }}>
              <h3 style={{ fontSize: '1rem', fontWeight: 700, color: '#2c3530', margin: '0 0 0.75rem' }}>
                Location Coordinates &amp; Address
              </h3>
              <div className="form-grid" style={{ marginBottom: '0.75rem' }}>
                <div className="form-field">
                  <label className="form-label">Address</label>
                  <input className="form-control" value={locAddress} onChange={(e) => setLocAddress(e.target.value)} />
                </div>
                <div className="form-field">
                  <label className="form-label">City</label>
                  <input className="form-control" value={locCity} onChange={(e) => setLocCity(e.target.value)} />
                </div>
                <div className="form-field">
                  <label className="form-label">State</label>
                  <input className="form-control" value={locState} onChange={(e) => setLocState(e.target.value)} />
                </div>
                <div className="form-field">
                  <label className="form-label">Latitude</label>
                  <input className="form-control" type="number" step="any" value={locLat} onChange={(e) => setLocLat(e.target.value)} />
                </div>
                <div className="form-field">
                  <label className="form-label">Longitude</label>
                  <input className="form-control" type="number" step="any" value={locLon} onChange={(e) => setLocLon(e.target.value)} />
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.25rem', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="ll-btn ll-btn-secondary"
                  onClick={async () => {
                    const c = await apiClient.geocodeAddress({ address: locAddress, city: locCity, state: locState });
                    if (c) {
                      setLocLat(String(c.latitude));
                      setLocLon(String(c.longitude));
                    }
                  }}
                >
                  Detect from Address
                </button>
                <button
                  type="button"
                  className="ll-btn ll-btn-secondary"
                  onClick={async () => {
                    const c = await requestLocation();
                    if (c) {
                      setLocLat(String(c.latitude));
                      setLocLon(String(c.longitude));
                    }
                  }}
                >
                  Pin Current GPS
                </button>
              </div>

              <GoogleSheetConfigSection
                sheetUrl={sheetUrl}
                onSheetUrlChange={setSheetUrl}
                mapping={sheetMapping}
                onMappingChange={setSheetMapping}
                preview={sheetPreview}
                onPreviewChange={setSheetPreview}
                required={false}
              />

              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
                <button type="submit" disabled={savingSettings} className="ll-btn ll-btn-primary">
                  {savingSettings ? 'Saving & Syncing...' : 'Save Settings & Sync'}
                </button>
                <button type="button" disabled={syncing} className="ll-btn ll-btn-secondary" onClick={() => void handleManualSync()}>
                  <RefreshCw size={15} /> {syncing ? 'Syncing...' : 'Sync Now'}
                </button>
              </div>
            </form>
          </div>
        ) : (
          <>
            {/* Summary Cards */}
            {activeTab === 'dashboard' && (
              <>
                {sheetNotice && (
                  <div style={{ marginBottom: '1rem', padding: '0.75rem 1rem', borderRadius: '0.5rem', background: '#eaf0e8', border: '1px solid #cfd6c4', color: '#48524a', fontSize: '0.85rem' }}>
                    {sheetNotice}
                  </div>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
                  <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e6da' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#657166' }}>BLOOD BATCHES (SYNCED)</span>
                      <Droplet size={18} color="#d0694f" />
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', marginTop: '0.5rem' }}>
                      {loadingInv ? '—' : bloodBatches.length}
                    </div>
                    <Link to="/blood-inventory" style={{ fontSize: '0.8rem', color: '#2e6e7b', fontWeight: 600, textDecoration: 'none', display: 'inline-block', marginTop: '0.5rem' }}>
                      View Blood Inventory →
                    </Link>
                  </div>

                  <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e6da' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#657166' }}>MEDICINE BATCHES (SYNCED)</span>
                      <Pill size={18} color="#7e8b7f" />
                    </div>
                    <div style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', marginTop: '0.5rem' }}>
                      {loadingInv ? '—' : medBatches.length}
                    </div>
                  </div>

                  <div style={{ background: '#ffffff', padding: '1.25rem', borderRadius: '0.5rem', border: '1px solid #e2e6da' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: '#657166' }}>GOOGLE SHEETS SYNC</span>
                      {facilitySheet?.isStale ? <AlertTriangle size={18} color="#d9a15c" /> : <RefreshCw size={18} color="#5c8a66" />}
                    </div>
                    <div style={{ fontSize: '1rem', fontWeight: 700, color: '#2c3530', marginTop: '0.5rem' }}>
                      {facilitySheet?.sheetUrl ? facilitySheet.syncStatus || 'CONNECTED' : 'NOT CONNECTED'}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#657166', marginTop: '0.25rem' }}>
                      {facilitySheet?.lastSuccessfulSyncAt
                        ? `Last synced: ${new Date(facilitySheet.lastSuccessfulSyncAt).toLocaleString()}`
                        : 'Not synced yet'}
                    </div>
                    {facilitySheet?.lastSyncError && (
                      <div style={{ fontSize: '0.74rem', color: '#b8503a', marginTop: '0.25rem' }}>
                        {facilitySheet.lastSyncError}
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.6rem', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="ll-btn ll-btn-secondary"
                        style={{ padding: '0.3rem 0.65rem', fontSize: '0.76rem' }}
                        disabled={syncing || !facilitySheet?.sheetUrl}
                        onClick={() => void handleManualSync()}
                      >
                        <RefreshCw size={13} /> {syncing ? 'Syncing...' : 'Sync Now'}
                      </button>
                      <Link to="/hospital-dashboard?tab=profile" style={{ fontSize: '0.78rem', color: '#2e6e7b', fontWeight: 600, textDecoration: 'none', alignSelf: 'center' }}>
                        Update Google Sheet Link →
                      </Link>
                    </div>
                    <div style={{ marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid #f2f5ef', fontSize: '0.75rem' }}>
                      <a
                        href={OFFICIAL_TEMPLATE_URL}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: '#2c3530', fontWeight: 600, textDecoration: 'underline' }}
                      >
                        Open LifeLink Inventory Template
                      </a>
                      <span style={{ color: '#657166' }}> (File → Make a copy, then paste your link)</span>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* Incoming Requests & Fulfilment */}
            {authUserPayload && <FacilityDashboard user={authUserPayload} />}
          </>
        )}
      </main>
    </div>
  );
};
