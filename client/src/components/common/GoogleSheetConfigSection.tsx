import React, { useState } from 'react';
import { apiClient } from '../../api/client';
import { SheetColumnMapping, SheetPreviewResult } from '../../types/api';
import { FileSpreadsheet, CheckCircle2, AlertTriangle, Download, Copy } from 'lucide-react';

interface GoogleSheetConfigSectionProps {
  sheetUrl: string;
  onSheetUrlChange: (url: string) => void;
  mapping: SheetColumnMapping;
  onMappingChange: (mapping: SheetColumnMapping) => void;
  preview: SheetPreviewResult | null;
  onPreviewChange: (preview: SheetPreviewResult | null) => void;
  required?: boolean;
}

export const GoogleSheetConfigSection: React.FC<GoogleSheetConfigSectionProps> = ({
  sheetUrl,
  onSheetUrlChange,
  mapping,
  onMappingChange,
  preview,
  onPreviewChange,
  required = true,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showTemplate, setShowTemplate] = useState(false);
  const [templateData, setTemplateData] = useState<{
    instructions: string[];
    bloodCsv: string;
    medicineCsv: string;
  } | null>(null);
  const [copiedType, setCopiedType] = useState<string | null>(null);

  const handleValidatePreview = async (customMapping?: SheetColumnMapping) => {
    if (!sheetUrl.trim()) {
      setError('Please enter a public-view Google Sheets URL first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.previewGoogleSheet(sheetUrl.trim(), customMapping ?? mapping);
      onPreviewChange(res);
      if (res.detectedBloodMapping || res.detectedMedicineMapping) {
        onMappingChange({
          ...mapping,
          blood: res.detectedBloodMapping,
          medicine: res.detectedMedicineMapping,
        });
      }
    } catch (err: any) {
      onPreviewChange(null);
      setError(err.message || 'Unable to fetch or validate the Google Sheet.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleTemplate = async () => {
    if (showTemplate) {
      setShowTemplate(false);
      return;
    }
    setShowTemplate(true);
    if (!templateData) {
      try {
        const data = await apiClient.getGoogleSheetTemplate();
        setTemplateData(data);
      } catch {
        // Ignore
      }
    }
  };

  const copyCsv = (label: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedType(label);
    setTimeout(() => setCopiedType(null), 2000);
  };

  const downloadCsv = (filename: string, csv: string) => {
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateBloodMap = (key: keyof NonNullable<SheetColumnMapping['blood']>, val: string) => {
    const next: SheetColumnMapping = {
      ...mapping,
      blood: { ...(mapping.blood || {}), [key]: val || undefined },
    };
    onMappingChange(next);
  };

  const updateMedMap = (key: keyof NonNullable<SheetColumnMapping['medicine']>, val: string) => {
    const next: SheetColumnMapping = {
      ...mapping,
      medicine: { ...(mapping.medicine || {}), [key]: val || undefined },
    };
    onMappingChange(next);
  };

  return (
    <div
      style={{
        border: '1px solid #cbd5e1',
        borderRadius: '0.6rem',
        padding: '1rem',
        background: '#f8fafc',
        marginBottom: '1rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.6rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontWeight: 700, color: '#0f172a', fontSize: '0.92rem' }}>
          <FileSpreadsheet size={18} color="#16a34a" />
          Google Sheets Live Inventory {required ? '*' : ''}
        </div>
        <button
          type="button"
          className="ll-btn ll-btn-secondary"
          onClick={handleToggleTemplate}
          style={{ padding: '0.3rem 0.65rem', fontSize: '0.78rem' }}
        >
          <Download size={13} /> {showTemplate ? 'Hide Template' : 'LifeLink Template'}
        </button>
      </div>

      <p style={{ fontSize: '0.8rem', color: '#475569', margin: '0 0 0.75rem' }}>
        Share your inventory Google Sheet with <strong>Anyone with the link → Viewer</strong>. Use the LifeLink standard template or your existing spreadsheet (with automatic or manual column mapping).
      </p>

      {showTemplate && templateData && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '0.45rem', padding: '0.75rem', marginBottom: '0.75rem', fontSize: '0.78rem' }}>
          <ul style={{ margin: '0 0 0.6rem', paddingLeft: '1.1rem', color: '#334155' }}>
            {templateData.instructions.map((inst, i) => (
              <li key={i}>{inst}</li>
            ))}
          </ul>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ll-btn ll-btn-secondary"
              style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
              onClick={() => downloadCsv('lifelink_blood_inventory_template.csv', templateData.bloodCsv)}
            >
              <Download size={12} /> Download Blood CSV
            </button>
            <button
              type="button"
              className="ll-btn ll-btn-secondary"
              style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
              onClick={() => downloadCsv('lifelink_medicine_inventory_template.csv', templateData.medicineCsv)}
            >
              <Download size={12} /> Download Medicine CSV
            </button>
            <button
              type="button"
              className="ll-btn ll-btn-secondary"
              style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
              onClick={() => copyCsv('blood', templateData.bloodCsv)}
            >
              <Copy size={12} /> {copiedType === 'blood' ? 'Copied Blood CSV!' : 'Copy Blood CSV'}
            </button>
            <button
              type="button"
              className="ll-btn ll-btn-secondary"
              style={{ padding: '0.25rem 0.6rem', fontSize: '0.75rem' }}
              onClick={() => copyCsv('med', templateData.medicineCsv)}
            >
              <Copy size={12} /> {copiedType === 'med' ? 'Copied Medicine CSV!' : 'Copy Medicine CSV'}
            </button>
          </div>
        </div>
      )}

      <div className="form-field" style={{ marginBottom: '0.65rem' }}>
        <label htmlFor="hospital-sheet-url" className="form-label">
          Public Google Sheets Link
        </label>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            id="hospital-sheet-url"
            type="url"
            className="form-control"
            style={{ flex: 1, minWidth: '220px' }}
            placeholder="https://docs.google.com/spreadsheets/d/..."
            value={sheetUrl}
            onChange={(e) => {
              onSheetUrlChange(e.target.value);
              onPreviewChange(null);
            }}
            required={required}
          />
          <button
            type="button"
            className="ll-btn ll-btn-primary"
            disabled={loading || !sheetUrl.trim()}
            onClick={() => void handleValidatePreview()}
          >
            {loading ? 'Validating...' : 'Validate & Preview'}
          </button>
        </div>
      </div>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: '0.4rem', padding: '0.6rem 0.75rem', fontSize: '0.8rem', marginBottom: '0.65rem' }}>
          {error}
        </div>
      )}

      {preview && (
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '0.5rem', padding: '0.85rem', fontSize: '0.8rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', color: '#166534', fontWeight: 700, marginBottom: '0.5rem' }}>
            <CheckCircle2 size={16} /> Sheet Connected &amp; Parsed ({preview.summary.validBloodRows} blood rows, {preview.summary.validMedicineRows} medicine rows)
          </div>

          {preview.invalidRows.length > 0 && (
            <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', padding: '0.5rem', borderRadius: '0.35rem', marginBottom: '0.6rem' }}>
              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                <AlertTriangle size={14} /> Row Validation Issues ({preview.invalidRows.length})
              </div>
              {preview.invalidRows.slice(0, 5).map((er, idx) => (
                <div key={idx}>
                  [{er.sheet}] Row {er.rowNumber}: {er.reason}
                </div>
              ))}
            </div>
          )}

          {/* Column Mapping Controls */}
          {(preview.bloodHeaders.length > 0 || preview.medicineHeaders.length > 0) && (
            <details style={{ marginBottom: '0.65rem' }}>
              <summary style={{ cursor: 'pointer', fontWeight: 600, color: '#0f172a' }}>
                Column Mapping (Auto-detected — adjust if needed)
              </summary>
              <div style={{ marginTop: '0.5rem', display: 'grid', gap: '0.75rem' }}>
                {preview.bloodHeaders.length > 0 && (
                  <div className="form-grid">
                    <div className="form-field">
                      <label className="form-label">Blood Group Column</label>
                      <select
                        className="form-select"
                        value={mapping.blood?.bloodGroup || ''}
                        onChange={(e) => updateBloodMap('bloodGroup', e.target.value)}
                      >
                        <option value="">-- Select --</option>
                        {preview.bloodHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <label className="form-label">Units Column</label>
                      <select
                        className="form-select"
                        value={mapping.blood?.unitsAvailable || ''}
                        onChange={(e) => updateBloodMap('unitsAvailable', e.target.value)}
                      >
                        <option value="">-- Select --</option>
                        {preview.bloodHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <label className="form-label">Component Column</label>
                      <select
                        className="form-select"
                        value={mapping.blood?.component || ''}
                        onChange={(e) => updateBloodMap('component', e.target.value)}
                      >
                        <option value="">-- Optional --</option>
                        {preview.bloodHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <label className="form-label">Expiry Date Column</label>
                      <select
                        className="form-select"
                        value={mapping.blood?.expiryDate || ''}
                        onChange={(e) => updateBloodMap('expiryDate', e.target.value)}
                      >
                        <option value="">-- Optional --</option>
                        {preview.bloodHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                {preview.medicineHeaders.length > 0 && (
                  <div className="form-grid">
                    <div className="form-field">
                      <label className="form-label">Medicine Name Column</label>
                      <select
                        className="form-select"
                        value={mapping.medicine?.medicineName || ''}
                        onChange={(e) => updateMedMap('medicineName', e.target.value)}
                      >
                        <option value="">-- Select --</option>
                        {preview.medicineHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <label className="form-label">Medicine Quantity Column</label>
                      <select
                        className="form-select"
                        value={mapping.medicine?.quantity || ''}
                        onChange={(e) => updateMedMap('quantity', e.target.value)}
                      >
                        <option value="">-- Select --</option>
                        {preview.medicineHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <label className="form-label">Strength Column</label>
                      <select
                        className="form-select"
                        value={mapping.medicine?.strength || ''}
                        onChange={(e) => updateMedMap('strength', e.target.value)}
                      >
                        <option value="">-- Optional --</option>
                        {preview.medicineHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                    <div className="form-field">
                      <label className="form-label">Expiry Date Column</label>
                      <select
                        className="form-select"
                        value={mapping.medicine?.expiryDate || ''}
                        onChange={(e) => updateMedMap('expiryDate', e.target.value)}
                      >
                        <option value="">-- Optional --</option>
                        {preview.medicineHeaders.map((h) => (
                          <option key={h} value={h}>{h}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  className="ll-btn ll-btn-secondary"
                  style={{ width: 'fit-content' }}
                  onClick={() => void handleValidatePreview(mapping)}
                >
                  Apply Mapping & Re-Preview
                </button>
              </div>
            </details>
          )}

          {/* Parsed Preview */}
          {preview.bloodRows.length > 0 && (
            <div style={{ marginBottom: '0.5rem' }}>
              <strong>Blood Inventory Preview:</strong>
              <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem', color: '#334155' }}>
                {preview.bloodRows.slice(0, 5).map((b, i) => (
                  <li key={i}>
                    {b.bloodGroup} ({b.componentCode}) — {b.unitsAvailable} units (exp: {b.expiryDate})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {preview.medicineRows.length > 0 && (
            <div>
              <strong>Medicine Inventory Preview:</strong>
              <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem', color: '#334155' }}>
                {preview.medicineRows.slice(0, 5).map((m, i) => (
                  <li key={i}>
                    {m.medicineName} {m.strength} — {m.quantity} units (exp: {m.expiryDate})
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
