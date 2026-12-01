import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppNavbar } from '../../components/common/AppNavbar';
import { apiClient } from '../../api/client';
import { BloodGroup, BloodComponent, UrgencyLevel } from '../../types/api';
import { Droplet, Search, MapPin, Building2, AlertTriangle, ArrowRight } from 'lucide-react';

export const BloodSearchPage: React.FC = () => {
  const navigate = useNavigate();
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
      const data = await apiClient.checkBloodAvailability({
        bloodGroup,
        componentId: selectedComponentId || undefined,
        quantity,
        city: city.trim() || undefined,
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
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Droplet color="#ef4444" /> Blood Availability Search
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
            Search real-time compatible, unexpired, unreserved blood supply across verified network facilities.
          </p>
        </div>

        {/* Search Form */}
        <div style={{ background: '#ffffff', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', marginBottom: '2rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <form onSubmit={handleSearch} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '1rem', alignItems: 'flex-end' }}>
            <div>
              <label htmlFor="blood-group-select" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Blood Group
              </label>
              <select
                id="blood-group-select"
                value={bloodGroup}
                onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                style={{ width: '100%', padding: '0.6rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.875rem', background: '#ffffff', fontWeight: 600 }}
              >
                {['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map((bg) => (
                  <option key={bg} value={bg}>{bg}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="blood-comp-select" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Blood Component
              </label>
              <select
                id="blood-comp-select"
                value={selectedComponentId}
                onChange={(e) => setSelectedComponentId(e.target.value)}
                style={{ width: '100%', padding: '0.6rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.875rem', background: '#ffffff' }}
              >
                {components.map((c) => (
                  <option key={c.id} value={c.id}>{c.name} ({c.code})</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="blood-qty-input" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Units Required
              </label>
              <input
                id="blood-qty-input"
                type="number"
                min={1}
                max={20}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                style={{ width: '100%', padding: '0.6rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.875rem' }}
              />
            </div>

            <div>
              <label htmlFor="blood-urgency-select" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Urgency
              </label>
              <select
                id="blood-urgency-select"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
                style={{ width: '100%', padding: '0.6rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.875rem', background: '#ffffff' }}
              >
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>

            <div>
              <label htmlFor="blood-city-input" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                City / Location (Optional)
              </label>
              <input
                id="blood-city-input"
                type="text"
                placeholder="e.g. Mumbai, Bangalore"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                style={{ width: '100%', padding: '0.6rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.875rem' }}
              />
            </div>

            <div>
              <button
                type="submit"
                disabled={loading}
                style={{
                  width: '100%',
                  padding: '0.65rem 1rem',
                  borderRadius: '0.375rem',
                  background: '#ef4444',
                  color: '#ffffff',
                  border: 'none',
                  fontWeight: 600,
                  fontSize: '0.875rem',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.4rem',
                }}
              >
                <Search size={16} /> {loading ? 'Searching...' : 'Check Availability'}
              </button>
            </div>
          </form>
        </div>

        {error && (
          <div style={{ padding: '1rem', borderRadius: '0.5rem', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', marginBottom: '1.5rem' }}>
            {error}
          </div>
        )}

        {/* Results */}
        {results && (
          <div>
            <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ fontSize: '0.85rem', color: '#475569' }}>
                Recipient: <strong style={{ color: '#0f172a' }}>{results.recipientBloodGroup}</strong> | Compatible Donor Groups:{' '}
                <strong style={{ color: '#0f172a' }}>{results.compatibleDonorGroups?.join(', ')}</strong> | Component:{' '}
                <strong>{results.componentCode}</strong>
              </div>
              {results.lastUpdated && (
                <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                  Updated: {new Date(results.lastUpdated).toLocaleTimeString()}
                </div>
              )}
            </div>

            {results.matches?.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e8f0', color: '#64748b' }}>
                <AlertTriangle size={32} color="#f59e0b" style={{ margin: '0 auto 0.5rem' }} />
                <div style={{ display: 'inline-block', padding: '0.25rem 0.6rem', borderRadius: '0.375rem', fontSize: '0.75rem', fontWeight: 700, background: '#fee2e2', color: '#991b1b', marginBottom: '0.75rem' }}>
                  NOT AVAILABLE
                </div>
                <h3 style={{ margin: '0 0 0.5rem', color: '#0f172a' }}>No Current Availability Found</h3>
                <p style={{ margin: '0 0 1.25rem' }}>
                  No facilities currently hold unreserved, unexpired compatible blood matching your search. You can still submit a request so facilities can review it.
                </p>
                <button
                  onClick={() => handleRequestClick()}
                  style={{
                    padding: '0.6rem 1.25rem',
                    borderRadius: '0.375rem',
                    background: '#0f172a',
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
                        border: '1px solid #e2e8f0',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        gap: '1rem',
                      }}
                    >
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
                          <Building2 size={18} color="#0284c7" />
                          <h3 style={{ margin: 0, fontSize: '1.1rem', fontWeight: 700, color: '#0f172a' }}>
                            {m.facilityName}
                          </h3>
                          {m.isVerified && (
                            <span style={{ fontSize: '0.7rem', padding: '0.1rem 0.35rem', borderRadius: '0.2rem', background: '#dcfce7', color: '#166534', fontWeight: 600 }}>
                              Verified
                            </span>
                          )}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', fontSize: '0.82rem', color: '#64748b', flexWrap: 'wrap' }}>
                          <span style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                            <MapPin size={14} /> {m.city}, {m.state}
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
                              background: isAvailable ? '#dcfce7' : isPartial ? '#fef9c3' : '#fee2e2',
                              color: isAvailable ? '#166534' : isPartial ? '#854d0e' : '#991b1b',
                            }}
                          >
                            {isAvailable ? 'AVAILABLE' : isPartial ? 'PARTIALLY AVAILABLE' : 'NOT AVAILABLE'}
                          </span>
                          <div style={{ fontSize: '0.74rem', color: '#64748b', marginTop: '0.25rem' }}>
                            {m.totalAvailableUnits} compatible units
                          </div>
                        </div>

                        <button
                          onClick={() => handleRequestClick(m.facilityId)}
                          style={{
                            padding: '0.55rem 1rem',
                            borderRadius: '0.375rem',
                            background: '#0f172a',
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
