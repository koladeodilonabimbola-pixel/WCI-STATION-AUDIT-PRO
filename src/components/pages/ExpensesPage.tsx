import { useMemo, useState } from 'react';
import { Home, Plus } from 'lucide-react';
import { useAudit } from '../../context/AuditContext';
import { EXPENSE_CATEGORIES, type AuditAlert, type ExpenseCategory } from '../../types';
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

export function ExpensesPage() {
  const { data, activeStation, lang, isAdmin, addExpense, updateExpense, deleteExpense, t } =
    useAudit();
  const [diagAlert, setDiagAlert] = useState<AuditAlert | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [filter, setFilter] = useState<'all' | 'pastors_quarters'>('all');
  const [draft, setDraft] = useState({
    expense_date: new Date().toISOString().slice(0, 10),
    category: 'maintenance' as ExpenseCategory,
    description: '',
    amount: 0,
    payment_voucher_doc_id: null as string | null,
    receipt_doc_id: null as string | null,
    validated: false,
  });
  const [error, setError] = useState<string | null>(null);

  const station = isAdmin ? activeStation ?? data.stations[0] : activeStation;
  const audit = useMemo(
    () => (station ? runStationAudit(data, station, lang) : null),
    [data, station, lang],
  );

  if (!station || !audit) return null;

  const list = data.expenses
    .filter((e) => e.station_id === station.id)
    .sort((a, b) => b.expense_date.localeCompare(a.expense_date));
  const filtered =
    filter === 'all' ? list : list.filter((e) => e.category === 'pastors_quarters');

  const handleSave = () => {
    if (!draft.description || draft.amount <= 0) {
      setError(t('requiredFields'));
      return;
    }
    addExpense(draft);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('expenses')}</h1>
          <p className="text-sm text-slate-500">{station.name}</p>
        </div>
        <div className="flex gap-2">
          <Button
            variant={filter === 'all' ? 'primary' : 'secondary'}
            small
            onClick={() => setFilter('all')}
          >
            {t('all')}
          </Button>
          <Button
            variant={filter === 'pastors_quarters' ? 'primary' : 'secondary'}
            small
            onClick={() => setFilter('pastors_quarters')}
          >
            <Home size={13} /> {t('pastorsQuartersFolder')}
          </Button>
          <Button
            onClick={() => {
              setDraft({
                expense_date: new Date().toISOString().slice(0, 10),
                category: 'maintenance',
                description: '',
                amount: 0,
                payment_voucher_doc_id: null,
                receipt_doc_id: null,
                validated: false,
              });
              setModalOpen(true);
              setError(null);
            }}
          >
            <Plus size={16} /> {t('add')}
          </Button>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((exp) => {
          const alerts = audit.alerts.filter((a) => a.refId === exp.id);
          return (
            <Card key={exp.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-semibold text-slate-800">{t(exp.category)}</p>
                    <button
                      type="button"
                      onClick={() =>
                        setDiagAlert(
                          alerts[0] ?? {
                            code: 'green',
                            module: 'expenses',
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
                  <p className="text-sm text-slate-600 mt-0.5">{exp.description}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{exp.expense_date}</p>
                </div>

                <div className="text-right">
                  <p className="text-lg font-bold tabular-nums text-slate-900">
                    {formatFcfa(exp.amount)}
                  </p>
                  <div className="mt-1 flex items-center gap-2 justify-end">
                    {!exp.validated && isAdmin && (
                      <Button
                        variant="secondary"
                        small
                        onClick={() => updateExpense(exp.id, { validated: true })}
                      >
                        {t('validate')}
                      </Button>
                    )}
                    {exp.validated && <StatusBadge ok label={t('validated')} />}
                    <Button variant="ghost" small onClick={() => deleteExpense(exp.id)}>
                      {t('delete')}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-600">
                    {t('paymentVoucher')}:
                  </span>
                  <FileAttachBadge
                    docId={exp.payment_voucher_doc_id}
                    onAttach={(docId) =>
                      updateExpense(exp.id, { payment_voucher_doc_id: docId })
                    }
                  />
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-slate-600">{t('receipt')}:</span>
                  <FileAttachBadge
                    docId={exp.receipt_doc_id}
                    onAttach={(docId) => updateExpense(exp.id, { receipt_doc_id: docId })}
                  />
                </div>
              </div>
            </Card>
          );
        })}

        {filtered.length === 0 && (
          <Card className="p-8 text-center text-sm text-slate-500">{t('noData')}</Card>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('add')} wide>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('date')}>
            <input
              type="date"
              className={INPUT_CLASS}
              value={draft.expense_date}
              onChange={(e) => setDraft({ ...draft, expense_date: e.target.value })}
            />
          </Field>
          <Field label={t('category')}>
            <select
              className={INPUT_CLASS}
              value={draft.category}
              onChange={(e) => setDraft({ ...draft, category: e.target.value as ExpenseCategory })}
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {t(cat)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('description')}>
            <input
              className={INPUT_CLASS}
              value={draft.description}
              onChange={(e) => setDraft({ ...draft, description: e.target.value })}
            />
          </Field>
          <Field label={t('amount')}>
            <input
              type="number"
              className={INPUT_CLASS}
              value={draft.amount}
              onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) })}
            />
          </Field>
        </div>

        <p className="mt-3 text-xs text-slate-500">
          {lang === 'fr'
            ? 'Une seule catégorie par ligne : fractionnez les dépenses mixtes en plusieurs entrées.'
            : 'One category per line: split mixed expenses into several entries.'}
        </p>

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
