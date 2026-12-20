import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useRef,
  type ReactNode,
} from 'react';
import {
  buildDefaultAccountsForStation,
  buildDefaultReconciliationsForStation,
  seedWciData,
} from '../data/seedData';
import { createTranslator } from '../i18n';
import {
  generateId,
  appendAuditLog,
  loadLiveAuditData,
  loadLocalDataAsync,
  saveLocalDataAsync,
  persistAddAsset,
  persistAddCollection,
  persistAddDocument,
  persistAddExpense,
  persistAddRemark,
  persistAddSpecialTx,
  persistAddStatementLine,
  persistBankAccountUpdate,
  persistCreateStation,
  persistDeleteSubDoc,
  persistStationUpdate,
  persistUpdateAsset,
  persistUpdateCollection,
  persistUpdateExpense,
  persistUpdateSpecialTx,
  persistUpdateStatementLine,
  persistUpsertAssetConfirmation,
  persistUpsertOfficer,
  persistUpsertReconciliation,
  sanitizeId,
} from '../services/wciService';
import type {
  AssetRecord,
  AuditRemark,
  AuditTask,
  BankAccount,
  CollectionRecord,
  DocumentRecord,
  ExpenseRecord,
  Language,
  OfficerRole,
  ReconciliationRecord,
  SpecialTxRecord,
  StatementLineRecord,
  Station,
  StationOfficer,
  UserProfile,
  UserRole,
  WciAuditData,
} from '../types';

export interface AuditSession {
  mode: 'demo' | 'live';
  profile: UserProfile;
}

interface AuditContextValue {
  lang: Language;
  setLang: (l: Language) => void;
  t: (key: string) => string;
  session: AuditSession;
  signOut: () => void;
  data: WciAuditData;
  loadingData: boolean;
  loadError: string | null;
  saveError: string | null;
  setSaveError: (msg: string | null) => void;
  clearSaveError: () => void;
  reloadLiveData: () => void;
  activeStationId: string;
  setActiveStationId: (id: string) => void;
  activeStation: Station | null;
  isAdmin: boolean;
  setDemoRole: (role: UserRole) => void;
  updateStation: (stationId: string, patch: Partial<Station>) => void;
  addStation: (name: string, district: string, city: string) => Station;
  updateAccount: (accountId: string, patch: Partial<BankAccount>) => void;
  addCollection: (col: Omit<CollectionRecord, 'id' | 'station_id'>) => void;
  updateCollection: (colId: string, patch: Partial<CollectionRecord>) => void;
  deleteCollection: (colId: string) => void;
  addExpense: (exp: Omit<ExpenseRecord, 'id' | 'station_id'>) => void;
  updateExpense: (expId: string, patch: Partial<ExpenseRecord>) => void;
  deleteExpense: (expId: string) => void;
  addSpecialTx: (tx: Omit<SpecialTxRecord, 'id' | 'station_id'>) => void;
  updateSpecialTx: (txId: string, patch: Partial<SpecialTxRecord>) => void;
  deleteSpecialTx: (txId: string) => void;
  upsertReconciliation: (rec: ReconciliationRecord) => void;
  addStatementLine: (line: Omit<StatementLineRecord, 'id'>) => void;
  updateStatementLine: (lineId: string, patch: Partial<StatementLineRecord>) => void;
  deleteStatementLine: (lineId: string) => void;
  addAsset: (asset: Omit<AssetRecord, 'id' | 'station_id'>) => void;
  updateAsset: (assetId: string, patch: Partial<AssetRecord>) => void;
  deleteAsset: (assetId: string) => void;
  setRegisterConfirmed: (stationId: string, periodMonth: string, confirmed: boolean) => void;
  setOfficer: (
    stationId: string,
    roleKey: OfficerRole,
    values: { full_name: string; contact: string; detail: string },
  ) => void;
  addRemark: (remark: Omit<AuditRemark, 'id'>) => void;
  deleteRemark: (remarkId: string) => void;
  addAuditTask: (task: Omit<AuditTask, 'id' | 'created_at'>) => void;
  updateAuditTask: (id: string, patch: Partial<AuditTask>) => void;
  deleteAuditTask: (id: string) => void;
  attachDoc: (file: File) => Promise<string>;
  undo: () => void;
  redo: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

const AuditContext = createContext<AuditContextValue | null>(null);

interface AuditProviderProps {
  session: AuditSession;
  lang: Language;
  setLang: (l: Language) => void;
  onSignOut: () => void;
  onDemoRoleChange?: (role: UserRole) => void;
  children: ReactNode;
}

export function AuditProvider({
  session,
  lang,
  setLang,
  onSignOut,
  onDemoRoleChange,
  children,
}: AuditProviderProps) {
  const [data, setData] = useState<WciAuditData>({
    auditTasks: [],
    stations: [],
    bankAccounts: [],
    documents: [],
    collections: [],
    expenses: [],
    specialTransactions: [],
    reconciliations: [],
    statementLines: [],
    stationOfficers: [],
    assets: [],
    assetConfirmations: [],
    auditRemarks: [],
  });
  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [past, setPast] = useState<WciAuditData[]>([]);
  const [future, setFuture] = useState<WciAuditData[]>([]);
  const skipHistoryRef = useRef(false);
  const prevDataHistoryRef = useRef<WciAuditData | null>(null);
  const loadedRef = useRef(false);
  const [activeStationId, setActiveStationId] = useState<string>(
    session.profile.stationId || 'station-issia',
  );

  const reloadLiveData = useCallback(() => {
    setReloadNonce((n) => n + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (session.mode === 'demo') {
      let cancelled2 = false;
      loadLocalDataAsync().then((stored) => {
        if (cancelled2) return;
        loadedRef.current = true;
        prevDataHistoryRef.current = null;
        setData(stored || seedWciData());
        setActiveStationId(session.profile.stationId || 'station-issia');
        setLoadingData(false);
        setLoadError(null);
      }).catch(() => {
        if (cancelled2) return;
        setData(seedWciData());
        setActiveStationId(session.profile.stationId || 'station-issia');
        setLoadingData(false);
      });
      return () => { cancelled2 = true; };
    }

    setLoadingData(true);
    setLoadError(null);
    loadLiveAuditData(session.profile)
      .then((loaded) => {
        if (cancelled) return;
        loadedRef.current = true;
        prevDataHistoryRef.current = null;
        setData(loaded);
        const preferred =
          loaded.stations.find((s) => s.id === session.profile.stationId)?.id ||
          loaded.stations[0]?.id ||
          session.profile.stationId;
        setActiveStationId(preferred);
      })
      .catch((err) => {
        console.error('Failed to load live audit data:', err);
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : String(err));
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingData(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session.mode, session.profile.uid, session.profile.role, session.profile.stationId, reloadNonce]);

  const prevDataRef = useRef<string | null>(null);

  useEffect(() => {
    if (!loadedRef.current) {
      prevDataHistoryRef.current = data;
      return;
    }
    if (skipHistoryRef.current) {
      skipHistoryRef.current = false;
      prevDataHistoryRef.current = data;
      return;
    }
    if (prevDataHistoryRef.current) {
      setPast((p) => [...p, prevDataHistoryRef.current as WciAuditData].slice(-20));
      setFuture([]);
    }
    prevDataHistoryRef.current = data;
  }, [data]);
  useEffect(() => {
    if (session.mode === 'demo') {
      saveLocalDataAsync(data).then((ok) => {
        if (!ok) {
          setSaveError(
            lang === 'fr'
              ? 'Espace de stockage local insuffisant : vos modifications n\'ont pas été enregistrées. Exportez vos données.'
              : 'Local storage full: your changes were not saved. Export your data.',
          );
        } else {
          setSaveError(null);
          const serialized = JSON.stringify(data);
          if (prevDataRef.current !== null && prevDataRef.current !== serialized) {
            appendAuditLog('change', `Stations:${data.stations.length} Collections:${data.collections.length} Expenses:${data.expenses.length}`);
          }
          prevDataRef.current = serialized;
        }
      });
    }
  }, [data, session.mode, lang]);

  const activeStation = useMemo(() => {
    return (
      data.stations.find((s) => s.id === activeStationId) || data.stations[0] || null
    );
  }, [data.stations, activeStationId]);

  const isAdmin =
    session.profile.role === 'station_admin' || session.profile.role === 'super_admin';

  const t = useMemo(() => createTranslator(lang), [lang]);

  const setDemoRole = useCallback(
    (nextRole: UserRole) => {
      if (session.mode !== 'demo') return;
      onDemoRoleChange?.(nextRole);
      if (nextRole === 'super_admin' && !activeStationId) {
        setActiveStationId('station-issia');
      }
    },
    [session.mode, onDemoRoleChange, activeStationId],
  );

  const updateStation = useCallback(
    (stationId: string, patch: Partial<Station>) => {
      setData((prev) => ({
        ...prev,
        stations: prev.stations.map((s) => (s.id === stationId ? { ...s, ...patch } : s)),
      }));
      if (session.mode === 'live') {
        void persistStationUpdate(stationId, patch);
      }
    },
    [session.mode],
  );

  const addStation = useCallback(
    (name: string, district: string, city: string): Station => {
      const id = sanitizeId(name, 'station');
      const newStation: Station = {
        id,
        name: name.trim(),
        district: district.trim() || 'District',
        city: city.trim() || name.trim().replace(/^WCI-/i, ''),
        has_safe: false,
        safe_checked_month: null,
      };
      const defaultAccounts = buildDefaultAccountsForStation(id);
      const defaultReconciliations = buildDefaultReconciliationsForStation(id);

      setData((prev) => {
        if (prev.stations.some((s) => s.id === id)) return prev;
        return {
          ...prev,
          stations: [...prev.stations, newStation],
          bankAccounts: [...prev.bankAccounts, ...defaultAccounts],
          reconciliations: [...prev.reconciliations, ...defaultReconciliations],
        };
      });

      if (session.mode === 'live') {
        void persistCreateStation(session.profile.uid, newStation);
      }
      return newStation;
    },
    [session.mode, session.profile.uid],
  );

  const updateAccount = useCallback(
    (accountId: string, patch: Partial<BankAccount>) => {
      let targetStationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.bankAccounts.find((a) => a.id === accountId);
        if (found) targetStationId = found.station_id;
        return {
          ...prev,
          bankAccounts: prev.bankAccounts.map((a) =>
            a.id === accountId ? { ...a, ...patch } : a,
          ),
        };
      });
      if (session.mode === 'live' && targetStationId) {
        void persistBankAccountUpdate(targetStationId, accountId, patch);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const addCollection = useCallback(
    (col: Omit<CollectionRecord, 'id' | 'station_id'>) => {
      const stationId = activeStation?.id;
      if (!stationId) return;
      const record: CollectionRecord = {
        ...col,
        id: generateId('col'),
        station_id: stationId,
      };
      setData((prev) => ({
        ...prev,
        collections: [record, ...prev.collections],
      }));
      if (session.mode === 'live') {
        void persistAddCollection(record);
      }
    },
    [session.mode, activeStation?.id],
  );

  const updateCollection = useCallback(
    (colId: string, patch: Partial<CollectionRecord>) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.collections.find((c) => c.id === colId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          collections: prev.collections.map((c) => (c.id === colId ? { ...c, ...patch } : c)),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistUpdateCollection(stationId, colId, patch);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const deleteCollection = useCallback(
    (colId: string) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.collections.find((c) => c.id === colId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          collections: prev.collections.filter((c) => c.id !== colId),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistDeleteSubDoc(stationId, 'collections', colId);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const addExpense = useCallback(
    (exp: Omit<ExpenseRecord, 'id' | 'station_id'>) => {
      const stationId = activeStation?.id;
      if (!stationId) return;
      const record: ExpenseRecord = {
        ...exp,
        id: generateId('exp'),
        station_id: stationId,
      };
      setData((prev) => ({
        ...prev,
        expenses: [record, ...prev.expenses],
      }));
      if (session.mode === 'live') {
        void persistAddExpense(record);
      }
    },
    [session.mode, activeStation?.id],
  );

  const updateExpense = useCallback(
    (expId: string, patch: Partial<ExpenseRecord>) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.expenses.find((e) => e.id === expId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          expenses: prev.expenses.map((e) => (e.id === expId ? { ...e, ...patch } : e)),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistUpdateExpense(stationId, expId, patch);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const deleteExpense = useCallback(
    (expId: string) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.expenses.find((e) => e.id === expId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          expenses: prev.expenses.filter((e) => e.id !== expId),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistDeleteSubDoc(stationId, 'expenses', expId);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const addSpecialTx = useCallback(
    (tx: Omit<SpecialTxRecord, 'id' | 'station_id'>) => {
      const stationId = activeStation?.id;
      if (!stationId) return;
      const record: SpecialTxRecord = {
        ...tx,
        id: generateId('stx'),
        station_id: stationId,
      };
      setData((prev) => ({
        ...prev,
        specialTransactions: [...prev.specialTransactions, record],
      }));
      if (session.mode === 'live') {
        void persistAddSpecialTx(record);
      }
    },
    [session.mode, activeStation?.id],
  );

  const updateSpecialTx = useCallback(
    (txId: string, patch: Partial<SpecialTxRecord>) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.specialTransactions.find((x) => x.id === txId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          specialTransactions: prev.specialTransactions.map((x) =>
            x.id === txId ? { ...x, ...patch } : x,
          ),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistUpdateSpecialTx(stationId, txId, patch);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const deleteSpecialTx = useCallback(
    (txId: string) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.specialTransactions.find((x) => x.id === txId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          specialTransactions: prev.specialTransactions.filter((x) => x.id !== txId),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistDeleteSubDoc(stationId, 'specialTransactions', txId);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const upsertReconciliation = useCallback(
    (rec: ReconciliationRecord) => {
      setData((prev) => {
        const exists = prev.reconciliations.some((r) => r.id === rec.id);
        return {
          ...prev,
          reconciliations: exists
            ? prev.reconciliations.map((r) => (r.id === rec.id ? rec : r))
            : [...prev.reconciliations, rec],
        };
      });
      if (session.mode === 'live') {
        void persistUpsertReconciliation(rec);
      }
    },
    [session.mode],
  );

  const addStatementLine = useCallback(
    (line: Omit<StatementLineRecord, 'id'>) => {
      const record: StatementLineRecord = {
        ...line,
        id: generateId('sl'),
      };
      setData((prev) => ({
        ...prev,
        statementLines: [...prev.statementLines, record],
      }));
      if (session.mode === 'live') {
        void persistAddStatementLine(record);
      }
    },
    [session.mode],
  );

  const updateStatementLine = useCallback(
    (lineId: string, patch: Partial<StatementLineRecord>) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.statementLines.find((l) => l.id === lineId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          statementLines: prev.statementLines.map((l) =>
            l.id === lineId ? { ...l, ...patch } : l,
          ),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistUpdateStatementLine(stationId, lineId, patch);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const deleteStatementLine = useCallback(
    (lineId: string) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.statementLines.find((l) => l.id === lineId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          statementLines: prev.statementLines.filter((l) => l.id !== lineId),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistDeleteSubDoc(stationId, 'statementLines', lineId);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const addAsset = useCallback(
    (asset: Omit<AssetRecord, 'id' | 'station_id'>) => {
      const stationId = activeStation?.id;
      if (!stationId) return;
      const record: AssetRecord = {
        ...asset,
        id: generateId('ast'),
        station_id: stationId,
      };
      setData((prev) => ({
        ...prev,
        assets: [...prev.assets, record],
      }));
      if (session.mode === 'live') {
        void persistAddAsset(record);
      }
    },
    [session.mode, activeStation?.id],
  );

  const updateAsset = useCallback(
    (assetId: string, patch: Partial<AssetRecord>) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.assets.find((a) => a.id === assetId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          assets: prev.assets.map((a) => (a.id === assetId ? { ...a, ...patch } : a)),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistUpdateAsset(stationId, assetId, patch);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const deleteAsset = useCallback(
    (assetId: string) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.assets.find((a) => a.id === assetId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          assets: prev.assets.filter((a) => a.id !== assetId),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistDeleteSubDoc(stationId, 'assets', assetId);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const setRegisterConfirmed = useCallback(
    (stationId: string, periodMonth: string, confirmed: boolean) => {
      const id = `ascf-${stationId}-${periodMonth}`;
      const record = {
        id,
        station_id: stationId,
        period_month: periodMonth,
        confirmed,
        confirmed_at: confirmed ? new Date().toISOString() : null,
      };
      setData((prev) => {
        const exists = prev.assetConfirmations.some(
          (c) => c.station_id === stationId && c.period_month === periodMonth,
        );
        return {
          ...prev,
          assetConfirmations: exists
            ? prev.assetConfirmations.map((c) =>
                c.station_id === stationId && c.period_month === periodMonth ? record : c,
              )
            : [...prev.assetConfirmations, record],
        };
      });
      if (session.mode === 'live') {
        void persistUpsertAssetConfirmation(record);
      }
    },
    [session.mode],
  );

  const setOfficer = useCallback(
    (
      stationId: string,
      roleKey: OfficerRole,
      values: { full_name: string; contact: string; detail: string },
    ) => {
      const id = `off-${stationId}-${roleKey}`;
      const record: StationOfficer = {
        id,
        station_id: stationId,
        role_key: roleKey,
        full_name: values.full_name,
        contact: values.contact,
        detail: values.detail,
      };
      setData((prev) => {
        const exists = prev.stationOfficers.some(
          (o) => o.station_id === stationId && o.role_key === roleKey,
        );
        return {
          ...prev,
          stationOfficers: exists
            ? prev.stationOfficers.map((o) =>
                o.station_id === stationId && o.role_key === roleKey ? record : o,
              )
            : [...prev.stationOfficers, record],
        };
      });
      if (session.mode === 'live') {
        void persistUpsertOfficer(record);
      }
    },
    [session.mode],
  );

  const addRemark = useCallback(
    (remark: Omit<AuditRemark, 'id'>) => {
      const record: AuditRemark = {
        ...remark,
        id: generateId('rem'),
      };
      setData((prev) => ({
        ...prev,
        auditRemarks: [...prev.auditRemarks, record],
      }));
      if (session.mode === 'live') {
        void persistAddRemark(record);
      }
    },
    [session.mode],
  );

  const deleteRemark = useCallback(
    (remarkId: string) => {
      let stationId = activeStation?.id || session.profile.stationId;
      setData((prev) => {
        const found = prev.auditRemarks.find((r) => r.id === remarkId);
        if (found) stationId = found.station_id;
        return {
          ...prev,
          auditRemarks: prev.auditRemarks.filter((r) => r.id !== remarkId),
        };
      });
      if (session.mode === 'live' && stationId) {
        void persistDeleteSubDoc(stationId, 'auditRemarks', remarkId);
      }
    },
    [session.mode, activeStation?.id, session.profile.stationId],
  );

  const addAuditTask = useCallback(
    (task: Omit<AuditTask, 'id' | 'created_at'>) => {
      const record: AuditTask = {
        ...task,
        id: generateId('task'),
        created_at: new Date().toISOString(),
      };
      setData((prev) => ({
        ...prev,
        auditTasks: [record, ...prev.auditTasks],
      }));
    },
    [],
  );

  const updateAuditTask = useCallback((id: string, patch: Partial<AuditTask>) => {
    setData((prev) => ({
      ...prev,
      auditTasks: prev.auditTasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
    }));
  }, []);

  const deleteAuditTask = useCallback((id: string) => {
    setData((prev) => ({
      ...prev,
      auditTasks: prev.auditTasks.filter((t) => t.id !== id),
    }));
  }, []);

  const attachDoc = useCallback(
    async (file: File): Promise<string> => {
      const stationId = activeStation?.id || session.profile.stationId;
      const id = generateId('doc');
      const filePath = `${stationId}/${id}-${file.name}`;
      const docRecord: DocumentRecord = {
        id,
        station_id: stationId,
        file_path: filePath,
        file_name: file.name,
        mime_type: file.type || 'application/pdf',
        size_bytes: file.size,
      };
      if (file.size <= 1.5 * 1024 * 1024) {
        try {
          const dataUrl = await new Promise<string>((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(String(reader.result));
            reader.onerror = () => reject(reader.error);
            reader.readAsDataURL(file);
          });
          docRecord.download_url = dataUrl;
        } catch {
          // ignore; store metadata only
        }
      }
      setData((prev) => ({
        ...prev,
        documents: [...prev.documents, docRecord],
      }));
      return docRecord.id;
    },
    [activeStation?.id, session.profile.stationId],
  );

  const undo = useCallback(() => {
    setPast((prevPast) => {
      if (prevPast.length === 0) return prevPast;
      const previous = prevPast[prevPast.length - 1];
      skipHistoryRef.current = true;
      setFuture((f) => [data, ...f].slice(0, 20));
      setData(previous);
      return prevPast.slice(0, -1);
    });
  }, [data]);

  const redo = useCallback(() => {
    setFuture((prevFuture) => {
      if (prevFuture.length === 0) return prevFuture;
      const next = prevFuture[0];
      skipHistoryRef.current = true;
      setPast((p) => [...p, data].slice(-20));
      setData(next);
      return prevFuture.slice(1);
    });
  }, [data]);

  const value: AuditContextValue = {
    lang,
    setLang,
    t,
    session,
    signOut: onSignOut,
    data,
    loadingData,
    loadError,
    saveError,
    setSaveError,
    clearSaveError: () => setSaveError(null),
    reloadLiveData,
    activeStationId,
    setActiveStationId,
    activeStation,
    isAdmin,
    setDemoRole,
    updateStation,
    addStation,
    updateAccount,
    addCollection,
    updateCollection,
    deleteCollection,
    addExpense,
    updateExpense,
    deleteExpense,
    addSpecialTx,
    updateSpecialTx,
    deleteSpecialTx,
    upsertReconciliation,
    addStatementLine,
    updateStatementLine,
    deleteStatementLine,
    addAsset,
    updateAsset,
    deleteAsset,
    setRegisterConfirmed,
    setOfficer,
    addRemark,
    deleteRemark,
    addAuditTask,
    updateAuditTask,
    deleteAuditTask,
    attachDoc,
    undo,
    redo,
    canUndo: past.length > 0,
    canRedo: future.length > 0,
  };

  return <AuditContext.Provider value={value}>{children}</AuditContext.Provider>;
}

export function useAudit() {
  const ctx = useContext(AuditContext);
  if (!ctx) throw new Error('useAudit must be used inside AuditProvider');
  return ctx;
}
