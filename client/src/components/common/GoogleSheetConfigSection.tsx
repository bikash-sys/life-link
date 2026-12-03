import React, { useState } from 'react';
import { apiClient } from '../../api/client';
import { OFFICIAL_TEMPLATE_URL, SheetColumnMapping, SheetPreviewResult } from '../../types/api';
import { FileSpreadsheet, CheckCircle2, AlertTriangle, ExternalLink } from 'lucide-react';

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
  onMappingChange: _onMappingChange,
  preview,
  onPreviewChange,
  required = true,
}) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleValidatePreview = async () => {
    if (!sheetUrl.trim()) {
      setError('Please paste your copied Google Sheets URL first.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await apiClient.previewGoogleSheet(sheetUrl.trim(), mapping);
      onPreviewChange(res);
    } catch (err: any) {
      onPreviewChange(null);
      setError(err.message || 'Unable to fetch or validate the Google Sheet.');
    } finally {
      setLoading(false);
    }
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
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.6rem',
          marginBottom: '0.65rem',
        }}
      >
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.45rem',
            fontWeight: 700,
            color: '#0f172a',
            fontSize: '0.95rem',
          }}
        >
          <FileSpreadsheet size={18} color="#16a34a" />
          Hospital Google Sheets Inventory {required ? '*' : ''}
        </div>

        <a
          href={OFFICIAL_TEMPLATE_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="ll-btn ll-btn-secondary"
          style={{
            padding: '0.4rem 0.85rem',
            fontSize: '0.82rem',
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontWeight: 700,
          }}
        >
          <ExternalLink size={14} /> Open LifeLink Inventory Template
        </a>
      </div>

      <p style={{ fontSize: '0.82rem', color: '#334155', margin: '0 0 0.65rem', lineHeight: 1.5 }}>
        Use the official LifeLink inventory sheet. Make your own copy, update it with your hospital&apos;s actual stock, enable Viewer access for anyone with the link, and paste your copied sheet link below. LifeLink will automatically synchronize your inventory.
      </p>

      <div
        style={{
          background: '#ffffff',
          border: '1px solid #e2e8f0',
          borderRadius: '0.45rem',
          padding: '0.75rem 0.9rem',
          marginBottom: '0.85rem',
          fontSize: '0.79rem',
          color: '#475569',
        }}
      >
        <strong style={{ color: '#0f172a', display: 'block', marginBottom: '0.35rem' }}>
          How to set up your hospital&apos;s copy:
        </strong>
        <ol style={{ margin: 0, paddingLeft: '1.2rem', lineHeight: 1.55 }}>
          <li>Click <strong>Open LifeLink Inventory Template</strong> above.</li>
          <li>In Google Sheets, select <strong>File → Make a copy</strong> and save it to your hospital&apos;s Google account.</li>
          <li>Replace the sample rows with your hospital&apos;s actual Blood &amp; Medicine inventory (keep all 12 columns intact).</li>
          <li>Click <strong>Share</strong> and set General access to <strong>Anyone with the link → Viewer</strong>.</li>
          <li>Copy <strong>your new spreadsheet&apos;s link</strong> and paste it below (do not paste the official template link).</li>
        </ol>
      </div>

      <div className="form-field" style={{ marginBottom: '0.65rem' }}>
        <label htmlFor="hospital-sheet-url" className="form-label">
          Your Hospital&apos;s Copied Google Sheets Link
        </label>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <input
            id="hospital-sheet-url"
            type="url"
            className="form-control"
            style={{ flex: 1, minWidth: '220px' }}
            placeholder="https://docs.google.com/spreadsheets/d/YOUR_COPIED_SHEET_ID/edit"
            value={sheetUrl}
            onChange={(e) => {
              onSheetUrlChange(e.target.value);
              onPreviewChange(null);
              setError(null);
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
        <div
          role="alert"
          style={{
            background: '#fef2f2',
            border: '1px solid #fecaca',
            color: '#dc2626',
            borderRadius: '0.4rem',
            padding: '0.6rem 0.75rem',
            fontSize: '0.8rem',
            marginBottom: '0.65rem',
          }}
        >
          {error}
        </div>
      )}

      {preview && (
        <div
          style={{
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '0.5rem',
            padding: '0.85rem',
            fontSize: '0.8rem',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem',
              color: '#166534',
              fontWeight: 700,
              marginBottom: '0.5rem',
            }}
          >
            <CheckCircle2 size={16} /> Sheet Connected &amp; Parsed ({preview.summary.validBloodRows} in-date blood rows,{' '}
            {preview.summary.validMedicineRows} in-date medicine rows
            {preview.summary.expiredRows > 0 ? `, ${preview.summary.expiredRows} expired excluded` : ''})
          </div>

          {preview.warnings.length > 0 && (
            <div
              style={{
                background: '#fffbeb',
                border: '1px solid #fde68a',
                color: '#92400e',
                padding: '0.55rem 0.7rem',
                borderRadius: '0.35rem',
                marginBottom: '0.6rem',
                maxHeight: '160px',
                overflowY: 'auto',
              }}
            >
              <div style={{ fontWeight: 700, marginBottom: '0.25rem' }}>
                Expiry / Status Warnings ({preview.warnings.length})
              </div>
              {preview.warnings.map((w, idx) => (
                <div key={idx}>{w}</div>
              ))}
            </div>
          )}

          {preview.invalidRows.length > 0 && (
            <div
              style={{
                background: '#fef2f2',
                border: '1px solid #fecaca',
                color: '#991b1b',
                padding: '0.55rem 0.7rem',
                borderRadius: '0.35rem',
                marginBottom: '0.6rem',
                maxHeight: '220px',
                overflowY: 'auto',
              }}
            >
              <div style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem', marginBottom: '0.25rem' }}>
                <AlertTriangle size={14} /> Row Validation Issues ({preview.invalidRows.length})
              </div>
              {preview.invalidRows.map((er, idx) => (
                <div key={idx}>
                  Row {er.rowNumber}: {er.reason}
                </div>
              ))}
            </div>
          )}

          {preview.bloodRows.filter((b) => !b.isExpired).length > 0 && (
            <div style={{ marginBottom: '0.5rem' }}>
              <strong>In-Date Blood Inventory ({preview.summary.validBloodRows} rows, {preview.summary.totalBloodUnits} units):</strong>
              <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem', color: '#334155', maxHeight: '150px', overflowY: 'auto' }}>
                {preview.bloodRows.filter((b) => !b.isExpired).map((b, i) => (
                  <li key={i}>
                    Row {b.rowNumber}: {b.bloodGroup} ({b.componentCode}) — {b.unitsAvailable} {b.unit} (exp: {b.expiryDate})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {preview.medicineRows.filter((m) => !m.isExpired).length > 0 && (
            <div style={{ marginBottom: '0.5rem' }}>
              <strong>In-Date Medicine Inventory ({preview.summary.validMedicineRows} rows, {preview.summary.totalMedicineUnits} units):</strong>
              <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem', color: '#334155', maxHeight: '150px', overflowY: 'auto' }}>
                {preview.medicineRows.filter((m) => !m.isExpired).map((m, i) => (
                  <li key={i}>
                    Row {m.rowNumber}: {m.medicineName} ({m.genericName} {m.strength} • {m.dosageForm}) — {m.quantity} {m.unit} (exp: {m.expiryDate})
                  </li>
                ))}
              </ul>
            </div>
          )}

          {preview.summary.expiredRows > 0 && (
            <div style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: '0.35rem', padding: '0.5rem 0.65rem', color: '#475569' }}>
              <strong>Expired Stock Excluded ({preview.summary.expiredRows} rows — not available for requests):</strong>
              <ul style={{ margin: '0.25rem 0 0', paddingLeft: '1.1rem', maxHeight: '120px', overflowY: 'auto' }}>
                {preview.bloodRows.filter((b) => b.isExpired).map((b, i) => (
                  <li key={`eb-${i}`}>
                    Row {b.rowNumber}: BLOOD {b.bloodGroup} ({b.componentCode}) — expired {b.expiryDate}
                  </li>
                ))}
                {preview.medicineRows.filter((m) => m.isExpired).map((m, i) => (
                  <li key={`em-${i}`}>
                    Row {m.rowNumber}: MEDICINE {m.medicineName} — expired {m.expiryDate}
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
