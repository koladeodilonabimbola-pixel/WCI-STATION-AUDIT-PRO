import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { useAudit } from '../../context/AuditContext';
import { SERVICE_TYPES, type AuditAlert, type ServiceType } from '../../types';
import { formatFcfa, runStationAudit } from '../../utils/auditEngine';
import {
  AlertDiagnosticModal,
  Button,
  Card,
  Field,
  FileAttachBadge,
  INPUT_CLASS,
  Modal,
  StatusBadge,
} from '../AuditUi';

interface CollectionDraft {
  collection_date: string;
  service_type: ServiceType;
  pool_amount: number;
  projet_amount: number;
  shiloh_amount: number;
  total_counted: number;
  pool_deposited: number;
  projet_deposited: number;
  shiloh_deposited: number;
  deposit_date: string;
  deposit_slip_ref: string;
  counting_sheet_doc_id: string | null;
  notes: string;
  validated: boolean;
}

const createEmptyCollection = (): CollectionDraft => ({
  collection_date: new Date().toISOString().slice(0, 10),
  service_type: 'sunday',
  pool_amount: 0,
  projet_amount: 0,
  shiloh_amount: 0,
  total_counted: 0,
  pool_deposited: 0,
  projet_deposited: 0,
  shiloh_deposited: 0,
  deposit_date: '',
  deposit_slip_ref: '',
  counting_sheet_doc_id: null,
  notes: '',
  validated: false,
});

export function CollectionsPage() {
  const { data, activeStation, lang, isAdmin, addCollection, updateCollection, deleteCollection, t } =
    useAudit();
  const [diagAlert, setDiagAlert] = useState<AuditAlert | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState<CollectionDraft>(createEmptyCollection);
  const [error, setError] = useState<string | null>(null);

  const station = isAdmin ? activeStation ?? data.stations[0] : activeStation;
  const audit = useMemo(
    () => (station ? runStationAudit(data, station, lang) : null),
    [data, station, lang],
  );

  if (!station || !audit) return null;

  const list = data.collections
    .filter((c) => c.station_id === station.id)
    .sort((a, b) => b.collection_date.localeCompare(a.collection_date));

  const alertsFor = (colId: string) => audit.alerts.filter((a) => a.refId === colId);

  const openAdd = () => {
    setDraft(createEmptyCollection());
    setError(null);
    setModalOpen(true);
  };

  const handleSave = () => {
    const total = draft.pool_amount + draft.projet_amount + draft.shiloh_amount;
    if (total <= 0) {
      setError(t('requiredFields'));
      return;
    }
    addCollection({
      ...draft,
      total_counted: total,
      deposit_date: draft.deposit_date || null,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('collections')}</h1>
          <p className="text-sm text-slate-500">{station.name}</p>
        </div>
        <Button onClick={openAdd}>
          <Plus size={16} /> {t('add')}
        </Button>
      </div>

      <div className="space-y-3">
        {list.map((col) => {
          const alerts = alertsFor(col.id);
          const counted = col.pool_amount + col.projet_amount + col.shiloh_amount;
          const deposited = col.pool_deposited + col.projet_deposited + col.shiloh_deposited;
          const countingSheetDoc = data.documents.find((d) => d.id === col.counting_sheet_doc_id);

          return (
            <Card key={col.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-800">{t(col.service_type)}</p>
                    <button
                      type="button"
                      onClick={() =>
                        setDiagAlert(
                          alerts[0] ?? {
                            code: 'green',
                            module: 'collections',
                            why: t('noRedAlerts'),
                            fix: '',
                          },
                        )
                      }
                    >
                      <StatusBadge
                        ok={alerts.length === 0}
                        label={alerts.length === 0 ? 'VERT' : `ROUGE (${alerts.length})`}
                      />
                    </button>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {t('date')}: {col.collection_date}
                    {col.deposit_date
                      ? ` · ${t('depositDate')}: ${col.deposit_date}`
                      : ` · ${t('alertDepositMissing')}`}
                    {col.deposit_slip_ref ? ` · ${col.deposit_slip_ref}` : ''}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {!col.validated && isAdmin && (
                    <Button
                      variant="secondary"
                      small
                      onClick={() => updateCollection(col.id, { validated: true })}
                    >
                      {t('validate')}
                    </Button>
                  )}
                  {col.validated && <StatusBadge ok label={t('validated')} />}
                  <Button variant="ghost" small onClick={() => deleteCollection(col.id)}>
                    {t('delete')}
                  </Button>
                </div>
              </div>

              <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div>
                  <p className="text-xs text-slate-500">{t('poolAmount')}</p>
                  <p className="font-semibold tabular-nums">{formatFcfa(col.pool_amount)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">{t('projetAmount')}</p>
                  <p className="font-semibold tabular-nums">{formatFcfa(col.projet_amount)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">{t('shilohAmount')}</p>
                  <p className="font-semibold tabular-nums">{formatFcfa(col.shiloh_amount)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">{t('totalCounted')}</p>
                  <p className="font-bold tabular-nums">{formatFcfa(counted)}</p>
                </div>
              </div>

              {counted !== deposited && (
                <p className="mt-3 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs font-medium text-red-700">
                  {t('alertDeficit')}: {t('totalCounted')} {formatFcfa(counted)} ≠{' '}
                  {t('statementBalance')} … {formatFcfa(deposited)}
                </p>
              )}

              <div className="mt-3 flex items-center gap-3 border-t border-slate-100 pt-3">
                <span className="text-xs font-medium text-slate-600">{t('countingSheet')}:</span>
                <FileAttachBadge
                  docId={col.counting_sheet_doc_id}
                  onAttach={(docId) =>
                    updateCollection(col.id, { counting_sheet_doc_id: docId })
                  }
                />
                {countingSheetDoc && (
                  <span className="text-xs text-slate-400">{countingSheetDoc.file_name}</span>
                )}
              </div>
            </Card>
          );
        })}

        {list.length === 0 && (
          <Card className="p-8 text-center text-sm text-slate-500">{t('noData')}</Card>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('add')} wide>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('date')}>
            <input
              type="date"
              className={INPUT_CLASS}
              value={draft.collection_date}
              onChange={(e) => setDraft({ ...draft, collection_date: e.target.value })}
            />
          </Field>
          <Field label={t('serviceType')}>
            <select
              className={INPUT_CLASS}
              value={draft.service_type}
              onChange={(e) =>
                setDraft({ ...draft, service_type: e.target.value as ServiceType })
              }
            >
              {SERVICE_TYPES.map((st) => (
                <option key={st} value={st}>
                  {t(st)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('poolAmount')}>
            <input
              type="number"
              className={INPUT_CLASS}
              value={draft.pool_amount}
              onChange={(e) => setDraft({ ...draft, pool_amount: Number(e.target.value) })}
            />
          </Field>
          <Field label={t('projetAmount')}>
            <input
              type="number"
              className={INPUT_CLASS}
              value={draft.projet_amount}
              onChange={(e) => setDraft({ ...draft, projet_amount: Number(e.target.value) })}
            />
          </Field>
          <Field label={t('shilohAmount')}>
            <input
              type="number"
              className={INPUT_CLASS}
              value={draft.shiloh_amount}
              onChange={(e) => setDraft({ ...draft, shiloh_amount: Number(e.target.value) })}
            />
          </Field>
          <Field label={t('totalCounted')}>
            <input
              type="number"
              className={`${INPUT_CLASS} bg-slate-50`}
              value={draft.pool_amount + draft.projet_amount + draft.shiloh_amount}
              readOnly
            />
          </Field>
          <Field label={t('depositDate')}>
            <input
              type="date"
              className={INPUT_CLASS}
              value={draft.deposit_date}
              onChange={(e) => setDraft({ ...draft, deposit_date: e.target.value })}
            />
          </Field>
          <Field label={t('depositSlipRef')}>
            <input
              className={INPUT_CLASS}
              value={draft.deposit_slip_ref}
              onChange={(e) => setDraft({ ...draft, deposit_slip_ref: e.target.value })}
            />
          </Field>
          <Field label={t('poolDeposited')}>
            <input
              type="number"
              className={INPUT_CLASS}
              value={draft.pool_deposited}
              onChange={(e) => setDraft({ ...draft, pool_deposited: Number(e.target.value) })}
            />
          </Field>
          <Field label={t('projetDeposited')}>
            <input
              type="number"
              className={INPUT_CLASS}
              value={draft.projet_deposited}
              onChange={(e) => setDraft({ ...draft, projet_deposited: Number(e.target.value) })}
            />
          </Field>
          <Field label={t('shilohDeposited')}>
            <input
              type="number"
              className={INPUT_CLASS}
              value={draft.shiloh_deposited}
              onChange={(e) => setDraft({ ...draft, shiloh_deposited: Number(e.target.value) })}
            />
          </Field>
        </div>

        {error && <p className="mt-3 text-sm text-red-600">{error}</p>}

        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setModalOpen(false)}>
            {t('cancel')}
          </Button>
          <Button onClick={handleSave}>{t('save')}</Button>
        </div>
      </Modal>

      <AlertDiagnosticModal
        alert={diagAlert && diagAlert.code !== 'green' ? diagAlert : null}
        onClose={() => setDiagAlert(null)}
      />
    </div>
  );
}
