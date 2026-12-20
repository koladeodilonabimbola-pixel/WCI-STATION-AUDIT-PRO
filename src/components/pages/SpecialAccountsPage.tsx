import { useMemo, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Plus } from 'lucide-react';
import { useAudit } from '../../context/AuditContext';
import {
  SPECIAL_ACCOUNT_KEYS,
  SPECIAL_KINDS,
  type AuditAlert,
  type SpecialAccountKey,
  type SpecialKind,
} from '../../types';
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

const createEmptySpecialTx = (accountKey: SpecialAccountKey) => ({
  account_key: accountKey,
  transaction_date: new Date().toISOString().slice(0, 10),
  kind: 'versement' as SpecialKind,
  direction: 'in' as 'in' | 'out',
  description: '',
  amount: 0,
  approval_letter_doc_id: null as string | null,
  account_voucher_doc_id: null as string | null,
  purpose_proof_doc_id: null as string | null,
  validated: false,
});

export function SpecialAccountsPage() {
  const { data, activeStation, lang, isAdmin, addSpecialTx, updateSpecialTx, deleteSpecialTx, t } =
    useAudit();
  const [selectedAccount, setSelectedAccount] = useState<SpecialAccountKey>('reserve');
  const [diagAlert, setDiagAlert] = useState<AuditAlert | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState(() => createEmptySpecialTx('reserve'));
  const [error, setError] = useState<string | null>(null);

  const station = isAdmin ? activeStation ?? data.stations[0] : activeStation;
  const audit = useMemo(
    () => (station ? runStationAudit(data, station, lang) : null),
    [data, station, lang],
  );

  if (!station || !audit) return null;

  const account = data.bankAccounts.find(
    (a) => a.station_id === station.id && a.account_key === selectedAccount,
  );
  const txs = data.specialTransactions
    .filter((tx) => tx.station_id === station.id && tx.account_key === selectedAccount)
    .sort((a, b) => a.transaction_date.localeCompare(b.transaction_date));

  const openAdd = () => {
    setDraft(createEmptySpecialTx(selectedAccount));
    setError(null);
    setModalOpen(true);
  };

  const handleSave = () => {
    if (!draft.description || draft.amount <= 0) {
      setError(t('requiredFields'));
      return;
    }
    addSpecialTx({
      ...draft,
      direction: draft.kind === 'versement' ? 'in' : 'out',
    });
    setModalOpen(false);
  };

  const activeAccountCheck = audit.accountChecks[selectedAccount];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('specialAccounts')}</h1>
          <p className="text-sm text-slate-500">{station.name}</p>
        </div>
        <Button onClick={openAdd}>
          <Plus size={16} /> {t('add')}
        </Button>
      </div>

      <div className="flex flex-wrap gap-2">
        {SPECIAL_ACCOUNT_KEYS.map((key) => {
          const acc = data.bankAccounts.find(
            (a) => a.station_id === station.id && a.account_key === key,
          );
          const ok = audit.accountChecks[key].green;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setSelectedAccount(key)}
              className={`rounded-lg border px-4 py-2.5 text-left transition-colors ${
                selectedAccount === key
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-200 bg-white hover:border-slate-400'
              }`}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                {t(key)}
                <span
                  className={`inline-block w-2 h-2 rounded-full ${
                    ok ? 'bg-green-500' : 'bg-red-500'
                  }`}
                />
              </span>
              <span
                className={`block text-xs tabular-nums mt-0.5 ${
                  selectedAccount === key ? 'text-slate-300' : 'text-slate-500'
                }`}
              >
                {acc ? formatFcfa(acc.balance) : '—'}
              </span>
            </button>
          );
        })}
      </div>

      {account && activeAccountCheck.alerts.length > 0 && (
        <Card className="p-4 border-red-300 bg-red-50">
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-medium text-red-800">
              {activeAccountCheck.alerts.length}{' '}
              {lang === 'fr' ? 'alerte(s) rouge(s) sur ce compte' : 'red alert(s) on this account'}
            </p>
            <Button
              variant="danger"
              small
              onClick={() => setDiagAlert(activeAccountCheck.alerts[0])}
            >
              {t('diagnostic')}
            </Button>
          </div>
        </Card>
      )}

      <Card>
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <p className="font-semibold text-slate-800 text-sm">
              {t('accountRegister')} — {t(selectedAccount)}
            </p>
            <p className="text-xs text-slate-500">
              {t('versement')} · {t('retrait')} · {t('virement')}
            </p>
          </div>
          <StatusBadge
            ok={activeAccountCheck.green}
            label={activeAccountCheck.green ? 'VERT' : 'ROUGE'}
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-medium">{t('date')}</th>
                <th className="px-4 py-3 font-medium">{t('category')}</th>
                <th className="px-4 py-3 font-medium">{t('description')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('mouvementIn')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('mouvementOut')}</th>
                <th className="px-4 py-3 font-medium">{t('uploadDoc')}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {txs.map((tx) => {
                const txAlerts = audit.alerts.filter((a) => a.refId === tx.id);
                const isIn = tx.direction === 'in';
                return (
                  <tr key={tx.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                      {tx.transaction_date}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-1.5">
                        {isIn ? (
                          <ArrowDownLeft size={14} className="text-green-600" />
                        ) : (
                          <ArrowUpRight size={14} className="text-red-600" />
                        )}
                        <span className="text-slate-700 font-medium">{t(tx.kind)}</span>
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-800">{tx.description}</td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-green-700">
                      {isIn ? formatFcfa(tx.amount) : '—'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-semibold text-red-700">
                      {isIn ? '—' : formatFcfa(tx.amount)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        {!isIn ? (
                          <>
                            <FileAttachBadge
                              docId={tx.approval_letter_doc_id}
                              onAttach={(docId) =>
                                updateSpecialTx(tx.id, { approval_letter_doc_id: docId })
                              }
                            />
                            <FileAttachBadge
                              docId={tx.account_voucher_doc_id}
                              onAttach={(docId) =>
                                updateSpecialTx(tx.id, { account_voucher_doc_id: docId })
                              }
                            />
                            {(tx.account_key === 'projet' || tx.account_key === 'shiloh') && (
                              <FileAttachBadge
                                docId={tx.purpose_proof_doc_id}
                                onAttach={(docId) =>
                                  updateSpecialTx(tx.id, { purpose_proof_doc_id: docId })
                                }
                              />
                            )}
                          </>
                        ) : (
                          <span className="text-xs text-slate-400">{t('none')}</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() =>
                          setDiagAlert(
                            txAlerts[0] ?? {
                              code: 'green',
                              module: 'special',
                              why: t('noRedAlerts'),
                              fix: '',
                            },
                          )
                        }
                        className="mr-1"
                      >
                        <StatusBadge
                          ok={txAlerts.length === 0}
                          label={txAlerts.length === 0 ? 'VERT' : 'ROUGE'}
                        />
                      </button>
                      {!tx.validated && isAdmin && (
                        <Button
                          variant="secondary"
                          small
                          className="mr-1"
                          onClick={() => updateSpecialTx(tx.id, { validated: true })}
                        >
                          {t('validate')}
                        </Button>
                      )}
                      <Button variant="ghost" small onClick={() => deleteSpecialTx(tx.id)}>
                        {t('delete')}
                      </Button>
                    </td>
                  </tr>
                );
              })}

              {txs.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    {t('noData')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {account && (
          <div className="px-5 py-4 border-t border-slate-200 bg-slate-50 rounded-b-xl flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-700">{t('balance')}</span>
            <span className="text-lg font-bold tabular-nums text-slate-900">
              {formatFcfa(account.balance)}
            </span>
          </div>
        )}
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={`${t('add')} — ${t(draft.account_key)}`}
        wide
      >
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('specialAccounts')}>
            <select
              className={INPUT_CLASS}
              value={draft.account_key}
              onChange={(e) =>
                setDraft({ ...draft, account_key: e.target.value as SpecialAccountKey })
              }
            >
              {SPECIAL_ACCOUNT_KEYS.map((key) => (
                <option key={key} value={key}>
                  {t(key)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('date')}>
            <input
              type="date"
              className={INPUT_CLASS}
              value={draft.transaction_date}
              onChange={(e) => setDraft({ ...draft, transaction_date: e.target.value })}
            />
          </Field>
          <Field label={t('category')}>
            <select
              className={INPUT_CLASS}
              value={draft.kind}
              onChange={(e) => {
                const kind = e.target.value as SpecialKind;
                setDraft({
                  ...draft,
                  kind,
                  direction: kind === 'versement' ? 'in' : 'out',
                });
              }}
            >
              {SPECIAL_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(k)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('amount')}>
            <input
              type="number"
              className={INPUT_CLASS}
              value={draft.amount}
              onChange={(e) => setDraft({ ...draft, amount: Number(e.target.value) })}
            />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t('description')}>
              <input
                className={INPUT_CLASS}
                value={draft.description}
                onChange={(e) => setDraft({ ...draft, description: e.target.value })}
              />
            </Field>
          </div>
        </div>

        {draft.kind !== 'versement' && (
          <p className="mt-3 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-xs text-amber-800">
            {lang === 'fr'
              ? 'Sortie de fonds : lettre d’approbation, voucher du compte'
              : 'Funds out: approval letter, account voucher'}
            {draft.account_key !== 'reserve'
              ? lang === 'fr'
                ? ' et preuve d’utilisation obligatoires.'
                : ' and purpose proof are mandatory.'
              : lang === 'fr'
              ? ' obligatoires.'
              : ' are mandatory.'}
          </p>
        )}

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
