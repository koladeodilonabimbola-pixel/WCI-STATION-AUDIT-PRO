export type Language = 'fr' | 'en';

export type UserRole = 'data_entry' | 'station_admin' | 'super_admin';

export type AccountKey = 'pool' | 'rof' | 'reserve' | 'projet' | 'shiloh';
export type SpecialAccountKey = 'reserve' | 'projet' | 'shiloh';
export type ServiceType = 'sunday' | 'midweek' | 'crossover' | 'project_offering' | 'shiloh_offering';
export type ExpenseCategory = 'maintenance' | 'utilities' | 'pastors_quarters' | 'transport' | 'supplies';
export type SpecialKind = 'versement' | 'retrait' | 'virement';
export type OfficerRole =
  | 'resident_pastor'
  | 'associate_pastor'
  | 'cmc_vice_chairman'
  | 'cmc_secretary'
  | 'other';
export type AssetCondition = 'new' | 'good' | 'fair' | 'poor';
export type RemarkSeverity = 'info' | 'warning' | 'critical';

export const ACCOUNT_KEYS: AccountKey[] = ['pool', 'rof', 'reserve', 'projet', 'shiloh'];
export const SPECIAL_ACCOUNT_KEYS: SpecialAccountKey[] = ['reserve', 'projet', 'shiloh'];
export const SERVICE_TYPES: ServiceType[] = [
  'sunday',
  'midweek',
  'crossover',
  'project_offering',
  'shiloh_offering',
];
export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'maintenance',
  'utilities',
  'pastors_quarters',
  'transport',
  'supplies',
];
export const SPECIAL_KINDS: SpecialKind[] = ['versement', 'retrait', 'virement'];
export const OFFICER_ROLES: OfficerRole[] = [
  'resident_pastor',
  'associate_pastor',
  'cmc_vice_chairman',
  'cmc_secretary',
  'other',
];
export const ASSET_CONDITIONS: AssetCondition[] = ['new', 'good', 'fair', 'poor'];

export const PRESET_STATIONS = [
  { id: 'station-issia', name: 'WCI-Issia', district: 'District Ouest', city: 'Issia' },
  { id: 'station-yopougon', name: 'WCI-Yopougon', district: 'District Abidjan Nord', city: 'Yopougon' },
  { id: 'station-cocody', name: 'WCI-Cocody', district: 'District Abidjan Sud', city: 'Cocody' },
  { id: 'station-bouake', name: 'WCI-Bouaké', district: 'District Centre', city: 'Bouaké' },
] as const;

export const BLUEPRINT_LIMITS = {
  fullNameMin: 2,
  fullNameMax: 100,
  emailMax: 150,
  stationIdMin: 2,
  stationIdMax: 80,
  stationNameMin: 2,
  stationNameMax: 100,
  cityMax: 80,
  idRegex: /^[a-zA-Z0-9_-]+$/,
} as const;

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  role: UserRole;
  stationId: string;
  stationName: string;
  language: Language;
}

export interface Station {
  id: string;
  name: string;
  district: string;
  city: string;
  has_safe: boolean;
  safe_checked_month: string | null;
}

export interface BankAccount {
  id: string;
  station_id: string;
  account_key: AccountKey;
  bank_name: string;
  account_number: string;
  balance: number;
  pastor_signatory: boolean;
  associate_signatory: boolean;
  cmc_vice_signatory: boolean;
  other_signatory: string;
  joint_three_signatures: boolean;
}

export interface CollectionRecord {
  id: string;
  station_id: string;
  collection_date: string;
  service_type: ServiceType;
  pool_amount: number;
  projet_amount: number;
  shiloh_amount: number;
  total_counted: number;
  pool_deposited: number;
  projet_deposited: number;
  shiloh_deposited: number;
  deposit_date: string | null;
  deposit_slip_ref: string;
  counting_sheet_doc_id: string | null;
  notes: string;
  validated: boolean;
}

export interface ExpenseRecord {
  id: string;
  station_id: string;
  expense_date: string;
  category: ExpenseCategory;
  description: string;
  amount: number;
  payment_voucher_doc_id: string | null;
  receipt_doc_id: string | null;
  validated: boolean;
}

export interface SpecialTxRecord {
  id: string;
  station_id: string;
  account_key: SpecialAccountKey;
  transaction_date: string;
  kind: SpecialKind;
  direction: 'in' | 'out';
  description: string;
  amount: number;
  approval_letter_doc_id: string | null;
  account_voucher_doc_id: string | null;
  purpose_proof_doc_id: string | null;
  validated: boolean;
}

export interface ReconciliationRecord {
  id: string;
  station_id: string;
  account_key: AccountKey;
  period_month: string;
  opening_balance: number;
  cash_deposits: number;
  transfers_in: number;
  capitalized_interest: number;
  transfers_out: number;
  withdrawals: number;
  bank_charges: number;
  statement_closing_balance: number;
}

export interface StatementLineRecord {
  id: string;
  station_id: string;
  account_key: AccountKey;
  period_month: string;
  line_date: string;
  label: string;
  debit: number;
  credit: number;
}

export interface StationOfficer {
  id: string;
  station_id: string;
  role_key: OfficerRole;
  full_name: string;
  contact: string;
  detail: string;
}

export interface AssetRecord {
  id: string;
  station_id: string;
  name: string;
  category: string;
  serial_code: string;
  acquisition_date: string | null;
  condition: AssetCondition;
  value_fcfa: number;
  photo_doc_id: string | null;
}

export interface AssetConfirmation {
  id: string;
  station_id: string;
  period_month: string;
  confirmed: boolean;
  confirmed_at: string | null;
}

export interface AuditRemark {
  id: string;
  station_id: string;
  period_month: string | null;
  remark_fr: string;
  remark_en: string;
  severity: RemarkSeverity;
  locked: boolean;
}

export interface DocumentRecord {
  id: string;
  station_id: string;
  file_path: string;
  file_name: string;
  mime_type: string;
  size_bytes: number;
  download_url?: string;
}

export interface AuditTask {
  id: string;
  station_id: string;
  alert_code: string;
  ref_id: string | null;
  title: string;
  status: 'open' | 'in_progress' | 'resolved';
  owner: string;
  due_date: string | null;
  created_at: string;
}

export interface WciAuditData {
  auditTasks: AuditTask[];
  stations: Station[];
  bankAccounts: BankAccount[];
  documents: DocumentRecord[];
  collections: CollectionRecord[];
  expenses: ExpenseRecord[];
  specialTransactions: SpecialTxRecord[];
  reconciliations: ReconciliationRecord[];
  statementLines: StatementLineRecord[];
  stationOfficers: StationOfficer[];
  assets: AssetRecord[];
  assetConfirmations: AssetConfirmation[];
  auditRemarks: AuditRemark[];
}

export type AuditModule =
  | 'governance'
  | 'collections'
  | 'expenses'
  | 'special'
  | 'reconciliation'
  | 'inventory';

export interface AuditAlert {
  code: string;
  module: AuditModule;
  accountKey?: AccountKey;
  why: string;
  fix: string;
  refId?: string;
}

export interface ModuleScore {
  module: AuditModule;
  total: number;
  failed: number;
}

export interface StationAuditResult {
  score: number;
  status: 'green' | 'orange' | 'red';
  alerts: AuditAlert[];
  moduleScores: ModuleScore[];
  accountChecks: Record<AccountKey, { green: boolean; alerts: AuditAlert[] }>;
}
