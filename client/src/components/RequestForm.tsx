import React, { useEffect, useState } from 'react';
import { Droplets, Pill, Search, CheckCircle2, MapPin, AlertCircle, RefreshCw } from 'lucide-react';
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
  initialValues?: {
    requestType?: RequestType;
    bloodGroup?: BloodGroup;
    bloodComponentId?: string;
    medicineId?: string;
    facilityId?: string;
    quantity?: number;
    urgency?: UrgencyLevel;
    city?: string;
  };
}

export const RequestForm: React.FC<RequestFormProps> = ({ onCreated, initialValues }) => {
  const [requestType, setRequestType] = useState<RequestType>(initialValues?.requestType || 'BLOOD');
  const [bloodGroup, setBloodGroup] = useState<BloodGroup>(initialValues?.bloodGroup || 'O+');
  const [bloodComponentId, setBloodComponentId] = useState(initialValues?.bloodComponentId || '');
  const [medicineId, setMedicineId] = useState(initialValues?.medicineId || '');
  const [quantity, setQuantity] = useState<number>(initialValues?.quantity || 1);
  const [urgency, setUrgency] = useState<UrgencyLevel>(initialValues?.urgency || 'NORMAL');
  const [cityFilter, setCityFilter] = useState(initialValues?.city || '');
  const [facilityId, setFacilityId] = useState(initialValues?.facilityId || '');
  const [clinicalNotes, setClinicalNotes] = useState('');

  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [components, setComponents] = useState<BloodComponent[]>([]);
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [bloodMatches, setBloodMatches] = useState<BloodFacilityMatch[]>([]);
  const [compatibleGroups, setCompatibleGroups] = useState<BloodGroup[]>([]);
  const [medMatches, setMedMatches] = useState<MedicineFacilityMatch[]>([]);

  const [loadingCatalogs, setLoadingCatalogs] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [matching, setMatching] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadCatalogs = async () => {
    setLoadingCatalogs(true);
    setCatalogError(null);
    try {
      const [facs, comps, meds] = await Promise.all([
        apiClient.listFacilities(),
        apiClient.listBloodComponents(),
        apiClient.listMedicines(),
      ]);
      setFacilities(facs);
      setComponents(comps);
      setMedicines(meds);

      // Set default selections to actual database UUIDs if currently unset
      if (comps.length > 0) {
        setBloodComponentId((prev) => (comps.some((c) => c.id === prev) ? prev : comps[0].id));
      }
      if (meds.length > 0) {
        setMedicineId((prev) => (meds.some((m) => m.id === prev) ? prev : meds[0].id));
      }
      if (facs.length > 0) {
        setFacilityId((prev) => (facs.some((f) => f.id === prev) ? prev : facs[0].id));
      }
    } catch (err) {
      setCatalogError(
        err instanceof Error ? err.message : 'Failed to load master catalogs from backend'
      );
    } finally {
      setLoadingCatalogs(false);
    }
  };

  useEffect(() => {
    void loadCatalogs();
  }, []);

  const handleTabSwitch = (newType: RequestType) => {
    if (newType === requestType) return;
    setRequestType(newType);
    setError(null);
    setSuccessMsg(null);
    setFieldErrors({});

    if (newType === 'BLOOD') {
      setMedMatches([]);
      if (components.length > 0 && (!bloodComponentId || !components.some((c) => c.id === bloodComponentId))) {
        setBloodComponentId(components[0].id);
      }
    } else {
      setBloodMatches([]);
      setCompatibleGroups([]);
      if (medicines.length > 0 && (!medicineId || !medicines.some((m) => m.id === medicineId))) {
        setMedicineId(medicines[0].id);
      }
    }
  };

  const handleFindMatches = async () => {
    setError(null);
    setFieldErrors({});
    setMatching(true);
    try {
      if (requestType === 'BLOOD') {
        if (!bloodComponentId) {
          setFieldErrors((prev) => ({ ...prev, componentId: 'Select a blood component first' }));
          return;
        }
        const res = await apiClient.matchBlood({
          bloodGroup,
          componentId: bloodComponentId,
          quantity: Math.max(1, quantity),
          city: cityFilter.trim() || undefined,
        });
        setBloodMatches(res.matches);
        setCompatibleGroups(res.compatibleDonorGroups);
        if (res.matches.length > 0) {
          setFacilityId(res.matches[0].facilityId);
          setFieldErrors((prev) => ({ ...prev, facilityId: '' }));
        }
      } else {
        if (!medicineId) {
          setFieldErrors((prev) => ({ ...prev, medicineId: 'Select a medicine first' }));
          return;
        }
        const res = await apiClient.matchMedicine({
          medicineId,
          quantity: Math.max(1, quantity),
          city: cityFilter.trim() || undefined,
          allowPartial: true,
        });
        setMedMatches(res.matches);
        if (res.matches.length > 0) {
          setFacilityId(res.matches[0].facilityId);
          setFieldErrors((prev) => ({ ...prev, facilityId: '' }));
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
    setFieldErrors({});

    const newFieldErrors: Record<string, string> = {};

    if (!facilityId) {
      newFieldErrors.facilityId = 'Please select a target facility.';
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > 1000) {
      newFieldErrors.quantity = 'Quantity must be a whole number between 1 and 1000.';
    }
    if (requestType === 'BLOOD' && !bloodComponentId) {
      newFieldErrors.componentId = 'Please select a blood component.';
    }
    if (requestType === 'MEDICINE' && !medicineId) {
      newFieldErrors.medicineId = 'Please select a medicine.';
    }

    if (Object.keys(newFieldErrors).length > 0) {
      setFieldErrors(newFieldErrors);
      setError('Please fix the validation errors before submitting.');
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
              componentId: bloodComponentId,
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

      setSuccessMsg(`Request ${created.requestNumber} submitted successfully (${created.status}).`);
      setClinicalNotes('');
      onCreated(created);
    } catch (err: unknown) {
      const customErr = err as { errors?: Array<{ path?: string; message: string }>; message?: string };
      if (customErr?.errors && Array.isArray(customErr.errors)) {
        const mapped: Record<string, string> = {};
        customErr.errors.forEach((e) => {
          if (e.path) mapped[e.path] = e.message;
        });
        setFieldErrors(mapped);
      }
      setError(customErr.message || 'Failed to submit request');
    } finally {
      setSubmitting(false);
    }
  };

  const isSubmitDisabled =
    submitting ||
    loadingCatalogs ||
    !facilityId ||
    (requestType === 'BLOOD' && (!bloodComponentId || components.length === 0)) ||
    (requestType === 'MEDICINE' && (!medicineId || medicines.length === 0));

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
            onClick={() => handleTabSwitch('BLOOD')}
          >
            <Droplets size={15} />
            Blood Request
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={requestType === 'MEDICINE'}
            className={`tab-btn ${requestType === 'MEDICINE' ? 'active' : ''}`}
            onClick={() => handleTabSwitch('MEDICINE')}
          >
            <Pill size={15} />
            Medicine Request
          </button>
        </div>
      </div>

      {catalogError && (
        <div className="alert-error" role="alert">
          <AlertCircle size={16} />
          <span>{catalogError}</span>
          <button
            type="button"
            className="btn-secondary"
            style={{ marginLeft: 'auto', padding: '0.25rem 0.5rem', fontSize: '0.8rem' }}
            onClick={loadCatalogs}
          >
            <RefreshCw size={12} />
            Retry
          </button>
        </div>
      )}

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
        <p className="muted-text">Loading facilities, blood components, and medicines from database...</p>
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
                    onChange={(e) => {
                      setBloodComponentId(e.target.value);
                      setFieldErrors((prev) => ({ ...prev, componentId: '', bloodComponentId: '' }));
                    }}
                    required
                    disabled={components.length === 0}
                  >
                    {components.length === 0 ? (
                      <option value="">No blood components found</option>
                    ) : (
                      <>
                        <option value="">Select blood component...</option>
                        {components.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.code}){c.storageTempCelsius ? ` — ${c.storageTempCelsius}` : ''}
                          </option>
                        ))}
                      </>
                    )}
                  </select>
                  {(fieldErrors.componentId || fieldErrors.bloodComponentId) && (
                    <span className="field-error-msg">
                      {fieldErrors.componentId || fieldErrors.bloodComponentId}
                    </span>
                  )}
                </div>
              </>
            ) : (
              <div className="form-field form-span-2">
                <label htmlFor="req-medicine">Medicine</label>
                <select
                  id="req-medicine"
                  value={medicineId}
                  onChange={(e) => {
                    setMedicineId(e.target.value);
                    setFieldErrors((prev) => ({ ...prev, medicineId: '' }));
                  }}
                  required
                  disabled={medicines.length === 0}
                >
                  {medicines.length === 0 ? (
                    <option value="">No medicines found</option>
                  ) : (
                    <>
                      <option value="">Select medicine...</option>
                      {medicines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} — {m.genericName} ({m.strength}{m.dosageForm ? `, ${m.dosageForm}` : ''})
                        </option>
                      ))}
                    </>
                  )}
                </select>
                {fieldErrors.medicineId && (
                  <span className="field-error-msg">{fieldErrors.medicineId}</span>
                )}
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
                onChange={(e) => {
                  setQuantity(Number(e.target.value));
                  setFieldErrors((prev) => ({ ...prev, quantity: '' }));
                }}
                required
              />
              {fieldErrors.quantity && (
                <span className="field-error-msg">{fieldErrors.quantity}</span>
              )}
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

            <div className="form-field">
              <button
                type="button"
                className="btn-secondary"
                style={{ width: '100%' }}
                onClick={handleFindMatches}
                disabled={matching || loadingCatalogs}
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
                      onClick={() => {
                        setFacilityId(m.facilityId);
                        setFieldErrors((prev) => ({ ...prev, facilityId: '' }));
                      }}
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
                    onClick={() => {
                      setFacilityId(m.facilityId);
                      setFieldErrors((prev) => ({ ...prev, facilityId: '' }));
                    }}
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
              onChange={(e) => {
                setFacilityId(e.target.value);
                setFieldErrors((prev) => ({ ...prev, facilityId: '' }));
              }}
              required
              disabled={facilities.length === 0}
            >
              {facilities.length === 0 ? (
                <option value="">No facilities available</option>
              ) : (
                <>
                  <option value="">Select target facility...</option>
                  {facilities.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.name} ({f.facilityType} — {f.city}){f.isVerified ? ' ✓ Verified' : ' [Unverified]'}
                    </option>
                  ))}
                </>
              )}
            </select>
            {fieldErrors.facilityId && (
              <span className="field-error-msg">{fieldErrors.facilityId}</span>
            )}
          </div>

          <div className="form-field">
            <label htmlFor="req-notes">Clinical Notes (Optional)</label>
            <textarea
              id="req-notes"
              rows={3}
              value={clinicalNotes}
              onChange={(e) => setClinicalNotes(e.target.value)}
              placeholder="Patient ward, surgical schedule, or clinical context..."
            />
          </div>

          <div className="form-actions">
            <button type="submit" className="btn-primary" disabled={isSubmitDisabled}>
              {submitting ? 'Submitting Request...' : 'Submit Request'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
};
