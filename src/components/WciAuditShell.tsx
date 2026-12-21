import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Building2,
  ClipboardCheck,
  FileSpreadsheet,
  FileText,
  Globe,
  History,
  Landmark,
  ListChecks,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PiggyBank,
  Receipt,
  ShieldAlert,
  Share2,
  Printer,
  Search,
} from 'lucide-react';
import { useAudit } from '../context/AuditContext';
import type { SupabaseClient } from '@supabase/supabase-js';
import { saveLocalData, saveLocalDataAsync, loadLocalDataAsync, mergeAuditData, SCHEMA_VERSION, migrateData, appendAuditLog, loadAuditLog, clearAuditLog, getLastExportAt, setLastExportAt, getLocalStorageUsage, validateAuditData, type AuditLogEntry } from '../services/wciService';
import { idbGet, idbSet } from '../services/idbStore';
import { encryptBackup, decryptBackup, isEncryptedBackup } from '../services/backupCrypto';
import type { UserRole, WciAuditData } from '../types';
import { LangSwitch } from './AuditUi';
import { AuditMemoPage } from './pages/AuditMemoPage';
import { WorkflowPage } from './pages/WorkflowPage';
import { CollectionsPage } from './pages/CollectionsPage';
import { DashboardPage, type PageKey } from './pages/DashboardPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { GovernancePage } from './pages/GovernancePage';
import { InventoryPage } from './pages/InventoryPage';
import { NationalAuditPage } from './pages/NationalAuditPage';
import { ReconciliationPage } from './pages/ReconciliationPage';
import { SpecialAccountsPage } from './pages/SpecialAccountsPage';

interface NavItem {
  key: PageKey;
  icon: ReactNode;
  labelKey: string;
  superOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { key: 'dashboard', icon: <LayoutDashboard size={17} />, labelKey: 'dashboard' },
  { key: 'governance', icon: <Landmark size={17} />, labelKey: 'governance' },
  { key: 'collections', icon: <PiggyBank size={17} />, labelKey: 'collections' },
  { key: 'expenses', icon: <Receipt size={17} />, labelKey: 'expenses' },
  { key: 'special', icon: <FileSpreadsheet size={17} />, labelKey: 'specialAccounts' },
  { key: 'reconciliation', icon: <ClipboardCheck size={17} />, labelKey: 'reconciliation' },
  { key: 'inventory', icon: <Package size={17} />, labelKey: 'inventory' },
  { key: 'national', icon: <Globe size={17} />, labelKey: 'nationalDashboard', superOnly: true },
  { key: 'memo', icon: <FileText size={17} />, labelKey: 'auditMemo' },
  { key: 'workflow', icon: <ListChecks size={17} />, labelKey: 'workflow' },
];

const ROLE_OPTIONS: { key: UserRole; label: (isFr: boolean) => string }[] = [
  {
    key: 'data_entry',
    label: (isFr) => (isFr ? 'Saisie (Trésorier / FMC)' : 'Data Entry (Treasurer / FMC)'),
  },
  {
    key: 'station_admin',
    label: (isFr) => (isFr ? 'Admin Station (Pasteur)' : 'Station Admin (Pastor)'),
  },
  {
    key: 'super_admin',
    label: (isFr) => (isFr ? 'Auditeur National' : 'National Auditor'),
  },
];

const SUPABASE_BACKUP_FILE = 'wci-audit-backup.json';

function generateSupabaseFolder(): string {
  const bytes = new Uint8Array(16);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  }
  return 'wci-' + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function sanitizeSupabaseFolder(value: string): string {
  return value.trim().replace(/[^A-Za-z0-9_-]/g, '');
}

// The folder name is a secret: the storage rules allow one exact file path.
function loadSupabaseFolder(): string {
  try {
    const saved = sanitizeSupabaseFolder(localStorage.getItem('wci_supabase_path') || '');
    if (saved) return saved;
    const generated = generateSupabaseFolder();
    localStorage.setItem('wci_supabase_path', generated);
    return generated;
  } catch {
    return generateSupabaseFolder();
  }
}

export function WciAuditShell() {
  const {
    lang,
    setLang,
    t,
    session,
    signOut,
    data,
    loadingData,
    loadError,
    saveError,
    setSaveError,
    clearSaveError,
    reloadLiveData,
    activeStation,
    setActiveStationId,
    setDemoRole,
    addCollection,
    addExpense,
    addAsset,
    undo,
    redo,
    canUndo,
    canRedo,
  } = useAudit();
  const [page, setPage] = useState<PageKey>('dashboard');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [storagePct, setStoragePct] = useState<number | null>(null);
  const [lastExportAt, setLastExportState] = useState<string | null>(getLastExportAt());
  const [showAuditLog, setShowAuditLog] = useState(false);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(loadAuditLog());
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showShare, setShowShare] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [backupDir, setBackupDir] = useState<any>(null);
  const [showCloud, setShowCloud] = useState(false);
  const [cloudUrl, setCloudUrl] = useState<string>(() => localStorage.getItem('wci_cloud_url') || '');
  const [cloudToken, setCloudToken] = useState<string>(() => localStorage.getItem('wci_cloud_token') || '');
  const [cloudProvider, setCloudProvider] = useState<'encrypted' | 'folder' | 'generic' | 'supabase'>(() => (localStorage.getItem('wci_cloud_provider') === 'generic' ? 'generic' : 'encrypted'));
  const [backupPassphrase, setBackupPassphrase] = useState('');
  const [supabaseUrl, setSupabaseUrl] = useState<string>(() => localStorage.getItem('wci_supabase_url') || '');
  const [supabaseKey, setSupabaseKey] = useState<string>(() => localStorage.getItem('wci_supabase_key') || '');
  const [supabaseBucket, setSupabaseBucket] = useState<string>(() => localStorage.getItem('wci_supabase_bucket') || 'wci-backups');
  const [supabaseFolder, setSupabaseFolder] = useState<string>(() => loadSupabaseFolder());
  const backupDataRef = useRef<WciAuditData | null>(null);
  backupDataRef.current = data;

  useEffect(() => {
    document.getElementById('main-content')?.focus();
  }, [page]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setShowAuditLog(false);
      setShowShare(false);
      setShowSearch(false);
      setShowCloud(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    idbGet<any>('backup_dir_handle').then((h) => {
      if (h) setBackupDir(h);
    });
  }, []);

  useEffect(() => {
    const { pct } = getLocalStorageUsage();
    setStoragePct(pct);
  }, [data]);

  const role = session.profile.role;
  const isSuperAdmin = role === 'super_admin';
  const nav = NAV_ITEMS.filter((item) => !item.superOnly || isSuperAdmin);

  const navigate = (nextPage: PageKey) => {
    if (nextPage === 'national' && !isSuperAdmin) return;
    setPage(nextPage);
    setDrawerOpen(false);
  };

  const handleDemoRoleSwitch = (nextRole: UserRole) => {
    setDemoRole(nextRole);
    if (nextRole !== 'super_admin' && page === 'national') {
      setPage('dashboard');
    }
  };

  const handleExportData = () => {
    const payload = JSON.stringify({ schemaVersion: SCHEMA_VERSION, data }, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wci-audit-data-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    const now = new Date().toISOString();
    setLastExportAt(now);
    setLastExportState(now);
    appendAuditLog('export', lang === 'fr' ? 'Export des données' : 'Data export');
    setAuditLog(loadAuditLog());
  };

  const handleResetData = () => {
    if (!window.confirm(
      lang === 'fr'
        ? 'Réinitialiser toutes les données locales ? Cette action est irréversible.'
        : 'Reset all local data? This action cannot be undone.',
    )) {
      return;
    }
    try {
      localStorage.removeItem('wci_data');
      appendAuditLog('reset', lang === 'fr' ? 'Réinitialisation des données' : 'Data reset');
    } catch {
      // ignore
    }
    window.location.reload();
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const csvInputRef = useRef<HTMLInputElement>(null);
  const xlsxInputRef = useRef<HTMLInputElement>(null);
  const encryptedFileInputRef = useRef<HTMLInputElement>(null);

  const handleImportData = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      let parsed: any;
      try {
        parsed = JSON.parse(String(reader.result));
      } catch {
        window.alert(
          lang === 'fr' ? 'Fichier invalide : JSON illisible.' : 'Invalid file: unreadable JSON.',
        );
        return;
      }
      // Unwrap schema-versioned export (legacy raw data also accepted)
      let payload = parsed;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.data) {
        if (parsed.schemaVersion !== SCHEMA_VERSION) {
          window.alert(
            lang === 'fr'
              ? `Version de schéma non supportée (${parsed.schemaVersion}). Attendu : ${SCHEMA_VERSION}.`
              : `Unsupported schema version (${parsed.schemaVersion}). Expected: ${SCHEMA_VERSION}.`,
          );
          return;
        }
        payload = parsed.data;
      }
      parsed = payload;
      parsed = migrateData(parsed);
      // Validate shape before saving
      const ok = validateAuditData(parsed);
      if (!ok) {
        window.alert(
          lang === 'fr'
            ? 'Fichier invalide : structure de données incorrecte.'
            : 'Invalid file: incorrect data structure.',
        );
        return;
      }
      const doSave = (payload: any) => {
        saveLocalDataAsync(payload).then((saved) => {
          if (saved) {
            appendAuditLog('import', lang === 'fr' ? 'Import de données' : 'Data import');
            window.location.reload();
          } else {
            setSaveError(
              lang === 'fr'
                ? 'Espace de stockage local insuffisant : import impossible.'
                : 'Local storage full: import failed.',
            );
          }
        });
      };
      const merge = window.confirm(
        lang === 'fr'
          ? 'Fusionner avec les données existantes ? (OK = fusionner, Annuler = remplacer)'
          : 'Merge with existing data? (OK = merge, Cancel = replace)',
      );
      if (merge) {
        loadLocalDataAsync().then((existing) => {
          doSave(mergeAuditData(existing || {}, parsed));
        });
      } else {
        doSave(parsed);
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const parseCsv = (text: string): string[][] => {
    const rows: string[][] = [];
    let row: string[] = [];
    let field = '';
    let inQuotes = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (inQuotes) {
        if (ch === '"' && text[i + 1] === '"') { field += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else field += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',') { row.push(field); field = ''; }
        else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
        else if (ch === '\r') { /* skip */ }
        else field += ch;
      }
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows.filter((r) => r.some((c) => c.trim() !== ''));
  };

  const processImportedRows = (rows: string[][]) => {
    if (!rows || rows.length < 2) {
      window.alert(lang === 'fr' ? 'Fichier vide ou invalide.' : 'Empty or invalid file.');
      return;
    }
    const header = rows[0].map((h) => String(h ?? '').trim().toLowerCase());
    const idx = (name: string) => header.indexOf(name);
    const stationId = activeStation?.id;
    if (!stationId) return;
    let count = 0;
    for (let r = 1; r < rows.length; r++) {
      const cells = rows[r].map((c) => String(c ?? ''));
      if (cells.every((c) => c.trim() === '')) continue;
      const get = (name: string) => {
        const i = idx(name);
        return i >= 0 ? (cells[i] || '').trim() : '';
      };
      const isCollection = header.includes('collection_date') || header.includes('service_type');
      if (isCollection) {
        const serviceType = (get('service_type') || 'sunday') as any;
        addCollection({
          collection_date: get('collection_date') || new Date().toISOString().slice(0, 10),
          service_type: serviceType,
          pool_amount: Number(get('pool_amount')) || 0,
          projet_amount: Number(get('projet_amount')) || 0,
          shiloh_amount: Number(get('shiloh_amount')) || 0,
          total_counted: Number(get('total_counted')) || (Number(get('pool_amount')) || 0) + (Number(get('projet_amount')) || 0) + (Number(get('shiloh_amount')) || 0),
          pool_deposited: Number(get('pool_deposited')) || 0,
          projet_deposited: Number(get('projet_deposited')) || 0,
          shiloh_deposited: Number(get('shiloh_deposited')) || 0,
          deposit_date: get('deposit_date') || null,
          deposit_slip_ref: get('deposit_slip_ref'),
          counting_sheet_doc_id: null,
          notes: get('notes'),
          validated: get('validated') === 'true' || get('validated') === '1',
        });
        count++;
      } else if (header.includes('expense_date') || header.includes('category')) {
        addExpense({
          expense_date: get('expense_date') || new Date().toISOString().slice(0, 10),
          category: (get('category') || 'supplies') as any,
          description: get('description'),
          amount: Number(get('amount')) || 0,
          payment_voucher_doc_id: null,
          receipt_doc_id: null,
          validated: get('validated') === 'true' || get('validated') === '1',
        });
        count++;
      } else if (header.includes('name') && header.includes('value_fcfa')) {
        addAsset({
          name: get('name'),
          category: get('category') || 'equipment',
          serial_code: get('serial_code'),
          acquisition_date: get('acquisition_date') || null,
          condition: (get('condition') || 'good') as any,
          value_fcfa: Number(get('value_fcfa')) || 0,
          photo_doc_id: null,
        });
        count++;
      }
    }
    window.alert(
      lang === 'fr' ? `${count} ligne(s) importée(s).` : `${count} row(s) imported.`,
    );
  };

  const handleImportCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const rows = parseCsv(String(reader.result));
      processImportedRows(rows);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportExcel = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const XLSX = await import('xlsx');
        const wb = XLSX.read(reader.result, { type: 'array' });
        const sheet = wb.Sheets[wb.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false }) as string[][];
        processImportedRows(rows);
      } catch {
        window.alert(lang === 'fr' ? 'Fichier Excel invalide.' : 'Invalid Excel file.');
      }
    };
    reader.readAsArrayBuffer(file);
    e.target.value = '';
  };

  const handleDownloadCsvTemplate = () => {
    const csv = 'collection_date,service_type,pool_amount,projet_amount,shiloh_amount,pool_deposited,projet_deposited,shiloh_deposited,deposit_date,deposit_slip_ref,notes,validated\n2026-01-05,sunday,340000,85000,0,340000,85000,0,2026-01-06,ECO-VS-001,,false\n';
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'wci-collections-template.csv';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const writeBackup = async (dir: any): Promise<boolean> => {
    if (!dir) return false;
    try {
      const perm = await dir.requestPermission?.({ mode: 'readwrite' });
      if (perm && perm !== 'granted') return false;
      const fh = await dir.getFileHandle('wci-audit-backup.json', { create: true });
      const w = await fh.createWritable();
      await w.write(JSON.stringify({ schemaVersion: SCHEMA_VERSION, data: backupDataRef.current }, null, 2));
      await w.close();
      return true;
    } catch (err) {
      console.error('Backup write failed:', err);
      return false;
    }
  };

  const handlePickBackupDir = async () => {
    if (typeof (window as any).showDirectoryPicker !== 'function') {
      window.alert(lang === 'fr'
        ? 'Ce navigateur ne permet pas de choisir un dossier. Utilisez Chrome ou Edge, ou exportez le fichier JSON.'
        : 'This browser cannot choose a folder. Use Chrome or Edge, or export the JSON file.');
      return;
    }
    try {
      const dir = await (window as any).showDirectoryPicker();
      setBackupDir(dir);
      await idbSet('backup_dir_handle', dir);
      const ok = await writeBackup(dir);
      window.alert(ok
        ? (lang === 'fr' ? 'Dossier de sauvegarde configuré.' : 'Backup folder configured.')
        : (lang === 'fr' ? 'Impossible d\'écrire dans ce dossier.' : 'Cannot write to this folder.'));
    } catch {
      // user cancelled
    }
  };

  const handleEncryptedExport = async () => {
    if (backupPassphrase.length < 8) {
      window.alert(lang === 'fr' ? 'Utilisez une phrase secrète d\'au moins 8 caractères.' : 'Use a passphrase of at least 8 characters.');
      return;
    }
    try {
      const payload = { schemaVersion: SCHEMA_VERSION, data: backupDataRef.current ?? data, exportedAt: new Date().toISOString() };
      const envelope = await encryptBackup(payload, backupPassphrase);
      const blob = new Blob([JSON.stringify(envelope)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `wci-audit-backup-${new Date().toISOString().slice(0, 10)}.wci.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      appendAuditLog('export', lang === 'fr' ? 'Sauvegarde chiffrée' : 'Encrypted backup');
      setAuditLog(loadAuditLog());
      window.alert(lang === 'fr' ? 'Sauvegarde chiffrée téléchargée.' : 'Encrypted backup downloaded.');
    } catch {
      window.alert(lang === 'fr' ? 'Échec de la sauvegarde chiffrée.' : 'Encrypted backup failed.');
    }
  };

  const handleEncryptedFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!backupPassphrase) {
      window.alert(lang === 'fr' ? 'Entrez la phrase secrète d\'abord.' : 'Enter the passphrase first.');
      return;
    }
    try {
      const parsed = JSON.parse(await file.text());
      if (!isEncryptedBackup(parsed)) {
        window.alert(lang === 'fr' ? 'Ce fichier n\'est pas une sauvegarde chiffrée.' : 'This file is not an encrypted backup.');
        return;
      }
      let decrypted: any;
      try {
        decrypted = await decryptBackup(parsed, backupPassphrase);
      } catch {
        window.alert(lang === 'fr' ? 'Phrase secrète incorrecte ou fichier modifié.' : 'Wrong passphrase or changed file.');
        return;
      }
      const payload = decrypted && typeof decrypted === 'object' && decrypted.data ? decrypted.data : decrypted;
      const migrated = migrateData(payload);
      if (!validateAuditData(migrated)) {
        window.alert(lang === 'fr' ? 'Données invalides dans le fichier.' : 'Invalid data in the file.');
        return;
      }
      if (!window.confirm(lang === 'fr' ? 'Restaurer les données depuis ce fichier chiffré ?' : 'Restore data from this encrypted file?')) return;
      const merge = window.confirm(lang === 'fr' ? 'Fusionner avec les données existantes ? (OK = fusionner, Annuler = remplacer)' : 'Merge with existing data? (OK = merge, Cancel = replace)');
      if (merge) {
        const existing = await loadLocalDataAsync();
        await saveLocalDataAsync(mergeAuditData(existing || {}, migrated));
      } else {
        await saveLocalDataAsync(migrated);
      }
      appendAuditLog('import', lang === 'fr' ? 'Restauration chiffrée' : 'Encrypted restore');
      window.location.reload();
    } catch {
      window.alert(lang === 'fr' ? 'Échec de la restauration chiffrée.' : 'Encrypted restore failed.');
    }
  };

  const persistSupabaseFolder = (value: string) => {
    const folder = sanitizeSupabaseFolder(value);
    if (!folder) return '';
    try {
      localStorage.setItem('wci_supabase_path', folder);
    } catch {
      // ignore
    }
    return folder;
  };

  const supabaseBackupPath = () => {
    const folder = persistSupabaseFolder(supabaseFolder);
    if (!folder) {
      window.alert(lang === 'fr' ? 'Renseignez le dossier privé.' : 'Enter the private folder.');
      return '';
    }
    return `${folder}/${SUPABASE_BACKUP_FILE}`;
  };

  const getSupabase = async (): Promise<SupabaseClient | null> => {
    if (!supabaseUrl || !supabaseKey) return null;
    try {
      const { createClient } = await import('@supabase/supabase-js');
      return createClient(supabaseUrl, supabaseKey);
    } catch {
      return null;
    }
  };

  const saveCloudConfig = () => {
    localStorage.setItem('wci_cloud_provider', cloudProvider);
    if (cloudProvider === 'supabase') {
      const folder = sanitizeSupabaseFolder(supabaseFolder) || generateSupabaseFolder();
      setSupabaseFolder(folder);
      localStorage.setItem('wci_supabase_url', supabaseUrl);
      localStorage.setItem('wci_supabase_key', supabaseKey);
      localStorage.setItem('wci_supabase_bucket', supabaseBucket);
      localStorage.setItem('wci_supabase_path', folder);
    } else {
      localStorage.setItem('wci_cloud_url', cloudUrl);
      localStorage.setItem('wci_cloud_token', cloudToken);
    }
    window.alert(lang === 'fr' ? 'Configuration cloud enregistrée.' : 'Cloud configuration saved.');
  };

  const handleCloudBackup = async () => {
    const payload = { schemaVersion: SCHEMA_VERSION, data: backupDataRef.current, exportedAt: new Date().toISOString() };
    try {
      if (cloudProvider === 'folder') {
        if (!backupDir) {
          window.alert(lang === 'fr' ? 'Choisissez un dossier de sauvegarde d\'abord.' : 'Choose a backup folder first.');
          return;
        }
        const ok = await writeBackup(backupDir);
        if (!ok) throw new Error('write failed');
      } else if (cloudProvider === 'supabase') {
        const sb = await getSupabase();
        if (!sb) {
          window.alert(lang === 'fr' ? 'Configurez Supabase d\'abord.' : 'Configure Supabase first.');
          return;
        }
        const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
        const path = supabaseBackupPath();
        if (!path) return;
        const { error } = await sb.storage.from(supabaseBucket).upload(path, blob, { upsert: true, contentType: 'application/json' });
        if (error) throw error;
      } else {
        if (!cloudUrl) {
          window.alert(lang === 'fr' ? 'Configurez une URL cloud d\'abord.' : 'Configure a cloud URL first.');
          return;
        }
        const res = await fetch(cloudUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...(cloudToken ? { Authorization: `Bearer ${cloudToken}` } : {}) },
          body: JSON.stringify(payload),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      }
      appendAuditLog('cloud-backup', lang === 'fr' ? 'Sauvegarde cloud' : 'Cloud backup');
      setAuditLog(loadAuditLog());
      window.alert(lang === 'fr' ? 'Sauvegarde cloud réussie.' : 'Cloud backup successful.');
    } catch {
      window.alert(lang === 'fr' ? 'Échec de la sauvegarde cloud.' : 'Cloud backup failed.');
    }
  };

  const handleCloudRestore = async () => {
    if (!window.confirm(lang === 'fr' ? 'Restaurer les données depuis le cloud ?' : 'Restore data from cloud?')) return;
    try {
      let parsed: any;
      if (cloudProvider === 'folder') {
        if (!backupDir) {
          window.alert(lang === 'fr' ? 'Choisissez un dossier de sauvegarde d\'abord.' : 'Choose a backup folder first.');
          return;
        }
        const perm = await backupDir.requestPermission?.({ mode: 'read' });
        if (perm && perm !== 'granted') throw new Error('permission');
        const fh = await backupDir.getFileHandle('wci-audit-backup.json');
        const file = await fh.getFile();
        parsed = JSON.parse(await file.text());
      } else if (cloudProvider === 'supabase') {
        const sb = await getSupabase();
        if (!sb) {
          window.alert(lang === 'fr' ? 'Configurez Supabase d\'abord.' : 'Configure Supabase first.');
          return;
        }
        const backupPath = supabaseBackupPath();
        if (!backupPath) return;
        const { data, error } = await sb.storage.from(supabaseBucket).download(backupPath);
        if (error || !data) throw error || new Error('no data');
        parsed = JSON.parse(await data.text());
      } else {
        if (!cloudUrl) {
          window.alert(lang === 'fr' ? 'Configurez une URL cloud d\'abord.' : 'Configure a cloud URL first.');
          return;
        }
        const res = await fetch(cloudUrl, { headers: { ...(cloudToken ? { Authorization: `Bearer ${cloudToken}` } : {}) } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        parsed = await res.json();
      }
      const payload = parsed && typeof parsed === 'object' && parsed.data ? parsed.data : parsed;
      const migrated = migrateData(payload);
      if (!validateAuditData(migrated)) throw new Error('invalid');
      const merge = window.confirm(
        lang === 'fr'
          ? 'Fusionner avec les données existantes ? (OK = fusionner, Annuler = remplacer)'
          : 'Merge with existing data? (OK = merge, Cancel = replace)',
      );
      if (merge) {
        const existing = await loadLocalDataAsync();
        await saveLocalDataAsync(mergeAuditData(existing || {}, migrated));
      } else {
        await saveLocalDataAsync(migrated);
      }
      appendAuditLog('cloud-restore', lang === 'fr' ? 'Restauration cloud' : 'Cloud restore');
      window.location.reload();
    } catch {
      window.alert(lang === 'fr' ? 'Échec de la restauration cloud.' : 'Cloud restore failed.');
    }
  };

  // Auto-backup every 5 minutes if a directory is configured
  useEffect(() => {
    if (!backupDir) return;
    const id = window.setInterval(() => { void writeBackup(backupDir); }, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [backupDir]);

  // Auto cloud backup every 5 minutes for a configured HTTP endpoint
  useEffect(() => {
    if (cloudProvider !== 'generic' || !cloudUrl) return;
    const id = window.setInterval(() => { void handleCloudBackup(); }, 5 * 60 * 1000);
    return () => window.clearInterval(id);
  }, [cloudProvider, cloudUrl, cloudToken]);

  const handlePrintReport = () => {
    const stationName = activeStation?.name || 'Station';
    const remarks = data.auditRemarks.filter((r) => r.station_id === activeStation?.id);
    const html = `<!doctype html><html><head><meta charset="utf-8"><title>Rapport d'audit</title>
    <style>body{font-family:Arial,sans-serif;padding:24px;color:#111}h1{font-size:20px}h2{font-size:16px;margin-top:16px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #ddd;padding:6px;font-size:12px} .muted{color:#666;font-size:12px}</style></head><body>
    <h1>Rapport d'audit — ${stationName}</h1>
    <p class="muted">Généré le ${new Date().toLocaleString()}</p>
    <h2>Observations d'audit (${remarks.length})</h2>
    <table><thead><tr><th>Période</th><th>Observation</th><th>Sévérité</th></tr></thead><tbody>
    ${remarks.map((r) => `<tr><td>${r.period_month || ''}</td><td>${lang === 'fr' ? r.remark_fr : r.remark_en}</td><td>${r.severity || ''}</td></tr>`).join('')}
    </tbody></table>
    <h2>Résumé</h2>
    <p>Stations: ${data.stations.length} · Collections: ${data.collections.length} · Dépenses: ${data.expenses.length} · Biens: ${data.assets.length}</p>
    </body></html>`;
    const w = window.open('', '_blank');
    if (!w) return;
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
    appendAuditLog('print', lang === 'fr' ? 'Impression du rapport' : 'Report printed');
    setAuditLog(loadAuditLog());
  };

  const handleShareLink = async () => {
    try {
      const payload = JSON.stringify({ schemaVersion: SCHEMA_VERSION, data });
      const compressed = await (async () => {
        if (typeof CompressionStream === 'undefined') return payload;
        const cs = new CompressionStream('gzip');
        const writer = cs.writable.getWriter();
        writer.write(new TextEncoder().encode(payload));
        writer.close();
        const buf = await new Response(cs.readable).arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = '';
        for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
        return btoa(bin);
      })();
      const url = `${window.location.origin}${window.location.pathname}#share=${encodeURIComponent(compressed)}`;
      setShareUrl(url);
      setShowShare(true);
      try {
        await navigator.clipboard.writeText(url);
      } catch {
        // ignore
      }
      appendAuditLog('share', lang === 'fr' ? 'Lien de partage créé' : 'Share link created');
      setAuditLog(loadAuditLog());
    } catch {
      window.alert(lang === 'fr' ? 'Impossible de créer le lien.' : 'Could not create link.');
    }
  };

  // Handle incoming share link on mount
  useEffect(() => {
    const hash = window.location.hash || '';
    const m = hash.match(/#share=(.+)$/);
    if (!m) return;
    (async () => {
      try {
        let text = decodeURIComponent(m[1]);
        if (typeof DecompressionStream !== 'undefined' && !text.startsWith('{')) {
          const bin = atob(text);
          const bytes = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
          const ds = new DecompressionStream('gzip');
          const writer = ds.writable.getWriter();
          writer.write(bytes);
          writer.close();
          text = await new Response(ds.readable).text();
        }
        const parsed = JSON.parse(text);
        // Schema-version validation
        if (
          parsed && typeof parsed === 'object' && !Array.isArray(parsed) &&
          parsed.schemaVersion !== undefined && parsed.schemaVersion !== SCHEMA_VERSION
        ) {
          window.alert(
            lang === 'fr'
              ? `Version de schéma non supportée (${parsed.schemaVersion}). Attendu : ${SCHEMA_VERSION}.`
              : `Unsupported schema version (${parsed.schemaVersion}). Expected: ${SCHEMA_VERSION}.`,
          );
          window.location.hash = '';
          return;
        }
        const payload =
          parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed.data
            ? parsed.data
            : parsed;
        const migrated = migrateData(payload);
        if (!validateAuditData(migrated)) {
          window.alert(
            lang === 'fr'
              ? 'Lien partagé invalide : structure de données incorrecte.'
              : 'Invalid shared link: incorrect data structure.',
          );
          window.location.hash = '';
          return;
        }
        if (window.confirm(lang === 'fr' ? 'Importer les données partagées ?' : 'Import shared data?')) {
          saveLocalDataAsync(migrated).then((ok) => {
            if (ok) {
              appendAuditLog('import-shared', lang === 'fr' ? 'Import via lien partagé' : 'Import via shared link');
              window.location.hash = '';
              window.location.reload();
            } else {
              setSaveError(
                lang === 'fr'
                  ? 'Espace de stockage local insuffisant : import impossible.'
                  : 'Local storage full: import failed.',
              );
            }
          });
        } else {
          window.location.hash = '';
        }
      } catch (err) {
        console.error('Share link import failed:', err);
        window.alert(
          lang === 'fr' ? 'Impossible d’importer le lien partagé.' : 'Could not import shared link.',
        );
        window.location.hash = '';
      }
    })();
  }, []);

  return (
    <div className="min-h-screen bg-slate-100 overflow-x-hidden">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:px-3 focus:py-2 focus:bg-slate-900 focus:text-white focus:rounded-lg focus:text-sm focus:font-semibold"
      >
        Skip to content
      </a>
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200 print:hidden">
        <div className="flex items-center gap-3 px-4 h-14">
          <button
            type="button"
            className="lg:hidden p-2 rounded-lg hover:bg-slate-100 text-slate-600"
            onClick={() => setDrawerOpen((prev) => !prev)}
            aria-label="Menu"
          >
            <Menu size={20} />
          </button>

          <div className="flex items-center gap-2 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center shrink-0">
              <ShieldAlert size={17} className="text-green-400" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-slate-900 leading-tight truncate">
                {t('appName')}
              </p>
              <p className="text-[10px] text-slate-500 leading-tight truncate hidden sm:block">
                {t('appSub')}
              </p>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3 min-w-0 overflow-hidden">
            {isSuperAdmin && data.stations.length > 1 ? (
              <div className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-700">
                <Building2 size={14} className="text-slate-400 shrink-0" />
                <select
                  aria-label={t('station')}
                  value={activeStation?.id ?? ''}
                  onChange={(e) => setActiveStationId(e.target.value)}
                  className="bg-transparent focus:outline-none text-xs font-semibold text-slate-700"
                >
                  {data.stations.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              activeStation && (
                <span className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-slate-100 border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">
                  <Building2 size={14} className="text-slate-400" />
                  {activeStation.name}
                </span>
              )
            )}

            {session.mode === 'demo' && (
              <select
                value={role}
                onChange={(e) => handleDemoRoleSwitch(e.target.value as UserRole)}
                className="hidden md:block rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700 focus:outline-none"
              >
                {ROLE_OPTIONS.map((opt) => (
                  <option key={opt.key} value={opt.key}>
                    {opt.label(lang === 'fr')}
                  </option>
                ))}
              </select>
            )}

            <LangSwitch lang={lang} setLang={setLang} />

            {session.mode === 'demo' && (
              <span className="hidden md:inline-flex items-center rounded-full bg-amber-100 text-amber-800 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide">
                {t('demoMode')}
              </span>
            )}

            <button
              type="button"
              onClick={signOut}
              title={t('logout')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-slate-900 whitespace-nowrap"
            >
              <LogOut size={15} />
              <span className="hidden sm:inline">{t('logout')}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="flex">
        <aside
          className={`fixed lg:sticky top-14 z-30 h-[calc(100vh-3.5rem)] w-60 max-w-[85vw] bg-white border-r border-slate-200 overflow-y-auto overflow-x-hidden transition-transform lg:translate-x-0 print:hidden ${
            drawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <nav className="p-3 space-y-0.5">
            {nav.map((item) => (
              <button
                key={item.key}
                type="button"
                aria-current={page === item.key ? 'page' : undefined}
                onClick={() => navigate(item.key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                  page === item.key
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {item.icon}
                {t(item.labelKey)}
              </button>
            ))}
          </nav>

          <div className="mx-3 mb-4 rounded-lg bg-slate-50 border border-slate-200 p-3 space-y-2.5">
            {isSuperAdmin && data.stations.length > 1 && (
              <div className="sm:hidden space-y-1">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  {t('station')}
                </p>
                <select
                  aria-label={t('station')}
                  value={activeStation?.id ?? ''}
                  onChange={(e) => setActiveStationId(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700"
                >
                  {data.stations.map((st) => (
                    <option key={st.id} value={st.id}>
                      {st.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {session.mode === 'demo' && (
              <div className="md:hidden space-y-1">
                <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                  {t('demoMode')}
                </p>
                <select
                  value={role}
                  onChange={(e) => handleDemoRoleSwitch(e.target.value as UserRole)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-medium text-slate-700"
                >
                  {ROLE_OPTIONS.map((opt) => (
                    <option key={opt.key} value={opt.key}>
                      {opt.label(lang === 'fr')}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                {t('role')}
              </p>
              <p className="text-xs font-medium text-slate-800">
                {ROLE_OPTIONS.find((r) => r.key === role)?.label(lang === 'fr')}
              </p>
              {session.mode === 'live' && session.profile.fullName && (
                <p className="text-[11px] text-slate-500 truncate">{session.profile.fullName}</p>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                {lang === 'fr' ? 'Station' : 'Station'}
              </p>
              <select
                aria-label="Station"
                value={activeStation?.id ?? ''}
                onChange={(e) => setActiveStationId(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs font-semibold text-slate-700"
              >
                {data.stations.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 border-t border-slate-200 pt-3">
              {storagePct !== null && storagePct >= 80 && (
                <p className="text-[11px] text-amber-700 font-medium">
                  {lang === 'fr'
                    ? `Stockage local à ${storagePct} % : exportez vos données pour éviter une perte.`
                    : `Local storage at ${storagePct} %: export your data to avoid loss.`}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleExportData}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  {lang === 'fr' ? 'Exporter' : 'Export'}
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  {lang === 'fr' ? 'Importer' : 'Import'}
                </button>
                <button
                  type="button"
                  onClick={handleResetData}
                  className="flex-1 rounded-lg border border-red-200 bg-white px-2 py-1.5 text-[11px] font-medium text-red-700 hover:bg-red-50"
                >
                  {lang === 'fr' ? 'Réinitialiser' : 'Reset'}
                </button>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                className="hidden"
                onChange={handleImportData}
              />
              <input
                ref={csvInputRef}
                type="file"
                accept="text/csv"
                className="hidden"
                onChange={handleImportCsv}
              />
              <input
                ref={xlsxInputRef}
                type="file"
                accept="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel"
                className="hidden"
                onChange={handleImportExcel}
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => csvInputRef.current?.click()}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  {lang === 'fr' ? 'CSV' : 'CSV'}
                </button>
                <button
                  type="button"
                  onClick={() => xlsxInputRef.current?.click()}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  {lang === 'fr' ? 'Excel' : 'Excel'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadCsvTemplate}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
                >
                  {lang === 'fr' ? 'Modèle' : 'Template'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handlePrintReport}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"
                >
                  <Printer size={12} /> {lang === 'fr' ? 'Rapport' : 'Report'}
                </button>
                <button
                  type="button"
                  onClick={handleShareLink}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"
                >
                  <Share2 size={12} /> {lang === 'fr' ? 'Partager' : 'Share'}
                </button>
                <button
                  type="button"
                  onClick={handlePickBackupDir}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"
                >
                  {lang === 'fr' ? 'Sauvegarde' : 'Backup'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowCloud(true)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"
                >
                  {lang === 'fr' ? 'Cloud' : 'Cloud'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={undo}
                  disabled={!canUndo}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {lang === 'fr' ? 'Annuler' : 'Undo'}
                </button>
                <button
                  type="button"
                  onClick={redo}
                  disabled={!canRedo}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  {lang === 'fr' ? 'Rétablir' : 'Redo'}
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => { setAuditLog(loadAuditLog()); setShowAuditLog(true); }}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"
                >
                  <History size={12} /> {lang === 'fr' ? 'Historique' : 'History'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowSearch(true)}
                  className="flex-1 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-[11px] font-medium text-slate-700 hover:bg-slate-50 flex items-center justify-center gap-1"
                >
                  <Search size={12} /> {lang === 'fr' ? 'Rechercher' : 'Search'}
                </button>
              </div>
            </div>
          </div>
        </aside>

        {drawerOpen && (
          <div
            className="fixed inset-0 top-14 bg-slate-900/30 z-20 lg:hidden"
            onClick={() => setDrawerOpen(false)}
          />
        )}

        <main id="main-content" tabIndex={-1} className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 outline-none">
          {saveError && (
            <div className="mb-4 rounded-lg border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 flex items-center justify-between gap-3">
              <span>{saveError}</span>
              <button type="button" onClick={clearSaveError} className="text-red-700 font-semibold hover:underline">
                {lang === 'fr' ? 'Fermer' : 'Close'}
              </button>
            </div>
          )}
          {(() => {
            if (!lastExportAt) return null;
            const days = Math.floor((Date.now() - new Date(lastExportAt).getTime()) / 86400000);
            if (days < 7) return null;
            return (
              <div className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-800 flex items-center justify-between gap-3">
                <span>
                  {lang === 'fr'
                    ? `Dernier export il y a ${days} jours. Exportez vos données pour éviter une perte.`
                    : `Last export ${days} days ago. Export your data to avoid loss.`}
                </span>
                <button type="button" onClick={handleExportData} className="font-semibold hover:underline">
                  {lang === 'fr' ? 'Exporter' : 'Export'}
                </button>
              </div>
            );
          })()}
          {loadingData ? (
            <div className="py-16 text-center text-sm text-slate-500">{t('loading')}</div>
          ) : loadError || !activeStation ? (
            <div className="max-w-lg mx-auto my-12 rounded-xl bg-white border border-red-200 p-6 space-y-4 shadow-sm">
              <div className="flex items-center gap-2 text-red-700 font-semibold text-base">
                <ShieldAlert size={18} />
                <span>
                  {lang === 'fr'
                    ? 'Impossible de charger les données de la station'
                    : 'Unable to load station data'}
                </span>
              </div>
              {loadError && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3 break-words">
                  {loadError}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={reloadLiveData}
                  className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-medium hover:bg-slate-800"
                >
                  {lang === 'fr' ? 'Réessayer' : 'Retry'}
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
                >
                  {t('logout')}
                </button>
              </div>
            </div>
          ) : (
            <>
              {page === 'dashboard' && <DashboardPage setPage={navigate} />}
              {page === 'governance' && <GovernancePage />}
              {page === 'collections' && <CollectionsPage />}
              {page === 'expenses' && <ExpensesPage />}
              {page === 'special' && <SpecialAccountsPage />}
              {page === 'reconciliation' && <ReconciliationPage />}
              {page === 'inventory' && <InventoryPage />}
              {page === 'national' && isSuperAdmin && <NationalAuditPage />}
              {page === 'memo' && <AuditMemoPage />}
              {page === 'workflow' && <WorkflowPage />}
            </>
          )}
        </main>
      </div>

      {showAuditLog && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShowAuditLog(false)} role="dialog" aria-modal="true" aria-labelledby="history-title">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-auto p-4" onClick={(e) => e.stopPropagation()} role="document">
            <div className="flex items-center justify-between mb-3">
              <h2 id="history-title" className="text-base font-semibold">{lang === 'fr' ? 'Historique des actions' : 'Action history'}</h2>
              <button type="button" onClick={() => setShowAuditLog(false)} className="text-slate-500 hover:text-slate-900" aria-label="Close">✕</button>
            </div>
            <button type="button" onClick={() => { clearAuditLog(); setAuditLog([]); }} className="mb-3 text-xs text-red-600 hover:underline">
              {lang === 'fr' ? 'Effacer l\'historique' : 'Clear history'}
            </button>
            {auditLog.length === 0 ? (
              <p className="text-sm text-slate-500">{lang === 'fr' ? 'Aucune entrée.' : 'No entries.'}</p>
            ) : (
              <ul className="space-y-2">
                {auditLog.map((e) => (
                  <li key={e.id} className="text-xs border-b border-slate-100 pb-2">
                    <span className="font-semibold text-slate-700">{e.action}</span>
                    <span className="text-slate-500"> — {new Date(e.timestamp).toLocaleString()}</span>
                    <p className="text-slate-600">{e.detail}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {showShare && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShowShare(false)} role="dialog" aria-modal="true" aria-labelledby="share-title">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h2 id="share-title" className="text-base font-semibold">{lang === 'fr' ? 'Lien de partage' : 'Share link'}</h2>
              <button type="button" onClick={() => setShowShare(false)} className="text-slate-500 hover:text-slate-900" aria-label="Close">✕</button>
            </div>
            <p className="text-xs text-slate-500 mb-2">{lang === 'fr' ? 'Lien copié dans le presse-papiers (si autorisé).' : 'Link copied to clipboard (if allowed).'}</p>
            <textarea readOnly value={shareUrl} className="w-full h-24 text-xs border border-slate-200 rounded-lg p-2" />
          </div>
        </div>
      )}

      {showCloud && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShowCloud(false)} role="dialog" aria-modal="true" aria-labelledby="cloud-title">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h2 id="cloud-title" className="text-base font-semibold">{lang === 'fr' ? 'Sauvegarde cloud' : 'Cloud backup'}</h2>
              <button type="button" onClick={() => setShowCloud(false)} className="text-slate-500 hover:text-slate-900" aria-label="Close">✕</button>
            </div>
            <div className="grid grid-cols-2 gap-2 mb-3">
              <button type="button" onClick={() => setCloudProvider('encrypted')} className={`rounded-lg border px-2 py-1.5 text-xs font-medium ${cloudProvider === 'encrypted' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'}`}>
                {lang === 'fr' ? 'Fichier chiffré' : 'Encrypted file'}
              </button>
              <button type="button" onClick={() => setCloudProvider('folder')} className={`rounded-lg border px-2 py-1.5 text-xs font-medium ${cloudProvider === 'folder' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'}`}>
                {lang === 'fr' ? 'Dossier synchronisé' : 'Synced folder'}
              </button>
              <button type="button" onClick={() => setCloudProvider('generic')} className={`rounded-lg border px-2 py-1.5 text-xs font-medium ${cloudProvider === 'generic' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'}`}>
                {lang === 'fr' ? 'Endpoint HTTP' : 'HTTP endpoint'}
              </button>
              <button type="button" onClick={() => setCloudProvider('supabase')} className={`rounded-lg border px-2 py-1.5 text-xs font-medium ${cloudProvider === 'supabase' ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-200'}`}>
                Supabase Storage
              </button>
            </div>
            {cloudProvider === 'encrypted' ? (
              <>
                <label className="block text-xs font-medium text-slate-700 mb-1">{lang === 'fr' ? 'Phrase secrète' : 'Passphrase'}</label>
                <input
                  type="password"
                  aria-label="Backup passphrase"
                  value={backupPassphrase}
                  onChange={(e) => setBackupPassphrase(e.target.value)}
                  placeholder={lang === 'fr' ? 'Au moins 8 caractères' : 'At least 8 characters'}
                  autoComplete="new-password"
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-2"
                />
                <p className="text-[11px] text-slate-500 mb-3">
                  {lang === 'fr'
                    ? 'La phrase secrète n\'est pas enregistrée. Sans elle, le fichier ne peut pas être restauré.'
                    : 'The passphrase is not saved. Without it, the file cannot be restored.'}
                </p>
                <div className="flex flex-wrap gap-2 mb-1">
                  <button type="button" onClick={() => { void handleEncryptedExport(); }} className="flex-1 min-w-[140px] rounded-lg bg-slate-900 text-white px-2 py-2 text-sm font-medium hover:bg-slate-800">
                    {lang === 'fr' ? 'Télécharger la sauvegarde chiffrée' : 'Download encrypted backup'}
                  </button>
                  <button type="button" onClick={() => encryptedFileInputRef.current?.click()} className="flex-1 min-w-[140px] rounded-lg border border-slate-200 px-2 py-2 text-sm font-medium hover:bg-slate-50">
                    {lang === 'fr' ? 'Restaurer un fichier chiffré' : 'Restore encrypted file'}
                  </button>
                </div>
                <input
                  ref={encryptedFileInputRef}
                  type="file"
                  accept=".json,.wci.json,application/json"
                  className="hidden"
                  aria-label="Encrypted backup file"
                  onChange={(e) => { void handleEncryptedFile(e); }}
                />
              </>
            ) : cloudProvider === 'folder' ? (
              <>
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 mb-3">
                  <p className="text-xs font-medium text-slate-800 mb-1">
                    {backupDir
                      ? (lang === 'fr' ? `Dossier actif : ${backupDir.name || 'dossier'}` : `Active folder: ${backupDir.name || 'folder'}`)
                      : (lang === 'fr' ? 'Aucun dossier choisi' : 'No folder selected')}
                  </p>
                  <p className="text-[11px] text-slate-500 mb-2">
                    {lang === 'fr'
                      ? 'Choisissez un dossier sur cet ordinateur, par exemple dans OneDrive, Google Drive ou Dropbox. Le fichier wci-audit-backup.json est écrit dans ce dossier. Aucune clé publique ni règle SQL n\'est utilisée.'
                      : 'Choose a folder on this computer, for example inside OneDrive, Google Drive or Dropbox. The app writes wci-audit-backup.json in that folder. No public key or SQL rule is used.'}
                  </p>
                  <button type="button" onClick={() => { void handlePickBackupDir(); }} className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-sm font-medium hover:bg-slate-50">
                    {backupDir ? (lang === 'fr' ? 'Changer de dossier' : 'Change folder') : (lang === 'fr' ? 'Choisir le dossier' : 'Choose folder')}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mb-3">
                  {lang === 'fr'
                    ? 'Sauvegarde automatique toutes les 5 minutes quand un dossier est choisi (Chrome ou Edge). Le dossier doit être synchronisé par votre service cloud.'
                    : 'Auto backup every 5 minutes when a folder is selected (Chrome or Edge). The folder must be synced by your cloud service.'}
                </p>
              </>
            ) : cloudProvider === 'supabase' ? (
              <>
                <label className="block text-xs font-medium text-slate-700 mb-1">Supabase URL</label>
                <input type="url" value={supabaseUrl} onChange={(e) => setSupabaseUrl(e.target.value)} placeholder="https://xxx.supabase.co" className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-3" />
                <label className="block text-xs font-medium text-slate-700 mb-1">{lang === 'fr' ? 'Clé anon (publishable)' : 'Anon (publishable) key'}</label>
                <input type="password" aria-label="Supabase anon key" value={supabaseKey} onChange={(e) => setSupabaseKey(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-3" />
                <label className="block text-xs font-medium text-slate-700 mb-1">{lang === 'fr' ? 'Bucket' : 'Bucket'}</label>
                <input type="text" value={supabaseBucket} onChange={(e) => setSupabaseBucket(e.target.value)} className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-3" />
                <label className="block text-xs font-medium text-slate-700 mb-1">{lang === 'fr' ? 'Dossier privé (secret)' : 'Private folder (secret)'}</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  <input
                    type="text"
                    aria-label="Supabase private folder"
                    value={supabaseFolder}
                    onChange={(e) => {
                      setSupabaseFolder(e.target.value);
                      persistSupabaseFolder(e.target.value);
                    }}
                    spellCheck={false}
                    autoComplete="off"
                    className="flex-1 min-w-[160px] border border-slate-200 rounded-lg px-3 py-2 text-sm font-mono"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = generateSupabaseFolder();
                      setSupabaseFolder(next);
                      persistSupabaseFolder(next);
                    }}
                    className="rounded-lg border border-slate-200 px-2 py-2 text-xs font-medium hover:bg-slate-50"
                  >
                    {lang === 'fr' ? 'Générer' : 'Generate'}
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 mb-3 break-all">
                  {lang === 'fr' ? 'Fichier :' : 'File:'} {sanitizeSupabaseFolder(supabaseFolder) || 'wci-backups'}/{SUPABASE_BACKUP_FILE}
                </p>
              </>
            ) : (
              <>
                <label className="block text-xs font-medium text-slate-700 mb-1">{lang === 'fr' ? 'URL de l\'endpoint' : 'Endpoint URL'}</label>
            <input
              type="url"
              value={cloudUrl}
              onChange={(e) => setCloudUrl(e.target.value)}
              placeholder="https://..."
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-3"
            />
            <label className="block text-xs font-medium text-slate-700 mb-1">{lang === 'fr' ? 'Jeton (optionnel)' : 'Token (optional)'}</label>
            <input
              type="password"
              value={cloudToken}
              onChange={(e) => setCloudToken(e.target.value)}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-3"
            />
              </>
            )}
            {cloudProvider !== 'encrypted' && (
              <div className="flex flex-wrap gap-2">
                {cloudProvider !== 'folder' && (
                  <button type="button" onClick={saveCloudConfig} className="flex-1 min-w-[90px] rounded-lg bg-slate-900 text-white px-2 py-2 text-sm font-medium hover:bg-slate-800">
                    {lang === 'fr' ? 'Enregistrer' : 'Save'}
                  </button>
                )}
                <button type="button" onClick={() => { void handleCloudBackup(); }} className="flex-1 min-w-[90px] rounded-lg border border-slate-200 px-2 py-2 text-sm font-medium hover:bg-slate-50">
                  {lang === 'fr' ? 'Sauvegarder' : 'Backup now'}
                </button>
                <button type="button" onClick={() => { void handleCloudRestore(); }} className="flex-1 min-w-[90px] rounded-lg border border-slate-200 px-2 py-2 text-sm font-medium hover:bg-slate-50">
                  {lang === 'fr' ? 'Restaurer' : 'Restore'}
                </button>
              </div>
            )}
            <p className="text-[11px] text-slate-500 mt-3">
              {cloudProvider === 'encrypted'
                ? (lang === 'fr'
                  ? 'Option recommandée : chiffrée dans votre navigateur (AES-GCM). Aucune clé publique, aucune règle SQL. Gardez le fichier et la phrase secrète en sécurité.'
                  : 'Recommended option: encrypted in your browser (AES-GCM). No public key, no SQL rule. Keep the file and the passphrase safe.')
                : cloudProvider === 'folder'
                ? (lang === 'fr'
                  ? 'Sans clé publique ni règle SQL. Votre dossier local synchronisé protège le fichier.'
                  : 'No public key and no SQL rule. Your synced local folder protects the file.')
                : cloudProvider === 'supabase'
                ? (lang === 'fr'
                  ? 'Option avancée. Le dossier privé est un secret et doit correspondre aux règles SQL du dashboard Supabase (voir docs/cloud-backup-supabase.md).'
                  : 'Advanced option. The private folder is a secret and must match the SQL rules in your Supabase dashboard (see docs/cloud-backup-supabase.md).')
                : (lang === 'fr' ? 'Utilisez n\'importe quel endpoint HTTP qui accepte un JSON (POST) et renvoie un JSON (GET).' : 'Use any HTTP endpoint that accepts JSON (POST) and returns JSON (GET).')}
            </p>
          </div>
        </div>
      )}

      {showSearch && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-4" onClick={() => setShowSearch(false)} role="dialog" aria-modal="true" aria-labelledby="search-title">
          <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-auto p-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <h2 id="search-title" className="text-base font-semibold">{lang === 'fr' ? 'Recherche' : 'Search'}</h2>
              <button type="button" onClick={() => setShowSearch(false)} className="text-slate-500 hover:text-slate-900" aria-label="Close">✕</button>
            </div>
            <input
              autoFocus
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={lang === 'fr' ? 'Rechercher...' : 'Search...'}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm mb-3"
            />
            <ul className="space-y-1 text-sm">
              {(() => {
                const q = searchQuery.trim().toLowerCase();
                if (!q) return <li className="text-slate-400 text-xs">{lang === 'fr' ? 'Tapez pour rechercher.' : 'Type to search.'}</li>;
                const results: { label: string; sub: string }[] = [];
                data.stations.forEach((s) => {
                  if (s.name.toLowerCase().includes(q) || s.city?.toLowerCase().includes(q)) {
                    results.push({ label: s.name, sub: 'Station' });
                  }
                });
                data.collections.forEach((c) => {
                  if (c.notes?.toLowerCase().includes(q) || c.service_type?.toLowerCase().includes(q)) {
                    results.push({ label: c.notes || c.id, sub: 'Collection' });
                  }
                });
                data.expenses.forEach((e) => {
                  if (e.description?.toLowerCase().includes(q) || e.category?.toLowerCase().includes(q)) {
                    results.push({ label: e.description || e.id, sub: 'Expense' });
                  }
                });
                data.auditRemarks.forEach((r) => {
                  const txt = lang === 'fr' ? r.remark_fr : r.remark_en;
                  if (txt?.toLowerCase().includes(q)) {
                    results.push({ label: txt, sub: 'Remark' });
                  }
                });
                if (results.length === 0) return <li className="text-slate-400 text-xs">{lang === 'fr' ? 'Aucun résultat.' : 'No results.'}</li>;
                return results.slice(0, 50).map((r, i) => (
                  <li key={i} className="border-b border-slate-100 pb-1">
                    <span className="font-medium text-slate-800">{r.label}</span>
                    <span className="text-slate-400 text-xs ml-2">{r.sub}</span>
                  </li>
                ));
              })()}
            </ul>
          </div>
        </div>
      )}

    </div>
  );
}
