import { getPrismaClient } from '../db/prisma.js';
import { BadRequestError } from '../errors/appError.js';
import { BloodGroup, DosageForm, SUPPORTED_DOSAGE_FORMS, BloodComponent } from '../types/inventory.types.js';
import { InventoryService } from './inventory.service.js';

export const OFFICIAL_TEMPLATE_SHEET_ID = '1UzWpYBSBxNCD16chVBtzS-MJ5KFtQ8XJ7-MRrAu0PiE';
export const OFFICIAL_TEMPLATE_URL =
  'https://docs.google.com/spreadsheets/d/1UzWpYBSBxNCD16chVBtzS-MJ5KFtQ8XJ7-MRrAu0PiE/edit?usp=sharing';

export const UNIFIED_SHEET_HEADERS = [
  'Category',
  'Item Name',
  'Generic Name',
  'Strength',
  'Form / Component',
  'Blood Group',
  'Quantity Available',
  'Unit',
  'Expiry Date',
  'Batch Number',
  'Last Updated',
  'Status',
] as const;

export interface SheetColumnMapping {
  sheetName?: string;
  columns?: Partial<Record<(typeof UNIFIED_SHEET_HEADERS)[number], string>>;
}

export interface ParsedBloodRow {
  rowNumber: number;
  bloodGroup: BloodGroup;
  componentCode: string;
  componentId: string | null;
  unitsAvailable: number;
  unit: string;
  expiryDate: string;
  lastUpdated: string | null;
  sheetStatus: string;
  storageLocation: string;
  batchNumber: string;
  isExpired: boolean;
  statusMismatchWarning?: string;
}

export interface ParsedMedicineRow {
  rowNumber: number;
  medicineId: string | null;
  medicineName: string;
  genericName: string;
  strength: string;
  dosageForm: DosageForm;
  quantity: number;
  unit: string;
  expiryDate: string;
  lastUpdated: string | null;
  sheetStatus: string;
  batchNumber: string;
  isExpired: boolean;
  statusMismatchWarning?: string;
}

export interface SheetInvalidRow {
  sheet: 'UNIFIED';
  rowNumber: number;
  reason: string;
}

export interface SheetPreviewResult {
  sheetId: string;
  normalizedUrl: string;
  headers: string[];
  bloodRows: ParsedBloodRow[];
  medicineRows: ParsedMedicineRow[];
  invalidRows: SheetInvalidRow[];
  warnings: string[];
  summary: {
    validBloodRows: number;
    totalBloodUnits: number;
    validMedicineRows: number;
    totalMedicineUnits: number;
    expiredRows: number;
    invalidRowCount: number;
  };
}

const VALID_BLOOD_GROUPS = new Set<BloodGroup>(['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-']);
const VALID_DOSAGE_FORMS = new Set<DosageForm>(SUPPORTED_DOSAGE_FORMS);

const DOSAGE_FORM_ALIASES: Record<string, DosageForm> = {
  TABLETS: 'TABLET',
  TAB: 'TABLET',
  TABS: 'TABLET',
  CAPSULES: 'CAPSULE',
  CAP: 'CAPSULE',
  CAPS: 'CAPSULE',
  INJECTIONS: 'INJECTION',
  INJ: 'INJECTION',
  VIALS: 'VIAL',
  SYRUPS: 'SYRUP',
  IVFLUID: 'IV_FLUID',
  IVFLUIDS: 'IV_FLUID',
  IV_FLUIDS: 'IV_FLUID',
  IVINFUSION: 'IV_INFUSION',
  IV_INFUSIONS: 'IV_INFUSION',
  EYEDROPS: 'DROPS',
  EARDROPS: 'DROPS',
  DROP: 'DROPS',
  NASALSPRAY: 'SPRAY',
  SPRAYS: 'SPRAY',
  PATCHES: 'PATCH',
  SUPPOSITORIES: 'SUPPOSITORY',
  LOZENGES: 'LOZENGE',
  INHALERS: 'INHALER',
  POWDERS: 'POWDER',
  GELS: 'GEL',
  CREAMS: 'CREAM',
  OINTMENTS: 'OINTMENT',
  SUSPENSIONS: 'SUSPENSION',
  SOLUTIONS: 'SOLUTION',
};

interface CanonicalBloodComponentSpec {
  canonicalCode: string;
  aliases: string[];
  defaultName: string;
  defaultShelfLifeDays: number;
  storageTempCelsius: string;
}

const BLOOD_COMPONENT_SPECS: CanonicalBloodComponentSpec[] = [
  {
    canonicalCode: 'WHOLE_BLOOD',
    aliases: ['WHOLE_BLOOD', 'WHOLEBLOOD', 'WHOLE BLOOD', 'WB'],
    defaultName: 'Whole Blood',
    defaultShelfLifeDays: 35,
    storageTempCelsius: '2°C to 6°C',
  },
  {
    canonicalCode: 'PRBC',
    aliases: ['PRBC', 'PACKED_RED_BLOOD_CELLS', 'PACKED RED BLOOD CELLS', 'PACKED_RBC', 'RBC'],
    defaultName: 'Packed Red Blood Cells',
    defaultShelfLifeDays: 42,
    storageTempCelsius: '2°C to 6°C',
  },
  {
    canonicalCode: 'FFP',
    aliases: ['FFP', 'FRESH_FROZEN_PLASMA', 'FRESH FROZEN PLASMA', 'PLASMA'],
    defaultName: 'Fresh Frozen Plasma',
    defaultShelfLifeDays: 365,
    storageTempCelsius: '-18°C or below',
  },
  {
    canonicalCode: 'PLATELETS',
    aliases: ['PLATELETS', 'PLATELET', 'PLT', 'PLATELET_CONCENTRATE', 'PLATELET CONCENTRATE'],
    defaultName: 'Platelet Concentrate',
    defaultShelfLifeDays: 5,
    storageTempCelsius: '20°C to 24°C',
  },
  {
    canonicalCode: 'CRYOPRECIPITATE',
    aliases: ['CRYOPRECIPITATE', 'CRYO'],
    defaultName: 'Cryoprecipitate',
    defaultShelfLifeDays: 365,
    storageTempCelsius: '-18°C or below',
  },
  {
    canonicalCode: 'WBC',
    aliases: ['WBC', 'GRN', 'GRANULOCYTE', 'GRANULOCYTES', 'GRANULOCYTE_CONCENTRATE', 'GRANULOCYTE CONCENTRATE', 'WHITE_BLOOD_CELLS'],
    defaultName: 'Granulocyte Concentrate',
    defaultShelfLifeDays: 1,
    storageTempCelsius: '20°C to 24°C',
  },
];

export function resolveBloodComponent(
  raw: string,
  catalog: BloodComponent[]
): { spec: CanonicalBloodComponentSpec; matched: BloodComponent | null } | null {
  const norm = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  const normNoSpace = norm.replace(/_/g, '');
  const spec = BLOOD_COMPONENT_SPECS.find((s) =>
    s.aliases.some((a) => a.replace(/[\s_-]+/g, '') === normNoSpace)
  );

  // Also check direct catalog match in case custom DB component exists
  const directMatch = catalog.find(
    (c) =>
      c.code.toUpperCase() === norm ||
      c.code.toUpperCase().replace(/[^A-Z0-9]/g, '') === normNoSpace ||
      c.name.toUpperCase().replace(/[^A-Z0-9]/g, '') === normNoSpace
  );

  if (!spec && !directMatch) return null;

  const targetSpec: CanonicalBloodComponentSpec = spec || {
    canonicalCode: directMatch!.code,
    aliases: [directMatch!.code, directMatch!.name],
    defaultName: directMatch!.name,
    defaultShelfLifeDays: directMatch!.defaultShelfLifeDays,
    storageTempCelsius: directMatch!.storageTempCelsius,
  };

  if (directMatch) {
    return { spec: targetSpec, matched: directMatch };
  }

  // Match any catalog entry matching any alias of this canonical component
  const matched =
    catalog.find((c) => {
      const cCode = c.code.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const cName = c.name.toUpperCase().replace(/[^A-Z0-9]/g, '');
      return targetSpec.aliases.some((a) => {
        const aNorm = a.replace(/[^A-Z0-9]/g, '');
        return cCode === aNorm || cName === aNorm;
      });
    }) || null;

  return { spec: targetSpec, matched };
}

const bloodGroupToPrisma: Record<BloodGroup, any> = {
  'A+': 'A_POS',
  'A-': 'A_NEG',
  'B+': 'B_POS',
  'B-': 'B_NEG',
  'AB+': 'AB_POS',
  'AB-': 'AB_NEG',
  'O+': 'O_POS',
  'O-': 'O_NEG',
};

const MAX_RESPONSE_BYTES = 2 * 1024 * 1024; // 2 MB cap
const FETCH_TIMEOUT_MS = 8000;
const SEARCH_THROTTLE_MS = 60 * 1000; // 60s per-facility search throttle
const STALE_THRESHOLD_MS = 5 * 60 * 1000; // 5 minutes stale threshold
const BACKGROUND_SYNC_INTERVAL_MS = 2 * 60 * 1000; // 2 minutes
const SYNC_TX_MAX_WAIT_MS = 10000;
const SYNC_TX_TIMEOUT_MS = 30000;
const SYNC_BATCH_CHUNK_SIZE = 100;
const SYNC_UPDATE_CONCURRENCY = 20;

function isTransientTxError(err: any): boolean {
  const code = err?.code;
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 'P2028' ||
    code === 'P1001' ||
    code === 'P1008' ||
    msg.includes('expired transaction') ||
    msg.includes('transaction already closed') ||
    msg.includes('connection')
  );
}

async function runChunked<T>(items: T[], chunkSize: number, fn: (item: T) => Promise<unknown>): Promise<void> {
  for (let i = 0; i < items.length; i += chunkSize) {
    const slice = items.slice(i, i + chunkSize);
    await Promise.all(slice.map((item) => fn(item)));
  }
}

const inFlightSyncs = new Set<string>();
const lastSearchRefreshMap = new Map<string, number>();

/**
 * Validates and extracts a Google Sheets ID strictly from docs.google.com URLs.
 * Prevents SSRF and blocks using the official LifeLink template URL as a live hospital inventory source.
 */
export function parseGoogleSheetUrl(
  rawUrl: string,
  options?: { allowOfficialTemplate?: boolean }
): { sheetId: string; normalizedUrl: string } {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) {
    throw new BadRequestError('Google Sheets link is required.');
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw new BadRequestError('Invalid Google Sheets URL format.');
  }

  if (parsed.protocol !== 'https:' || parsed.hostname.toLowerCase() !== 'docs.google.com') {
    throw new BadRequestError('Only https://docs.google.com/spreadsheets/d/... links are permitted.');
  }

  const match = parsed.pathname.match(/^\/spreadsheets\/d\/([a-zA-Z0-9_-]{15,120})(?:\/|$)/);
  if (!match) {
    throw new BadRequestError('Could not extract a valid Google Spreadsheet ID from the URL.');
  }

  const sheetId = match[1];
  if (!options?.allowOfficialTemplate && sheetId === OFFICIAL_TEMPLATE_SHEET_ID) {
    throw new BadRequestError(
      'You submitted the official LifeLink template URL. Please select File → Make a copy in Google Sheets, update it with your hospital stock, and paste your copied spreadsheet link.'
    );
  }

  return {
    sheetId,
    normalizedUrl: `https://docs.google.com/spreadsheets/d/${sheetId}/edit`,
  };
}

function isAllowedGoogleDomain(urlStr: string): boolean {
  try {
    const u = new URL(urlStr);
    if (u.protocol !== 'https:') return false;
    const host = u.hostname.toLowerCase();
    return (
      host === 'docs.google.com' ||
      host.endsWith('.googleusercontent.com') ||
      host === 'googleusercontent.com'
    );
  } catch {
    return false;
  }
}

/**
 * Parses CSV text cleanly according to RFC-4180 without external dependencies.
 */
export function parseCsvText(csv: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  const text = csv.replace(/^\uFEFF/, '');

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (ch === '\r' && next === '\n') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
        i++;
      } else if (ch === '\n' || ch === '\r') {
        row.push(cell.trim());
        rows.push(row);
        row = [];
        cell = '';
      } else {
        cell += ch;
      }
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  // Ignore completely empty rows
  return rows.filter((r) => r.some((c) => c.trim().length > 0));
}

function normalizeHeaderName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeDateString(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const d = new Date(`${trimmed}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return null;
    const [y, m, day] = trimmed.split('-').map(Number);
    if (d.getUTCFullYear() !== y || d.getUTCMonth() + 1 !== m || d.getUTCDate() !== day) {
      return null;
    }
    return trimmed;
  }

  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().split('T')[0];
}

export function normalizeDosageForm(raw: string): DosageForm | null {
  const upper = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  if (VALID_DOSAGE_FORMS.has(upper as DosageForm)) {
    return upper as DosageForm;
  }
  const compact = upper.replace(/_/g, '');
  if (DOSAGE_FORM_ALIASES[upper]) return DOSAGE_FORM_ALIASES[upper];
  if (DOSAGE_FORM_ALIASES[compact]) return DOSAGE_FORM_ALIASES[compact];
  return null;
}

export class GoogleSheetsService {
  private inventoryService = new InventoryService();

  public async fetchSheetCsv(sheetId: string, sheetName?: string): Promise<string> {
    const base = `https://docs.google.com/spreadsheets/d/${encodeURIComponent(sheetId)}/gviz/tq?tqx=out:csv`;
    let currentUrl = sheetName ? `${base}&sheet=${encodeURIComponent(sheetName)}` : base;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      let res: Response | null = null;
      for (let hops = 0; hops < 4; hops++) {
        if (!isAllowedGoogleDomain(currentUrl)) {
          throw new BadRequestError('Blocked redirect to non-Google domain.');
        }
        res = await fetch(currentUrl, {
          method: 'GET',
          redirect: 'manual',
          signal: controller.signal,
          headers: { Accept: 'text/csv,text/plain,*/*' },
        });

        if (res.status >= 300 && res.status < 400) {
          const location = res.headers.get('location');
          if (!location) break;
          const nextUrl = new URL(location, currentUrl).toString();
          if (nextUrl.includes('accounts.google.com')) {
            throw new BadRequestError(
              "Spreadsheet is private or requires sign-in. Set sharing to 'Anyone with the link: Viewer'."
            );
          }
          currentUrl = nextUrl;
          continue;
        }
        break;
      }

      if (!res) {
        throw new BadRequestError('Failed to connect to Google Sheets.');
      }
      if (res.status === 401 || res.status === 403) {
        throw new BadRequestError(
          "Spreadsheet is private or inaccessible. Please set sharing to 'Anyone with the link: Viewer'."
        );
      }
      if (res.status === 404) {
        throw new BadRequestError('Google Sheet not found or deleted.');
      }
      if (res.status === 429) {
        throw new BadRequestError('Google Sheets rate limit reached. Please retry shortly.');
      }
      if (!res.ok) {
        throw new BadRequestError(`Google Sheets returned HTTP ${res.status}.`);
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      const text = await res.text();
      if (Buffer.byteLength(text, 'utf8') > MAX_RESPONSE_BYTES) {
        throw new BadRequestError('Google Sheet tab exceeds the 2MB maximum size limit.');
      }
      if (contentType.includes('text/html') && text.toLowerCase().includes('<html')) {
        throw new BadRequestError(
          "Spreadsheet returned an HTML page instead of CSV. Ensure sharing is 'Anyone with the link: Viewer'."
        );
      }

      return text;
    } catch (err: any) {
      if (err instanceof BadRequestError) throw err;
      if (err?.name === 'AbortError') {
        throw new BadRequestError('Google Sheets request timed out.');
      }
      throw new BadRequestError(err?.message || 'Unable to fetch Google Sheet.');
    } finally {
      clearTimeout(timer);
    }
  }

  /**
   * Fetches, validates headers, and parses the unified 12-column LifeLink Google Sheet format.
   */
  public async previewSheet(
    sheetUrl: string,
    mapping?: SheetColumnMapping
  ): Promise<SheetPreviewResult> {
    const { sheetId, normalizedUrl } = parseGoogleSheetUrl(sheetUrl);
    const csv = await this.fetchSheetCsv(sheetId, mapping?.sheetName);
    const table = parseCsvText(csv);

    if (table.length === 0) {
      throw new BadRequestError('Google Sheet is empty. Make sure it uses the official 12-column LifeLink format.');
    }

    const headers = table[0].map((h) => h.trim());
    const colIndexMap = new Map<string, number>();

    // Resolve each required header by name (not fixed position), honoring optional explicit mapping overrides
    const missingHeaders: string[] = [];
    for (const requiredHeader of UNIFIED_SHEET_HEADERS) {
      const overrideName = mapping?.columns?.[requiredHeader];
      const targetNorm = normalizeHeaderName(overrideName || requiredHeader);
      const idx = headers.findIndex((h) => normalizeHeaderName(h) === targetNorm);
      if (idx === -1) {
        missingHeaders.push(requiredHeader);
      } else {
        colIndexMap.set(requiredHeader, idx);
      }
    }

    if (missingHeaders.length > 0) {
      throw new BadRequestError(
        `Missing required LifeLink Google Sheet columns: ${missingHeaders.join(', ')}. Please use the official LifeLink Inventory Template.`
      );
    }

    const [components, medCatalogResult] = await Promise.all([
      this.inventoryService.listBloodComponents(),
      this.inventoryService.listMedicines({ limit: 500 }),
    ]);
    const medicines = medCatalogResult.data;

    const todayIso = new Date().toISOString().split('T')[0];
    const bloodRows: ParsedBloodRow[] = [];
    const medicineRows: ParsedMedicineRow[] = [];
    const invalidRows: SheetInvalidRow[] = [];
    const warnings: string[] = [];

    const cell = (row: string[], col: (typeof UNIFIED_SHEET_HEADERS)[number]) =>
      (row[colIndexMap.get(col)!] ?? '').trim();

    for (let r = 1; r < table.length; r++) {
      const row = table[r];
      const rowNum = r + 1;

      if (row.every((c) => !c.trim())) continue;

      const category = cell(row, 'Category').toUpperCase();
      const itemName = cell(row, 'Item Name');
      const genericName = cell(row, 'Generic Name');
      const strength = cell(row, 'Strength');
      const formOrComponent = cell(row, 'Form / Component');
      const bloodGroupRaw = cell(row, 'Blood Group').toUpperCase();
      const qtyRaw = cell(row, 'Quantity Available');
      const unit = cell(row, 'Unit');
      const expiryRaw = cell(row, 'Expiry Date');
      const batchRaw = cell(row, 'Batch Number');
      const lastUpdatedRaw = cell(row, 'Last Updated');
      const statusRaw = cell(row, 'Status');

      if (category !== 'MEDICINE' && category !== 'BLOOD') {
        invalidRows.push({
          sheet: 'UNIFIED',
          rowNumber: rowNum,
          reason: `Invalid Category '${category}'. Must be MEDICINE or BLOOD.`,
        });
        continue;
      }

      const qty = Number(qtyRaw);
      if (qtyRaw === '' || !Number.isFinite(qty) || !Number.isInteger(qty) || qty < 0) {
        invalidRows.push({
          sheet: 'UNIFIED',
          rowNumber: rowNum,
          reason: `Invalid Quantity Available '${qtyRaw}'. Must be a non-negative whole number.`,
        });
        continue;
      }

      if (!unit) {
        invalidRows.push({
          sheet: 'UNIFIED',
          rowNumber: rowNum,
          reason: 'Unit is required.',
        });
        continue;
      }

      const expDate = normalizeDateString(expiryRaw);
      if (!expDate) {
        invalidRows.push({
          sheet: 'UNIFIED',
          rowNumber: rowNum,
          reason: `Invalid Expiry Date '${expiryRaw}'.`,
        });
        continue;
      }

      const lastUpdated = lastUpdatedRaw ? normalizeDateString(lastUpdatedRaw) : null;
      if (lastUpdatedRaw && !lastUpdated) {
        invalidRows.push({
          sheet: 'UNIFIED',
          rowNumber: rowNum,
          reason: `Invalid Last Updated date '${lastUpdatedRaw}'.`,
        });
        continue;
      }

      // Authoritative backend expiry calculation — never blindly trust the Status column
      const isExpiredByDate = expDate < todayIso;
      const statusLower = statusRaw.toLowerCase();
      let isExpired = isExpiredByDate;
      let statusMismatchWarning: string | undefined;

      if (isExpiredByDate && statusLower === 'in date') {
        statusMismatchWarning = `Row ${rowNum}: Sheet Status says "In date", but Expiry Date (${expDate}) has passed — treated as EXPIRED.`;
        warnings.push(statusMismatchWarning);
      } else if (!isExpiredByDate && statusLower === 'expired') {
        statusMismatchWarning = `Row ${rowNum}: Sheet Status says "Expired" while Expiry Date (${expDate}) is in the future — excluded from available stock for safety.`;
        warnings.push(statusMismatchWarning);
        isExpired = true;
      }

      if (category === 'BLOOD') {
        if (!VALID_BLOOD_GROUPS.has(bloodGroupRaw as BloodGroup)) {
          invalidRows.push({
            sheet: 'UNIFIED',
            rowNumber: rowNum,
            reason: `Invalid or missing Blood Group '${bloodGroupRaw}'. Use one of: A+, A-, B+, B-, AB+, AB-, O+, O-.`,
          });
          continue;
        }

        const resolvedComp = resolveBloodComponent(formOrComponent, components);
        if (!resolvedComp) {
          invalidRows.push({
            sheet: 'UNIFIED',
            rowNumber: rowNum,
            reason: `Unsupported blood component '${formOrComponent}' in Form / Component. Use WHOLE_BLOOD, PRBC, FFP, PLATELETS, CRYOPRECIPITATE, or WBC.`,
          });
          continue;
        }

        const compCode = resolvedComp.matched?.code || resolvedComp.spec.canonicalCode;
        const batchNumber = batchRaw || `GS-BLD-${bloodGroupRaw}-${compCode}-R${rowNum}`;
        bloodRows.push({
          rowNumber: rowNum,
          bloodGroup: bloodGroupRaw as BloodGroup,
          componentCode: compCode,
          componentId: resolvedComp.matched?.id ?? null,
          unitsAvailable: qty,
          unit,
          expiryDate: expDate,
          lastUpdated,
          sheetStatus: statusRaw,
          storageLocation: 'Main Blood Bank',
          batchNumber,
          isExpired,
          statusMismatchWarning,
        });
      } else {
        // MEDICINE
        if (!itemName) {
          invalidRows.push({
            sheet: 'UNIFIED',
            rowNumber: rowNum,
            reason: 'Item Name is required for MEDICINE rows. Enter the medicine name in column B.',
          });
          continue;
        }

        if (bloodGroupRaw !== '') {
          invalidRows.push({
            sheet: 'UNIFIED',
            rowNumber: rowNum,
            reason: `Blood Group must be blank for MEDICINE rows (found '${bloodGroupRaw}'). Clear the Blood Group cell.`,
          });
          continue;
        }

        const dosageForm = normalizeDosageForm(formOrComponent);
        if (!dosageForm) {
          invalidRows.push({
            sheet: 'UNIFIED',
            rowNumber: rowNum,
            reason: `Unsupported medicine form '${formOrComponent}' in Form / Component. Supported forms: ${SUPPORTED_DOSAGE_FORMS.join(', ')}.`,
          });
          continue;
        }

        const matchedMed = medicines.find((m) => {
          const nameMatch = m.name.toLowerCase() === itemName.toLowerCase();
          const genMatch = genericName && m.genericName.toLowerCase() === genericName.toLowerCase();
          const strMatch = !strength || m.strength.toLowerCase() === strength.toLowerCase();
          return (nameMatch || genMatch) && strMatch;
        });

        const batchNumber =
          batchRaw || `GS-MED-${itemName.replace(/\s+/g, '').slice(0, 8)}-R${rowNum}`;

        medicineRows.push({
          rowNumber: rowNum,
          medicineId: matchedMed?.id ?? null,
          medicineName: matchedMed?.name ?? itemName,
          genericName: genericName || matchedMed?.genericName || itemName,
          strength: strength || matchedMed?.strength || 'Standard',
          dosageForm,
          quantity: qty,
          unit,
          expiryDate: expDate,
          lastUpdated,
          sheetStatus: statusRaw,
          batchNumber,
          isExpired,
          statusMismatchWarning,
        });
      }
    }

    const expiredRows =
      bloodRows.filter((b) => b.isExpired).length + medicineRows.filter((m) => m.isExpired).length;

    return {
      sheetId,
      normalizedUrl,
      headers,
      bloodRows,
      medicineRows,
      invalidRows,
      warnings,
      summary: {
        validBloodRows: bloodRows.filter((b) => !b.isExpired).length,
        totalBloodUnits: bloodRows.filter((b) => !b.isExpired).reduce((s, b) => s + b.unitsAvailable, 0),
        validMedicineRows: medicineRows.filter((m) => !m.isExpired).length,
        totalMedicineUnits: medicineRows.filter((m) => !m.isExpired).reduce((s, m) => s + m.quantity, 0),
        expiredRows,
        invalidRowCount: invalidRows.length,
      },
    };
  }

  /**
   * Authoritatively syncs a facility's blood & medicine inventory from its copied Google Sheet.
   * Preserves existing LifeLink reservations, enforces expiry rules, and tracks sync status/errors/stale state.
   */
  public async syncFacilityFromSheet(
    facilityId: string,
    options?: { throttleForSearch?: boolean }
  ): Promise<{ synced: boolean; skipped?: boolean; error?: string; preview?: SheetPreviewResult }> {
    if (process.env.STORAGE_DRIVER !== 'postgres') {
      return { synced: false, skipped: true };
    }

    if (options?.throttleForSearch) {
      const lastRun = lastSearchRefreshMap.get(facilityId) || 0;
      if (Date.now() - lastRun < SEARCH_THROTTLE_MS) {
        return { synced: false, skipped: true };
      }
    }

    if (inFlightSyncs.has(facilityId)) {
      return { synced: false, skipped: true };
    }

    const prisma = getPrismaClient();
    const facility = await prisma.facility.findUnique({ where: { id: facilityId } });
    if (!facility || !facility.sheetUrl) {
      return { synced: false, skipped: true };
    }

    inFlightSyncs.add(facilityId);
    lastSearchRefreshMap.set(facilityId, Date.now());

    try {
      await prisma.facility.update({
        where: { id: facilityId },
        data: { syncStatus: 'SYNCING', lastSyncAt: new Date() },
      });

      const preview = await this.previewSheet(
        facility.sheetUrl,
        (facility.sheetMapping as SheetColumnMapping) || undefined
      );

      // 1. Pre-resolve all BloodComponent and Medicine catalog IDs OUTSIDE the inventory transaction
      const activeBloodRows = preview.bloodRows.filter((r) => !r.isExpired);
      const missingCompCodes = Array.from(
        new Set(activeBloodRows.filter((r) => !r.componentId).map((r) => r.componentCode))
      );
      const compIdByCode = new Map<string, string>();
      if (missingCompCodes.length > 0) {
        const existingComps = await prisma.bloodComponent.findMany({
          select: { id: true, code: true },
        });
        for (const c of existingComps) compIdByCode.set(c.code.toUpperCase(), c.id);

        const toCreateComps = missingCompCodes
          .filter((code) => !compIdByCode.has(code.toUpperCase()))
          .map((code) => {
            const spec = BLOOD_COMPONENT_SPECS.find((s) => s.canonicalCode === code);
            return {
              code,
              name: spec?.defaultName || code,
              defaultShelfLifeDays: spec?.defaultShelfLifeDays || 35,
              storageTempCelsius: spec?.storageTempCelsius || '2°C to 6°C',
            };
          });
        if (toCreateComps.length > 0) {
          await prisma.bloodComponent.createMany({ data: toCreateComps, skipDuplicates: true });
          const refreshedComps = await prisma.bloodComponent.findMany({
            select: { id: true, code: true },
          });
          for (const c of refreshedComps) compIdByCode.set(c.code.toUpperCase(), c.id);
        }
      }

      const activeMedRows = preview.medicineRows.filter((r) => !r.isExpired);
      const medKey = (name: string, strength: string) =>
        `${name.trim().toLowerCase()}||${strength.trim().toLowerCase()}`;
      const medIdByKey = new Map<string, string>();
      const unresolvedMeds = activeMedRows.filter((r) => !r.medicineId);
      if (unresolvedMeds.length > 0) {
        const allMeds = await prisma.medicine.findMany({
          select: { id: true, name: true, strength: true },
        });
        for (const m of allMeds) medIdByKey.set(medKey(m.name, m.strength), m.id);

        const newMedMap = new Map<string, { name: string; genericName: string; dosageForm: DosageForm; strength: string }>();
        for (const r of unresolvedMeds) {
          const k = medKey(r.medicineName, r.strength);
          if (!medIdByKey.has(k) && !newMedMap.has(k)) {
            newMedMap.set(k, {
              name: r.medicineName,
              genericName: r.genericName,
              dosageForm: r.dosageForm,
              strength: r.strength,
            });
          }
        }
        if (newMedMap.size > 0) {
          await prisma.medicine.createMany({
            data: Array.from(newMedMap.values()),
            skipDuplicates: true,
          });
          const refreshedMeds = await prisma.medicine.findMany({
            select: { id: true, name: true, strength: true },
          });
          for (const m of refreshedMeds) medIdByKey.set(medKey(m.name, m.strength), m.id);
        }
      }

      const todayIso = new Date().toISOString().split('T')[0];
      const todayDate = new Date(`${todayIso}T00:00:00Z`);

      // 2. Run atomic bulk inventory sync inside a fast, bounded transaction with retry on transient errors
      const executeInventoryTx = () =>
        prisma.$transaction(
          async (tx) => {
            const [existingBlood, existingMeds] = await Promise.all([
              tx.bloodInventory.findMany({ where: { facilityId } }),
              tx.medicineInventory.findMany({ where: { facilityId } }),
            ]);

            const bloodByBatch = new Map(existingBlood.map((b) => [b.batchNumber, b]));
            const seenBloodBatches = new Set<string>();
            const bloodCreates: any[] = [];
            const bloodUpdates: Array<{ id: string; data: any }> = [];

            for (const row of preview.bloodRows) {
              seenBloodBatches.add(row.batchNumber);
              const match = bloodByBatch.get(row.batchNumber);

              if (row.isExpired) {
                if (match && (match.status !== 'EXPIRED' || match.totalUnits !== match.reservedUnits)) {
                  bloodUpdates.push({
                    id: match.id,
                    data: { totalUnits: match.reservedUnits, status: 'EXPIRED' },
                  });
                }
                continue;
              }

              const componentId = row.componentId || compIdByCode.get(row.componentCode.toUpperCase());
              if (!componentId) continue;

              const reserved = match ? match.reservedUnits : 0;
              const totalUnits = Math.max(row.unitsAvailable, reserved);
              const expObj = new Date(`${row.expiryDate}T00:00:00Z`);
              const collectionDate =
                expObj.getTime() <= todayDate.getTime()
                  ? new Date(expObj.getTime() - 86400000)
                  : todayDate;

              if (match) {
                const safeCollection =
                  match.collectionDate && match.collectionDate.getTime() >= expObj.getTime()
                    ? new Date(expObj.getTime() - 86400000)
                    : undefined;
                bloodUpdates.push({
                  id: match.id,
                  data: {
                    componentId,
                    bloodGroup: bloodGroupToPrisma[row.bloodGroup],
                    totalUnits,
                    expiryDate: expObj,
                    ...(safeCollection ? { collectionDate: safeCollection } : {}),
                    storageLocation: row.storageLocation,
                    status: 'AVAILABLE',
                  },
                });
              } else {
                bloodCreates.push({
                  facilityId,
                  componentId,
                  bloodGroup: bloodGroupToPrisma[row.bloodGroup],
                  batchNumber: row.batchNumber,
                  totalUnits,
                  reservedUnits: 0,
                  collectionDate,
                  expiryDate: expObj,
                  storageLocation: row.storageLocation,
                  status: 'AVAILABLE',
                });
              }
            }

            for (const existing of existingBlood) {
              if (!seenBloodBatches.has(existing.batchNumber) && existing.totalUnits !== existing.reservedUnits) {
                bloodUpdates.push({
                  id: existing.id,
                  data: { totalUnits: existing.reservedUnits },
                });
              }
            }

            for (let i = 0; i < bloodCreates.length; i += SYNC_BATCH_CHUNK_SIZE) {
              await tx.bloodInventory.createMany({
                data: bloodCreates.slice(i, i + SYNC_BATCH_CHUNK_SIZE),
                skipDuplicates: true,
              });
            }
            await runChunked(bloodUpdates, SYNC_UPDATE_CONCURRENCY, (u) =>
              tx.bloodInventory.update({ where: { id: u.id }, data: u.data })
            );

            // Medicine Inventory
            const medByBatch = new Map(existingMeds.map((m) => [m.batchNumber, m]));
            const seenMedBatches = new Set<string>();
            const medCreates: any[] = [];
            const medUpdates: Array<{ id: string; data: any }> = [];

            for (const row of preview.medicineRows) {
              seenMedBatches.add(row.batchNumber);
              const match = medByBatch.get(row.batchNumber);

              if (row.isExpired) {
                if (match && (match.status !== 'EXPIRED' || match.totalUnits !== match.reservedUnits)) {
                  medUpdates.push({
                    id: match.id,
                    data: { totalUnits: match.reservedUnits, status: 'EXPIRED' },
                  });
                }
                continue;
              }

              const medicineId =
                row.medicineId || medIdByKey.get(medKey(row.medicineName, row.strength));
              if (!medicineId) continue;

              const reserved = match ? match.reservedUnits : 0;
              const totalUnits = Math.max(row.quantity, reserved);
              const expObj = new Date(`${row.expiryDate}T00:00:00Z`);

              if (match) {
                medUpdates.push({
                  id: match.id,
                  data: {
                    medicineId,
                    totalUnits,
                    expiryDate: expObj,
                    status: 'AVAILABLE',
                  },
                });
              } else {
                medCreates.push({
                  facilityId,
                  medicineId,
                  batchNumber: row.batchNumber,
                  totalUnits,
                  reservedUnits: 0,
                  expiryDate: expObj,
                  storageLocation: 'Hospital Pharmacy',
                  status: 'AVAILABLE',
                });
              }
            }

            for (const existing of existingMeds) {
              if (!seenMedBatches.has(existing.batchNumber) && existing.totalUnits !== existing.reservedUnits) {
                medUpdates.push({
                  id: existing.id,
                  data: { totalUnits: existing.reservedUnits },
                });
              }
            }

            for (let i = 0; i < medCreates.length; i += SYNC_BATCH_CHUNK_SIZE) {
              await tx.medicineInventory.createMany({
                data: medCreates.slice(i, i + SYNC_BATCH_CHUNK_SIZE),
                skipDuplicates: true,
              });
            }
            await runChunked(medUpdates, SYNC_UPDATE_CONCURRENCY, (u) =>
              tx.medicineInventory.update({ where: { id: u.id }, data: u.data })
            );

            await tx.facility.update({
              where: { id: facilityId },
              data: {
                syncStatus: 'SUCCESS',
                lastSyncAt: new Date(),
                lastSuccessfulSyncAt: new Date(),
                lastSyncError: null,
                isStale: false,
              },
            });
          },
          { maxWait: SYNC_TX_MAX_WAIT_MS, timeout: SYNC_TX_TIMEOUT_MS }
        );

      const maxAttempts = 3;
      for (let attempt = 1; attempt <= maxAttempts; attempt++) {
        try {
          await executeInventoryTx();
          break;
        } catch (txErr) {
          if (attempt < maxAttempts && isTransientTxError(txErr)) {
            await new Promise((r) => setTimeout(r, 150 * attempt));
            continue;
          }
          throw txErr;
        }
      }

      return { synced: true, preview };
    } catch (err: any) {
      const errorMsg = err?.message || 'Unknown Google Sheets sync failure';
      await prisma.facility.update({
        where: { id: facilityId },
        data: {
          syncStatus: 'FAILED',
          lastSyncAt: new Date(),
          lastSyncError: errorMsg,
          isStale: true,
        },
      });
      return { synced: false, error: errorMsg };
    } finally {
      inFlightSyncs.delete(facilityId);
    }
  }

  /**
   * Syncs all verified facilities that have a linked Google Sheet (2-min scheduler).
   */
  public async syncAllLinkedFacilities(): Promise<void> {
    if (process.env.STORAGE_DRIVER !== 'postgres') return;
    const prisma = getPrismaClient();
    const facilities = await prisma.facility.findMany({
      where: { sheetUrl: { not: null } },
      select: { id: true, lastSuccessfulSyncAt: true },
    });

    for (const f of facilities) {
      await this.syncFacilityFromSheet(f.id);
      if (
        f.lastSuccessfulSyncAt &&
        Date.now() - f.lastSuccessfulSyncAt.getTime() > STALE_THRESHOLD_MS
      ) {
        await prisma.facility.update({
          where: { id: f.id },
          data: { isStale: true },
        });
      }
    }
  }
}

export const googleSheetsService = new GoogleSheetsService();

let syncTimer: NodeJS.Timeout | null = null;

export function startBackgroundSheetSync(): void {
  if (process.env.NODE_ENV === 'test' || process.env.STORAGE_DRIVER !== 'postgres') {
    return;
  }
  if (syncTimer) return;
  syncTimer = setInterval(() => {
    void googleSheetsService.syncAllLinkedFacilities();
  }, BACKGROUND_SYNC_INTERVAL_MS);
  if (syncTimer.unref) syncTimer.unref();
}

export function stopBackgroundSheetSync(): void {
  if (syncTimer) {
    clearInterval(syncTimer);
    syncTimer = null;
  }
}
