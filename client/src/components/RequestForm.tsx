import React, { useEffect, useState } from 'react';
import { Droplets, Pill, Search, CheckCircle2, MapPin, AlertCircle } from 'lucide-react';
import { apiClient } from '../api/client';
import {
  BloodComponent,
  BloodFacilityMatch,
  BloodGroup,
  Facility,
  Medicine,
  MedicineFacilityMatch,
  RequestRecord,
  RequestType,
  UrgencyLevel,
} from '../types/api';

const BLOOD_GROUPS: BloodGroup[] = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

interface RequestFormProps {
  onCreated: (created: RequestRecord) => void;
}

export const RequestForm: React.FC<RequestFormProps> = ({ onCreated }) => {
  const [requestType, setRequestType] = useState<RequestType>('BLOOD');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>('O+');
  const [bloodComponentId, setBloodComponentId] = useState('');
  const [medicineId, setMedicineId] = useState('');
  const [quantity, setQuantity] = useState<number>(1);
  const [urgency, setUrgency] = useState<UrgencyLevel>('NORMAL');
  const [cityFilter, setCityFilter] = useState('');
  const [facilityId, setFacilityId] = useState('');
  const [clinicalNotes, setClinicalNotes] = useState('');

  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [components, setComponents] = useState<BloodComponent[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [bloodMatches, setBloodMatches] = useState<BloodFacilityMatch[]>([]);
  const [compatibleGroups, setCompatibleGroups] = useState<BloodGroup[]>([]);
  const [medMatches, setMedMatches] = useState<MedicineFacilityMatch[]>([]);

  const [loadingCatalogs, setLoadingCatalogs] = useState(true);
  const [matching, setMatching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const loadCatalogs = async () => {
      setLoadingCatalogs(true);
      try {
        const [facs, comps, meds] = await Promise.all([
          apiClient.listFacilities(),
          apiClient.listBloodComponents(),
          apiClient.listMedicines(),
        ]);
        if (!active) return;
        setFacilities(facs);
        setComponents(comps);
        setMedicines(meds);
        if (comps.length > 0) setBloodComponentId(comps[0].id);
        if (meds.length > 0) setMedicineId(meds[0].id);
        if (facs.length > 0) setFacilityId(facs[0].id);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Failed to load catalogs');
        }
      } finally {
        if (active) setLoadingCatalogs(false);
      }
    };
    void loadCatalogs();
    return () => {
      active = false;
    };
  }, []);

  const handleFindMatches = async () => {
    setError(null);
    setMatching(true);
    try {
      if (requestType === 'BLOOD') {
        const res = await apiClient.matchBlood({
          bloodGroup,
          componentId: bloodComponentId || undefined,
          quantity: Math.max(1, quantity),
          city: cityFilter.trim() || undefined,
        });
        setBloodMatches(res.matches);
        setCompatibleGroups(res.compatibleDonorGroups);
        if (res.matches.length > 0) {
          setFacilityId(res.matches[0].facilityId);
        }
      } else if (medicineId) {
        const res = await apiClient.matchMedicine({
          medicineId,
          quantity: Math.max(1, quantity),
          city: cityFilter.trim() || undefined,
          allowPartial: true,
        });
        setMedMatches(res.matches);
        if (res.matches.length > 0) {
          setFacilityId(res.matches[0].facilityId);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Matching search failed');
    } finally {
      setMatching(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!facilityId) {
      setError('Please select a target facility.');
      return;
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
      setError('Quantity must be a whole number between 1 and 1000.');
      return;
    }
    if (requestType === 'BLOOD' && !bloodComponentId) {
      setError('Please select a blood component.');
      return;
    }
    if (requestType === 'MEDICINE' && !medicineId) {
      setError('Please select a medicine.');
      return;
    }

    setSubmitting(true);
    try {
      const created =
        requestType === 'BLOOD'
          ? await apiClient.createRequest({
              requestType: 'BLOOD',
              facilityId,
              bloodGroup,
              bloodComponentId,
              quantity,
              urgency,
              clinicalNotes: clinicalNotes.trim() || undefined,
            })
          : await apiClient.createRequest({
              requestType: 'MEDICINE',
              facilityId,
              medicineId,
              quantity,
              urgency,
              clinicalNotes: clinicalNotes.trim() || undefined,
            });

      setSuccessMsg(`Request ${created.requestNumber} submitted (${created.status}).`);
      setClinicalNotes('');
      onCreated(created);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <section className="panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">Submit Supply Request</h2>
          <p className="panel-subtitle">
            Search compatible facility inventory first, then submit a blood or medicine request.
          </p>
        </div>
        <div className="tab-group" role="tablist" aria-label="Request Type">
          <button
            type="button"
            role="tab"
            aria-selected={requestType === 'BLOOD'}
            className={`tab-btn ${requestType === 'BLOOD' ? 'active' : ''}`}
            onClick={() => {
              setRequestType('BLOOD');
              setError(null);
              setSuccessMsg(null);
            }}
          >
            <Droplets size={15} />
            Blood Request
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={requestType === 'MEDICINE'}
            className={`tab-btn ${requestType === 'MEDICINE' ? 'active' : ''}`}
            onClick={() => {
              setRequestType('MEDICINE');
              setError(null);
              setSuccessMsg(null);
            }}
          >
            <Pill size={15} />
            Medicine Request
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          <AlertCircle size={16} />
          <span>{error}</span>
        </div>
      )}
      {successMsg && (
        <div className="alert-success" role="status">
          <CheckCircle2 size={16} />
          <span>{successMsg}</span>
        </div>
      )}

      {loadingCatalogs ? (
        <p className="muted-text">Loading facilities, blood components, and medicines...</p>
      ) : (
        <form onSubmit={handleSubmit} className="form-stack">
          <div className="form-grid">
            {requestType === 'BLOOD' ? (
              <>
                <div className="form-field">
                  <label htmlFor="req-blood-group">Recipient Blood Group</label>
                  <select
                    id="req-blood-group"
                    value={bloodGroup}
                    onChange={(e) => setBloodGroup(e.target.value as BloodGroup)}
                  >
                    {BLOOD_GROUPS.map((bg) => (
                      <option key={bg} value={bg}>
                        {bg}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label htmlFor="req-blood-component">Blood Component</label>
                  <select
                    id="req-blood-component"
                    value={bloodComponentId}
                    onChange={(e) => setBloodComponentId(e.target.value)}
                    required
                  >
                    {components.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.code})
                      </option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <div className="form-field form-span-2">
                <label htmlFor="req-medicine">Medicine</label>
                <select
                  id="req-medicine"
                  value={medicineId}
                  onChange={(e) => setMedicineId(e.target.value)}
                  required
                >
                  {medicines.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.genericName} ({m.strength}, {m.dosageForm})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="form-field">
              <label htmlFor="req-quantity">Quantity (Units)</label>
              <input
                id="req-quantity"
                type="number"
                min={1}
                max={1000}
                value={quantity}
                onChange={(e) => setQuantity(Number(e.target.value))}
                required
              />
            </div>

            <div className="form-field">
              <label htmlFor="req-urgency">Urgency Level</label>
              <select
                id="req-urgency"
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as UrgencyLevel)}
              >
                <option value="NORMAL">Normal</option>
                <option value="URGENT">Urgent</option>
                <option value="CRITICAL">Critical</option>
              </select>
            </div>

            <div className="form-field">
              <label htmlFor="req-city">Preferred City (Optional)</label>
              <input
                id="req-city"
                type="text"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                placeholder="e.g. Kathmandu"
              />
            </div>

            <div className="form-field" style={{ justifyContent: 'flex-end' }}>
              <button
                type="button"
                className="btn-secondary"
                onClick={handleFindMatches}
                disabled={matching}
              >
                <Search size={15} />
                {matching ? 'Searching Inventory...' : 'Check Matching Inventory'}
              </button>
            </div>
          </div>

          {requestType === 'BLOOD' && compatibleGroups.length > 0 && (
            <div className="match-panel">
              <div className="match-header">
                <strong>Compatible Donor Groups for {bloodGroup}:</strong>{' '}
                <span>{compatibleGroups.join(', ')}</span>
              </div>
              {bloodMatches.length === 0 ? (
                <p className="muted-text">No verified facilities currently have compatible stock.</p>
              ) : (
                <div className="match-list">
                  {bloodMatches.map((m) => (
                    <button
                      type="button"
                      key={m.facilityId}
                      className={`match-card ${facilityId === m.facilityId ? 'selected' : ''}`}
                      onClick={() => setFacilityId(m.facilityId)}
                    >
                      <div className="match-card-top">
                        <strong>{m.facilityName}</strong>
                        <span className="badge-emerald">{m.totalAvailableUnits} units available</span>
                      </div>
                      <div className="match-card-meta">
                        <MapPin size={13} />
                        <span>
                          {m.city}, {m.state}
                          {m.distanceKm !== null ? ` • ${m.distanceKm} km` : ''}
                        </span>
                        <span>• Exact: {m.exactMatchUnits}</span>
                        <span>• Compatible: {m.compatibleMatchUnits}</span>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {requestType === 'MEDICINE' && medMatches.length > 0 && (
            <div className="match-panel">
              <div className="match-header">
                <strong>Matching Facilities with Available Stock:</strong>
              </div>
              <div className="match-list">
                {medMatches.map((m) => (
                  <button
                    type="button"
                    key={m.facilityId}
                    className={`match-card ${facilityId === m.facilityId ? 'selected' : ''}`}
                    onClick={() => setFacilityId(m.facilityId)}
                  >
                    <div className="match-card-top">
                      <strong>{m.facilityName}</strong>
                      <span className={m.canFulfilComplete ? 'badge-emerald' : 'badge-amber'}>
                        {m.totalAvailableUnits} units available
                      </span>
                    </div>
                    <div className="match-card-meta">
                      <MapPin size={13} />
                      <span>
                        {m.city}, {m.state}
                        {m.distanceKm !== null ? ` • ${m.distanceKm} km` : ''}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="form-field">
            <label htmlFor="req-facility">Target Facility</label>
            <select
              id="req-facility"
              value={facilityId}
              onChange={(e) => setFacilityId(e.target.value)}
              required
            >
              {facilities.length === 0 && <option value="">No facilities available</option>}
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name} ({f.facilityType} — {f.city})
                  {f.isVerified ? ' ✓' : ' [Unverified]'}
                </option>
              ))}
            </select>
          </div>

          <div className="form-field">
            <label htmlFor="req-notes">Clinical Notes (Optional)</label>
            <textarea
              id="req-notes"
              rows={2}
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              placeholder="Patient ward, surgical schedule, or clinical context..."
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={submitting || !facilityId}>
              {submitting ? 'Submitting Request...' : 'Submit Request'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

