import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppNavbar } from '../../components/common/AppNavbar';
import { apiClient } from '../../api/client';
import { BloodGroup, BloodComponent, UrgencyLevel } from '../../types/api';
import { useGeolocation } from '../../hooks/useGeolocation';
import { Droplet, Search, MapPin, Building2, AlertTriangle, ArrowRight, Navigation } from 'lucide-react';

export const BloodSearchPage: React.FC = () => {
  const navigate = useNavigate();
  const { coords, status: geoStatus, errorMessage: geoError, requestLocation } = useGeolocation();
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [components, setComponents] = useState<BloodComponent[]>([]);
  const [selectedComponentId, setSelectedComponentId] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [urgency, setUrgency] = useState<UrgencyLevel>('NORMAL');
  const [city, setCity] = useState('');

  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .listBloodComponents()
      .then((data) => {
        setComponents(data);
        if (data.length > 0) {
          setSelectedComponentId(data[0].id);
        }
      })
      .catch(() => {});
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      let activeCoords = coords;
      if (!activeCoords && geoStatus === 'idle') {
        activeCoords = await requestLocation();
      }
      const data = await apiClient.checkBloodAvailability({
        bloodGroup,
        componentId: selectedComponentId || undefined,
        quantity,
        city: city.trim() || undefined,
        latitude: activeCoords?.latitude,
        longitude: activeCoords?.longitude,
      });
      setResults(data);
    } catch (err: any) {
      setError(err.message || 'Failed to search blood availability');
    } finally {
      setLoading(false);
    }
  };

  const handleRequestClick = (facilityId?: string) => {
    const qs = new URLSearchParams({
      type: 'BLOOD',
      bg: bloodGroup,
      comp: selectedComponentId,
      qty: String(quantity),
      urgency,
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
            <Droplet color="#d0694f" /> Blood Availability Search
          </h1>
          <p style={{ color: '#657166', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
            Search real-time compatible, unexpired, unreserved blood supply across verified network facilities.
          </p>
        </div>

        {/* Search Form */}
        <div className="panel-card">
          <form onSubmit={handleSearch} className="form-grid">
            <div className="form-field">
              <label htmlFor="blood-group-select" className="form-label">
                Blood Group
              </label>
              <select
                id="blood-group-select"
                className="form-select"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
              >
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="blood-comp-select" className="form-label">
                Blood Component
              </label>
              <select
                id="blood-comp-select"
                className="form-select"
                value={selectedComponentId}
                onChange={(e) => setSelectedComponentId(e.target.value)}
              >
                {components.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="blood-qty-input" className="form-label">
                Units Required
              </label>
              <input
                id="blood-qty-input"
                type="number"
                className="form-control"
                min={1}
                max={20}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
              />
            </div>

            <div className="form-field">
              <label htmlFor="blood-urgency-select" className="form-label">
                Urgency
              </label>
              <select
                id="blood-urgency-select"
                className="form-select"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
              >
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="blood-city-input" className="form-label">
                City / Location (Optional)
              </label>
              <input
                id="blood-city-input"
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
                disabled={loading}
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
            <div style={{ background: '#f8f4ee', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #e2e6da', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ fontSize: '0.85rem', color: '#535f56' }}>
                Recipient: <strong style={{ color: '#2c3530' }}>{results.recipientBloodGroup}</strong> | Compatible Donor Groups:{' '}
                <strong style={{ color: '#2c3530' }}>{results.compatibleDonorGroups?.join(', ')}</strong> | Component:{' '}
                <strong>{results.componentCode}</strong>
              </div>
              {results.lastUpdated && (
                <div style={{ fontSize: '0.78rem', color: '#657166' }}>
                  Updated: {new Date(results.lastUpdated).toLocaleTimeString()}
                </div>
              )}
            </div>

            {results.matches?.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e6da', color: '#657166' }}>
                <AlertTriangle size={32} color="#d9a15c" style={{ margin: '0 auto 0.5rem' }} />
                <div style={{ display: 'inline-block', padding: '0.25rem 0.6rem', borderRadius: '0.375rem', fontSize: '0.75rem', fontWeight: 700, background: '#f8dcd1', color: '#8c3a27', marginBottom: '0.75rem' }}>
                  NOT AVAILABLE
                </div>
                <h3 style={{ margin: '0 0 0.5rem', color: '#2c3530' }}>No Current Availability Found</h3>
                <p style={{ margin: '0 0 1.25rem' }}>
                  No facilities currently hold unreserved, unexpired compatible blood matching your search. You can still submit a request so facilities can review it.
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
                            {m.totalAvailableUnits} compatible units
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
                          Request this blood <ArrowRight size={14} />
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
