import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppNavbar } from '../../components/common/AppNavbar';
import { apiClient } from '../../api/client';
import { Medicine } from '../../types/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import { Pill, Search, MapPin, Building2, AlertTriangle, ArrowRight, Navigation } from 'lucide-react';

export const MedicineSearchPage: React.FC = () => {
  const navigate = useNavigate();
  const { coords, status: geoStatus, errorMessage: geoError, requestLocation } = useGeolocation();
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [keyword, setKeyword] = useState('');
  const [selectedMedicineId, setSelectedMedicineId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [city, setCity] = useState('');

  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .listMedicines()
      .then((data) => {
        setMedicines(data);
        if (data.length > 0) {
          setSelectedMedicineId(data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const filteredMedicines = useMemo(() => {
    if (!keyword.trim()) return medicines;
    const term = keyword.trim().toLowerCase();
    return medicines.filter(
      (m) =>
        m.name.toLowerCase().includes(term) ||
        m.genericName.toLowerCase().includes(term) ||
        m.strength.toLowerCase().includes(term) ||
        m.dosageForm.toLowerCase().includes(term)
    );
  }, [medicines, keyword]);

  useEffect(() => {
    if (filteredMedicines.length > 0 && !filteredMedicines.some((m) => m.id === selectedMedicineId)) {
      setSelectedMedicineId(filteredMedicines[0].id);
    }
  }, [filteredMedicines, selectedMedicineId]);

  const selectedMedObj = medicines.find((m) => m.id === selectedMedicineId);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMedicineId) return;
    setLoading(true);
    setError(null);
    try {
      let activeCoords = coords;
      if (!activeCoords && geoStatus === 'idle') {
        activeCoords = await requestLocation();
      }
      const data = await apiClient.checkMedicineAvailability({
        medicineId: selectedMedicineId,
        quantity,
        city: city.trim() || undefined,
        allowPartial: true,
        latitude: activeCoords?.latitude,
        longitude: activeCoords?.longitude,
      });
      setResults(data);
    } catch (err: any) {
      setError(err.message || 'Failed to search medicine availability');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestClick = (facilityId?: string) => {
    const qs = new URLSearchParams({
      type: 'MEDICINE',
      med: selectedMedicineId,
      qty: String(quantity),
    });
    if (facilityId) qs.set('fac', facilityId);
    if (city.trim()) qs.set('city', city.trim());
    navigate(`/requests/new?${qs.toString()}`);
  };

  return (
    <div style={{ minHeight: '100vh', background: 'transparent' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#2c3530', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Pill color="#7e8b7f" /> Essential Medicine Availability Search
          </h1>
          <p style={{ color: '#657166', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
            Search by medicine name, generic name, strength, or dosage form across verified hospital pharmacies.
          </p>
        </div>

        {/* Search Form */}
        <div className="panel-card">
          <form onSubmit={handleSearch} className="form-grid">
            <div className="form-field">
              <label htmlFor="med-keyword" className="form-label">
                Medicine Search (Name / Generic / Strength)
              </label>
              <input
                id="med-keyword"
                type="text"
                className="form-control"
                placeholder="e.g. Paracetamol, Insulin, 500mg"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
              />
            </div>

            <div className="form-field">
              <label htmlFor="med-select" className="form-label">
                Select Medicine
              </label>
              <select
                id="med-select"
                className="form-select"
                value={selectedMedicineId}
                onChange={(e) => setSelectedMedicineId(e.target.value)}
              >
                {filteredMedicines.length === 0 ? (
                  <option value="">No matching medicines</option>
                ) : (
                  filteredMedicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} ({m.genericName} {m.strength} • {m.dosageForm})
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="med-qty" className="form-label">
                Quantity Required
              </label>
              <input
                id="med-qty"
                type="number"
                className="form-control"
                min={1}
                max={500}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
              />
            </div>

            <div className="form-field">
              <label htmlFor="med-city" className="form-label">
                City / Location (Optional)
              </label>
              <input
                id="med-city"
                type="text"
                className="form-control"
                placeholder="e.g. Mumbai, Bangalore"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>

            <div className="form-field">
              <button
                type="submit"
                disabled={loading || !selectedMedicineId}
                className="ll-btn ll-btn-primary"
                style={{ width: '100%' }}
              >
                <Search size={16} /> {loading ? 'Searching...' : 'Check Availability'}
              </button>
            </div>
          </form>

          <div style={{ marginTop: '0.9rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.82rem', color: '#535f56' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              <Navigation size={14} color={coords ? '#5c8a66' : '#2e6e7b'} />
              {coords ? (
                <span style={{ color: '#3e6648', fontWeight: 600 }}>
                  Using your current location to sort nearest hospitals first.
                </span>
              ) : geoError ? (
                <span style={{ color: '#a8742f' }}>{geoError}</span>
              ) : (
                <span>Enable location to sort matching hospitals nearest-first, or enter a city above.</span>
              )}
            </div>
            {!coords && geoStatus !== 'denied' && (
              <button
                type="button"
                className="ll-btn ll-btn-secondary"
                onClick={() => void requestLocation()}
                style={{ padding: '0.35rem 0.75rem', fontSize: '0.78rem' }}
              >
                <Navigation size={13} /> {geoStatus === 'requesting' ? 'Locating...' : 'Use My Location'}
              </button>
            )}
          </div>
        </div>

        {error && (
          <div style={{ padding: '1rem', borderRadius: '0.5rem', background: '#fbeae3', border: '1px solid #f3c3b2', color: '#b8503a', marginBottom: '1.5rem' }}>
            {error}
          </div>
        )}

        {/* Results */}
        {results && (
          <div>
            {selectedMedObj && (
              <div style={{ background: '#f8f4ee', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #e2e6da', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ fontSize: '0.85rem', color: '#535f56' }}>
                  Medicine: <strong style={{ color: '#2c3530' }}>{selectedMedObj.name}</strong> ({selectedMedObj.genericName}, {selectedMedObj.strength}, {selectedMedObj.dosageForm})
                </div>
                {results.lastUpdated && (
                  <div style={{ fontSize: '0.78rem', color: '#657166' }}>
                    Updated: {new Date(results.lastUpdated).toLocaleTimeString()}
                  </div>
                )}
              </div>
            )}

            {results.matches?.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e6da', color: '#657166' }}>
                <AlertTriangle size={32} color="#d9a15c" style={{ margin: '0 auto 0.5rem' }} />
                <div style={{ display: 'inline-block', padding: '0.25rem 0.6rem', borderRadius: '0.375rem', fontSize: '0.75rem', fontWeight: 700, background: '#f8dcd1', color: '#8c3a27', marginBottom: '0.75rem' }}>
                  NOT AVAILABLE
                </div>
                <h3 style={{ margin: '0 0 0.5rem', color: '#2c3530' }}>No Current Availability Found</h3>
                <p style={{ margin: '0 0 1.25rem' }}>
                  No accredited pharmacies currently hold unexpired, unreserved stock matching this quantity. You can still submit a request so facilities can review it.
                </p>
                <button
                  onClick={() => handleRequestClick()}
                  style={{
                    padding: '0.6rem 1.25rem',
                    borderRadius: '0.375rem',
                    background: '#2c3530',
                    color: '#ffffff',
                    fontWeight: 600,
                    fontSize: '0.875rem',
                    border: 'none',
                    cursor: 'pointer',
                  }}
                >
                  Submit Request Anyway
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: '1rem' }}>
                {results.matches.map((m: any) => {
                  const isAvailable = m.availabilityStatus === 'AVAILABLE';
                  const isPartial = m.availabilityStatus === 'PARTIALLY_AVAILABLE';

                  return (
                    <div
                      key={m.facilityId}
                      style={{
                        background: '#ffffff',
                        padding: '1.25rem',
                        borderRadius: '0.5rem',
                        border: '1px solid #e2e6da',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '1rem',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                          <Building2 size={18} color="#2e6e7b" />
                          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#2c3530' }}>
                            {m.facilityName}
                          </h3>
                          {m.isVerified && (
                            <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.35rem', borderRadius: '0.2rem', background: '#d3e6d5', color: '#3e6648', fontWeight: 600 }}>
                              Verified
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.82rem', color: '#657166', flexWrap: 'wrap' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <MapPin size={14} /> {m.address ? `${m.address}, ` : ''}{m.city}, {m.state}
                          </span>
                          <span>•</span>
                          <span style={{ fontWeight: 600, color: m.distanceKm !== null ? '#2e6e7b' : '#657166' }}>
                            {m.distanceKm !== null && m.distanceKm !== undefined ? `${m.distanceKm} km away` : 'Distance unavailable'}
                          </span>
                          <span>•</span>
                          <span>
                            {isAvailable
                              ? 'Available — matching supply has been found.'
                              : isPartial
                              ? 'Only partial availability found. You may still submit your request.'
                              : 'No current availability found.'}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#657166', marginTop: '0.25rem', display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                          {m.lastUpdated && <span>Last synced: {new Date(m.lastUpdated).toLocaleString()}</span>}
                          {m.isStale && (
                            <span style={{ color: '#a8742f', background: '#fde8d3', padding: '0.1rem 0.4rem', borderRadius: '0.25rem', fontWeight: 600 }}>
                              Sync delayed — verify with hospital
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                        <div style={{ textAlign: 'center' }}>
                          <span
                            style={{
                              display: 'inline-block',
                              padding: '0.25rem 0.6rem',
                              borderRadius: '0.375rem',
                              fontSize: '0.75rem',
                              fontWeight: 700,
                              background: isAvailable ? '#d3e6d5' : isPartial ? '#fdf3e6' : '#f8dcd1',
                              color: isAvailable ? '#3e6648' : isPartial ? '#7c5a25' : '#8c3a27',
                            }}
                          >
                            {isAvailable ? 'AVAILABLE' : isPartial ? 'PARTIALLY AVAILABLE' : 'NOT AVAILABLE'}
                          </span>
                          <div style={{ fontSize: '0.74rem', color: '#657166', marginTop: '0.25rem' }}>
                            {m.totalAvailableUnits} units ready
                          </div>
                        </div>

                        <button
                          onClick={() => handleRequestClick(m.facilityId)}
                          style={{
                            padding: '0.55rem 1rem',
                            borderRadius: '0.375rem',
                            background: '#2c3530',
                            color: '#ffffff',
                            fontWeight: 600,
                            fontSize: '0.85rem',
                            border: 'none',
                            cursor: 'pointer',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                          }}
                        >
                          Request this medicine <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
