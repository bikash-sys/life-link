import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppNavbar } from '../../components/common/AppNavbar';
import { apiClient } from '../../api/client';
import { Medicine } from '../../types/api';
import { Pill, Search, MapPin, Building2, AlertTriangle, ArrowRight } from 'lucide-react';

export const MedicineSearchPage: React.FC = () => {
  const navigate = useNavigate();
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
      const data = await apiClient.checkMedicineAvailability({
        medicineId: selectedMedicineId,
        quantity,
        city: city.trim() || undefined,
        allowPartial: true,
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
    <div style={{ minHeight: '100vh', background: '#f8fafc' }}>
      <AppNavbar />

      <main style={{ maxWidth: '1100px', margin: '2rem auto', padding: '0 1.5rem' }}>
        <div style={{ marginBottom: '2rem' }}>
          <h1 style={{ fontSize: '1.75rem', fontWeight: 800, color: '#0f172a', margin: 0, display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Pill color="#3b82f6" /> Essential Medicine Availability Search
          </h1>
          <p style={{ color: '#64748b', fontSize: '0.9rem', margin: '0.25rem 0 0' }}>
            Search by medicine name, generic name, strength, or dosage form across verified hospital pharmacies.
          </p>
        </div>

        {/* Search Form */}
        <div style={{ background: '#ffffff', padding: '1.5rem', borderRadius: '0.75rem', border: '1px solid #e2e8f0', marginBottom: '2rem', boxShadow: '0 1px 3px rgba(0,0,0,0.05)' }}>
          <form onSubmit={handleSearch} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', alignItems: 'flex-end' }}>
            <div>
              <label htmlFor="med-keyword" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Filter Catalog (Name / Generic / Strength)
              </label>
              <input
                id="med-keyword"
                type="text"
                placeholder="e.g. Paracetamol, Insulin, 500mg"
                value={keyword}
                onChange={(e) => setKeyword(e.target.value)}
                style={{ width: '100%', padding: '0.6rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.875rem' }}
              />
            </div>

            <div>
              <label htmlFor="med-select" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Select Medicine
              </label>
              <select
                id="med-select"
                value={selectedMedicineId}
                onChange={(e) => setSelectedMedicineId(e.target.value)}
                style={{ width: '100%', padding: '0.6rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.875rem', background: '#ffffff', fontWeight: 600 }}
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

            <div>
              <label htmlFor="med-qty" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                Quantity Required
              </label>
              <input
                id="med-qty"
                type="number"
                min={1}
                max={500}
                value={quantity}
                onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
                style={{ width: '100%', padding: '0.6rem', borderRadius: '0.375rem', border: '1px solid #cbd5e1', fontSize: '0.875rem' }}
              />
            </div>

            <div>
              <label htmlFor="med-city" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, color: '#334155', marginBottom: '0.35rem' }}>
                City (Optional)
              </label>
              <input
                id="med-city"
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
                disabled={loading || !selectedMedicineId}
                style={{
                  width: '100%',
                  padding: '0.65rem 1rem',
                  borderRadius: '0.375rem',
                  background: '#3b82f6',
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
            {selectedMedObj && (
              <div style={{ background: '#f8fafc', padding: '1rem', borderRadius: '0.5rem', border: '1px solid #e2e8f0', marginBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ fontSize: '0.85rem', color: '#475569' }}>
                  Medicine: <strong style={{ color: '#0f172a' }}>{selectedMedObj.name}</strong> ({selectedMedObj.genericName}, {selectedMedObj.strength}, {selectedMedObj.dosageForm})
                </div>
                {results.lastUpdated && (
                  <div style={{ fontSize: '0.78rem', color: '#64748b' }}>
                    Updated: {new Date(results.lastUpdated).toLocaleTimeString()}
                  </div>
                )}
              </div>
            )}

            {results.matches?.length === 0 ? (
              <div style={{ padding: '3rem', textAlign: 'center', background: '#ffffff', borderRadius: '0.5rem', border: '1px solid #e2e8f0', color: '#64748b' }}>
                <AlertTriangle size={32} color="#f59e0b" style={{ margin: '0 auto 0.5rem' }} />
                <div style={{ display: 'inline-block', padding: '0.25rem 0.6rem', borderRadius: '0.375rem', fontSize: '0.75rem', fontWeight: 700, background: '#fee2e2', color: '#991b1b', marginBottom: '0.75rem' }}>
                  NOT AVAILABLE
                </div>
                <h3 style={{ margin: '0 0 0.5rem', color: '#0f172a' }}>No Current Availability Found</h3>
                <p style={{ margin: '0 0 1.25rem' }}>
                  No accredited pharmacies currently hold unexpired, unreserved stock matching this quantity. You can still submit a request so facilities can review it.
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
                            {m.totalAvailableUnits} units ready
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
