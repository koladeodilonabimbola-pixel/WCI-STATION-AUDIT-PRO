import {
  buildDefaultAccountsForStation,
  buildDefaultReconciliationsForStation,
  seedWciData,
} from '../data/seedData';
import {
  idbLoadData,
  idbSaveData,
  idbClearData,
  idbGet,
  idbSet,
} from './idbStore';
import {
  BLUEPRINT_LIMITS,
  PRESET_STATIONS,
  type AssetConfirmation,
  type AssetRecord,
  type AuditRemark,
  type BankAccount,
  type CollectionRecord,
  type DocumentRecord,
  type ExpenseRecord,
  type Language,
  type ReconciliationRecord,
  type SpecialTxRecord,
  type StatementLineRecord,
  type Station,
  type StationOfficer,
  type UserProfile,
  type UserRole,
  type WciAuditData,
} from '../types';

const PROFILE_KEY = 'wci_profile';
const DATA_KEY = 'wci_data';
const LANG_KEY = 'wci_portal_language';

export function sanitizeId(raw: string, prefix = 'rec'): string {
  const cleaned = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, BLUEPRINT_LIMITS.stationIdMax);

  if (cleaned.length >= 2 && BLUEPRINT_LIMITS.idRegex.test(cleaned)) {
    return cleaned;
  }
  return `${prefix}-${Date.now().toString(36)}`;
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function resolveStationSelection(
  stationChoice: string,
  customStationName?: string,
  customStationCity?: string,
  customStationDistrict?: string,
) {
  if (stationChoice !== '__custom__') {
    const found = PRESET_STATIONS.find((s) => s.id === stationChoice);
    if (found) {
      return {
        stationId: found.id,
        stationName: found.name,
        stationCity: found.city,
        stationDistrict: found.district,
        isPreset: true,
      };
    }
  }

  const trimmedName = (customStationName || '').trim().slice(0, BLUEPRINT_LIMITS.stationNameMax);
  const trimmedCity =
    (customStationCity || '').trim().slice(0, BLUEPRINT_LIMITS.cityMax) ||
    trimmedName.replace(/^WCI-/i, '').trim() ||
    'Côte d’Ivoire';
  const trimmedDistrict =
    (customStationDistrict || '').trim().slice(0, 100) || `District ${trimmedCity}`;

  return {
    stationId: sanitizeId(trimmedName, 'station'),
    stationName: trimmedName,
    stationCity: trimmedCity,
    stationDistrict: trimmedDistrict,
    isPreset: false,
  };
}

function normalizeLegacyRole(rawRole: unknown): UserRole {
  if (rawRole === 'pastor' || rawRole === 'station_admin') return 'station_admin';
  if (rawRole === 'national_auditor' || rawRole === 'super_admin') return 'super_admin';
  return 'data_entry';
}

function normalizeLegacyStationId(rawStationId: unknown): string {
  const s = String(rawStationId || '').trim();
  const presetMatch = PRESET_STATIONS.find(
    (p) => p.id === s || p.name.toLowerCase() === s.toLowerCase(),
  );
  return presetMatch ? presetMatch.id : s || PRESET_STATIONS[0].id;
}

export function loadLocalProfile(): UserProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    return {
      uid: String(data.uid),
      fullName: String(data.fullName),
      email: String(data.email),
      role: normalizeLegacyRole(data.role),
      stationId: normalizeLegacyStationId(data.stationId),
      stationName: String(data.stationName),
      language: (data.language === 'en' ? 'en' : 'fr') as Language,
    };
  } catch {
    return null;
  }
}

export function saveLocalProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function clearLocalProfile(): void {
  try {
    localStorage.removeItem(PROFILE_KEY);
  } catch {
    // ignore
  }
}

export function getLocalStorageUsage(): { used: number; quota: number; pct: number } {
  // localStorage has no quota API; use a conservative 5 MB estimate (typical browser limit).
  const quota = 5 * 1024 * 1024;
  let used = 0;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      const value = localStorage.getItem(key) || '';
      // UTF-16: 2 bytes per char for key and value
      used += (key.length + value.length) * 2;
    }
  } catch {
    // ignore
  }
  const pct = quota > 0 ? Math.round((used / quota) * 100) : 0;
  return { used, quota, pct };
}

export function validateAuditData(parsed: any): boolean {
  const requiredArrays = [
    'auditTasks', 'stations', 'bankAccounts', 'documents', 'collections', 'expenses',
    'specialTransactions', 'reconciliations', 'statementLines',
    'stationOfficers', 'assets', 'assetConfirmations', 'auditRemarks',
  ];
  const isObj = (v: any) => v && typeof v === 'object' && !Array.isArray(v);
  const hasString = (o: any, k: string) => typeof o?.[k] === 'string';
  const hasArray = (o: any, k: string) => Array.isArray(o?.[k]);
  const ok =
    parsed && typeof parsed === 'object' && !Array.isArray(parsed) &&
    requiredArrays.every((k) => Array.isArray(parsed[k])) &&
    parsed.stations.every((s: any) => isObj(s) && hasString(s, 'id') && hasString(s, 'name')) &&
    parsed.bankAccounts.every((a: any) => isObj(a) && hasString(a, 'id') && hasString(a, 'station_id')) &&
    parsed.collections.every((c: any) => isObj(c) && hasString(c, 'id') && hasString(c, 'station_id')) &&
    parsed.expenses.every((e: any) => isObj(e) && hasString(e, 'id') && hasString(e, 'station_id')) &&
    parsed.specialTransactions.every((t: any) => isObj(t) && hasString(t, 'id') && hasString(t, 'station_id')) &&
    parsed.reconciliations.every((r: any) => isObj(r) && hasString(r, 'id') && hasString(r, 'station_id')) &&
    parsed.statementLines.every((l: any) => isObj(l) && hasString(l, 'id') && hasString(l, 'station_id')) &&
    parsed.stationOfficers.every((o: any) => isObj(o) && hasString(o, 'id') && hasString(o, 'station_id')) &&
    parsed.assets.every((a: any) => isObj(a) && hasString(a, 'id') && hasString(a, 'station_id')) &&
    parsed.assetConfirmations.every((c: any) => isObj(c) && hasString(c, 'id') && hasString(c, 'station_id')) &&
    parsed.auditRemarks.every((r: any) => isObj(r) && hasString(r, 'id') && hasString(r, 'station_id')) &&
    parsed.documents.every((d: any) => isObj(d) && hasString(d, 'id') && hasString(d, 'station_id'));
  return !!ok;
}

export const SCHEMA_VERSION = 1;


export interface AuditSnapshot {
  id: string;
  station_id: string;
  date: string;
  score: number;
  status: 'green' | 'orange' | 'red';
}

const SNAPSHOTS_KEY = 'wci_snapshots';

export function loadSnapshots(): AuditSnapshot[] {
  try {
    const raw = localStorage.getItem(SNAPSHOTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveSnapshots(snapshots: AuditSnapshot[]): void {
  try {
    localStorage.setItem(SNAPSHOTS_KEY, JSON.stringify(snapshots));
  } catch {
    // ignore
  }
  void idbSet(SNAPSHOTS_KEY, snapshots);
}

export async function loadSnapshotsAsync(): Promise<AuditSnapshot[]> {
  const fromIdb = await idbGet<AuditSnapshot[]>(SNAPSHOTS_KEY);
  if (Array.isArray(fromIdb)) return fromIdb;
  return loadSnapshots();
}

export function recordSnapshot(stationId: string, score: number, status: AuditSnapshot['status']): void {
  const today = new Date().toISOString().slice(0, 10);
  const all = loadSnapshots();
  const exists = all.some((s) => s.station_id === stationId && s.date === today);
  if (exists) return;
  const entry: AuditSnapshot = {
    id: `snap-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    station_id: stationId,
    date: today,
    score,
    status,
  };
  saveSnapshots([entry, ...all].slice(0, 2000));
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  action: string;
  detail: string;
}

const AUDIT_LOG_KEY = 'wci_audit_log';
const LAST_EXPORT_KEY = 'wci_last_export_at';

export function loadAuditLog(): AuditLogEntry[] {
  try {
    const raw = localStorage.getItem(AUDIT_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function appendAuditLog(action: string, detail: string): AuditLogEntry[] {
  const entries = loadAuditLog();
  const entry: AuditLogEntry = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    timestamp: new Date().toISOString(),
    action,
    detail,
  };
  const next = [entry, ...entries].slice(0, 500);
  try {
    localStorage.setItem(AUDIT_LOG_KEY, JSON.stringify(next));
  } catch {
    // ignore quota errors
  }
  return next;
}

export function clearAuditLog(): void {
  try {
    localStorage.removeItem(AUDIT_LOG_KEY);
  } catch {
    // ignore
  }
}

export function getLastExportAt(): string | null {
  try {
    return localStorage.getItem(LAST_EXPORT_KEY);
  } catch {
    return null;
  }
}

export function setLastExportAt(iso: string): void {
  try {
    localStorage.setItem(LAST_EXPORT_KEY, iso);
  } catch {
    // ignore
  }
}

export function mergeAuditData(base: any, incoming: any): any {
  const b = migrateData(base || {});
  const inc = migrateData(incoming || {});
  const out: any = { ...b };
  const arrays = [
    'stations', 'bankAccounts', 'documents', 'collections', 'expenses',
    'specialTransactions', 'reconciliations', 'statementLines',
    'stationOfficers', 'assets', 'assetConfirmations', 'auditRemarks',
  ];
  for (const k of arrays) {
    const baseArr = Array.isArray(b[k]) ? b[k] : [];
    const incArr = Array.isArray(inc[k]) ? inc[k] : [];
    // upsert by id
    const map = new Map<string, any>();
    for (const item of baseArr) if (item && item.id != null) map.set(String(item.id), item);
    for (const item of incArr) {
      if (item && item.id != null) map.set(String(item.id), { ...map.get(String(item.id)), ...item });
      else map.set(`__${Math.random()}`, item);
    }
    // stationOfficers: key by station_id+role_key
    out[k] = Array.from(map.values());
  }
  out.schemaVersion = SCHEMA_VERSION;
  return migrateData(out);
}

export function migrateData(raw: any): any {
  const base = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  const requiredArrays = [
    'auditTasks', 'stations', 'bankAccounts', 'documents', 'collections', 'expenses',
    'specialTransactions', 'reconciliations', 'statementLines',
    'stationOfficers', 'assets', 'assetConfirmations', 'auditRemarks',
  ];
  const out: any = { ...base };
  for (const k of requiredArrays) {
    if (!Array.isArray(out[k])) out[k] = [];
  }
  // bump schema version if missing
  if (typeof out.schemaVersion !== 'number') out.schemaVersion = SCHEMA_VERSION;
  return out;
}

export function loadLocalData(): WciAuditData | null {
  try {
    const raw = localStorage.getItem(DATA_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const migrated = migrateData(parsed);
    if (migrated !== parsed) {
      try {
        localStorage.setItem(DATA_KEY, JSON.stringify(migrated));
      } catch {
        // ignore
      }
    }
    return migrated as WciAuditData;
  } catch {
    return null;
  }
}

export function saveLocalData(data: WciAuditData): boolean {
  try {
    localStorage.setItem(DATA_KEY, JSON.stringify(data));
    return true;
  } catch (err) {
    // quota exceeded or serialization error
    console.error('Failed to save local data:', err);
    return false;
  }
}

export async function loadLocalDataAsync(): Promise<WciAuditData | null> {
  // Prefer IndexedDB; fall back to localStorage and migrate.
  const fromIdb = await idbLoadData();
  if (fromIdb) return migrateData(fromIdb) as WciAuditData;
  const fromLs = loadLocalData();
  if (fromLs) {
    await idbSaveData(fromLs);
    try { localStorage.removeItem(DATA_KEY); } catch { /* ignore */ }
  }
  return fromLs;
}

export async function saveLocalDataAsync(data: WciAuditData): Promise<boolean> {
  const ok = await idbSaveData(data);
  if (ok) {
    try { localStorage.removeItem(DATA_KEY); } catch { /* ignore */ }
    return true;
  }
  // fallback to localStorage
  return saveLocalData(data);
}

export async function clearLocalDataAsync(): Promise<void> {
  await idbClearData();
  try { localStorage.removeItem(DATA_KEY); } catch { /* ignore */ }
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  const stored = loadLocalProfile();
  if (stored && stored.uid === uid) return stored;
  return null;
}

export interface RegisterPayload {
  fullName: string;
  email: string;
  password: string;
  role: UserRole;
  auditCode?: string;
  stationChoice: string;
  customStationName?: string;
  customStationCity?: string;
  customStationDistrict?: string;
  language: Language;
}

export async function registerAccount(payload: RegisterPayload): Promise<UserProfile> {
  const fullName = payload.fullName.trim().slice(0, BLUEPRINT_LIMITS.fullNameMax);
  const email = payload.email.trim().toLowerCase().slice(0, BLUEPRINT_LIMITS.emailMax);
  const station = resolveStationSelection(
    payload.stationChoice,
    payload.customStationName,
    payload.customStationCity,
    payload.customStationDistrict,
  );

  const uid = `local-${Date.now().toString(36)}`;
  const profile: UserProfile = {
    uid,
    fullName,
    email,
    role: payload.role,
    stationId: station.stationId,
    stationName: station.stationName,
    language: payload.language,
  };
  saveLocalProfile(profile);
  return profile;
}

export async function signInAccount(email: string, password: string): Promise<UserProfile | null> {
  const stored = loadLocalProfile();
  if (stored && stored.email === email.trim().toLowerCase()) return stored;
  // create a default profile for convenience
  const profile: UserProfile = {
    uid: `local-${Date.now().toString(36)}`,
    fullName: email.split('@')[0] || 'Utilisateur',
    email: email.trim().toLowerCase(),
    role: 'data_entry',
    stationId: PRESET_STATIONS[0].id,
    stationName: PRESET_STATIONS[0].name,
    language: 'fr',
  };
  saveLocalProfile(profile);
  return profile;
}

export async function signInWithGoogleAccount() {
  const profile = loadLocalProfile() || {
    uid: `local-${Date.now().toString(36)}`,
    fullName: 'Utilisateur WCI',
    email: 'utilisateur@wci.ci',
    role: 'data_entry' as UserRole,
    stationId: PRESET_STATIONS[0].id,
    stationName: PRESET_STATIONS[0].name,
    language: 'fr' as Language,
  };
  saveLocalProfile(profile);
  return { uid: profile.uid, email: profile.email, displayName: profile.fullName, profile, redirecting: false };
}

export async function consumeGoogleRedirectResult(): Promise<void> {
  // no-op
}

export async function completeOnboardingProfile(params: {
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  auditCode?: string;
  stationChoice: string;
  customStationName?: string;
  customStationCity?: string;
  customStationDistrict?: string;
  language: Language;
}): Promise<UserProfile> {
  const fullName = params.fullName.trim().slice(0, BLUEPRINT_LIMITS.fullNameMax);
  const email = params.email.trim().toLowerCase().slice(0, BLUEPRINT_LIMITS.emailMax);
  const station = resolveStationSelection(
    params.stationChoice,
    params.customStationName,
    params.customStationCity,
    params.customStationDistrict,
  );

  const profile: UserProfile = {
    uid: params.uid || `local-${Date.now().toString(36)}`,
    fullName,
    email,
    role: params.role,
    stationId: station.stationId,
    stationName: station.stationName,
    language: params.language,
  };
  saveLocalProfile(profile);
  return profile;
}

export async function logoutAccount(): Promise<void> {
  clearLocalProfile();
}

export async function updateUserLanguage(uid: string, language: Language): Promise<void> {
  const stored = loadLocalProfile();
  if (stored) saveLocalProfile({ ...stored, language });
}

export async function loadLiveAuditData(profile: UserProfile): Promise<WciAuditData> {
  const stored = await loadLocalDataAsync();
  if (stored) return stored;
  // seed default
  const data = seedWciData();
  saveLocalData(data);
  return data;
}

// no-op persist functions (state persisted via AuditContext -> localStorage)
export async function persistStationUpdate(..._args: any[]) {}
export async function persistCreateStation(..._args: any[]) {}
export async function persistBankAccountUpdate(..._args: any[]) {}
export async function persistAddCollection(..._args: any[]) {}
export async function persistUpdateCollection(..._args: any[]) {}
export async function persistDeleteSubDoc(..._args: any[]) {}
export async function persistAddExpense(..._args: any[]) {}
export async function persistUpdateExpense(..._args: any[]) {}
export async function persistAddSpecialTx(..._args: any[]) {}
export async function persistUpdateSpecialTx(..._args: any[]) {}
export async function persistUpsertReconciliation(..._args: any[]) {}
export async function persistAddStatementLine(..._args: any[]) {}
export async function persistUpdateStatementLine(..._args: any[]) {}
export async function persistUpsertOfficer(..._args: any[]) {}
export async function persistAddAsset(..._args: any[]) {}
export async function persistUpdateAsset(..._args: any[]) {}
export async function persistUpsertAssetConfirmation(..._args: any[]) {}
export async function persistAddRemark(..._args: any[]) {}
export async function persistAddDocument(..._args: any[]) {}
