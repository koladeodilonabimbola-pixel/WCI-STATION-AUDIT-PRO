import { useMemo, useState } from 'react';
import { CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { useAudit } from '../../context/AuditContext';
import type { AuditAlert, BankAccount } from '../../types';
import { formatFcfa, runStationAudit } from '../../utils/auditEngine';
import {
  AlertDiagnosticModal,
  Button,
  Card,
  CheckRow,
  Field,
  INPUT_CLASS,
  Modal,
  SectionTitle,
  StatusBadge,
} from '../AuditUi';

export function GovernancePage() {
  const { data, activeStation, lang, isAdmin, updateAccount, updateStation, t } = useAudit();
  const [diagAlert, setDiagAlert] = useState<AuditAlert | null>(null);
  const [editing, setEditing] = useState<BankAccount | null>(null);

  const station = isAdmin ? activeStation ?? data.stations[0] : activeStation;
  const audit = useMemo(
    () => (station ? runStationAudit(data, station, lang) : null),
    [data, station, lang],
  );

  if (!station || !audit) return null;

  const accounts = data.bankAccounts
    .filter((a) => a.station_id === station.id)
    .sort((a, b) => a.account_key.localeCompare(b.account_key));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('governance')}</h1>
        <p className="text-sm text-slate-500">{t('rofThreshold')}</p>
      </div>

      <Card className="p-5">
        <SectionTitle icon={<ShieldAlert size={18} className="text-slate-500" />}>
          {station.name}
        </SectionTitle>
        <CheckRow
          checked={station.has_safe}
          onChange={(checked) => updateStation(station.id, { has_safe: checked })}
          label={
            station.has_safe
              ? `${t('green')} — ${lang === 'fr' ? 'Coffre-fort confirmé' : 'Safe confirmed'}`
              : t('alertNoSafe')
          }
          danger
        />
      </Card>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {accounts.map((acc) => {
          const alerts = audit.accountChecks[acc.account_key].alerts;
          return (
            <Card key={acc.id} className="p-5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-semibold text-slate-800 text-sm">{t(acc.account_key)}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {acc.bank_name} · {acc.account_number}
                  </p>
                </div>
                {alerts.length === 0 ? (
                  <button
                    type="button"
                    onClick={() =>
                      setDiagAlert({
                        code: 'green',
                        module: 'governance',
                        why: t('noRedAlerts'),
                        fix: '',
                      })
                    }
                  >
                    <StatusBadge ok label="VERT" />
                  </button>
                ) : (
                  <button type="button" onClick={() => setDiagAlert(alerts[0])}>
                    <StatusBadge ok={false} label={`ROUGE (${alerts.length})`} />
                  </button>
                )}
              </div>

              <p className="mt-3 text-2xl font-bold text-slate-900 tabular-nums">
                {formatFcfa(acc.balance)}
              </p>

              <div className="mt-4 space-y-1.5 border-t border-slate-100 pt-3">
                <div className="flex items-center gap-1.5 text-xs">
                  {acc.pastor_signatory ? (
                    <CheckCircle2 size={14} className="text-green-600" />
                  ) : (
                    <XCircle size={14} className="text-red-600" />
                  )}
                  <span className="text-slate-700">{t('pastorSignatory')}</span>
                </div>
                <div className="flex items-center gap-1.5 text-xs">
                  {acc.associate_signatory ? (
                    <CheckCircle2 size={14} className="text-green-600" />
                  ) : (
                    <XCircle size={14} className="text-red-600" />
                  )}
                  <span className="text-slate-700">{t('associateSignatory')}</span>
                </div>
                {(acc.cmc_vice_signatory || acc.other_signatory) && (
                  <div className="flex items-center gap-1.5 text-xs">
                    <XCircle size={14} className="text-red-600" />
                    <span className="text-red-700 font-medium">
                      {acc.cmc_vice_signatory
                        ? t('cmcViceSignatory')
                        : `${t('otherSignatory')}: ${acc.other_signatory}`}
                    </span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-xs">
                  {acc.joint_three_signatures ? (
                    <CheckCircle2 size={14} className="text-green-600" />
                  ) : (
                    <XCircle size={14} className="text-red-600" />
                  )}
                  <span className="text-slate-700">{t('jointThree')}</span>
                </div>
              </div>

              <div className="mt-4 flex gap-2">
                <Button variant="secondary" small onClick={() => setEditing(acc)}>
                  {t('edit')}
                </Button>
                {alerts.length > 0 && (
                  <Button variant="danger" small onClick={() => setDiagAlert(alerts[0])}>
                    {t('diagnostic')}
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing ? t(editing.account_key) : ''}
      >
        {editing && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <Field label={t('bankName')}>
                <input
                  className={INPUT_CLASS}
                  value={editing.bank_name}
                  onChange={(e) => setEditing({ ...editing, bank_name: e.target.value })}
                />
              </Field>
              <Field label={t('accountNumber')}>
                <input
                  className={INPUT_CLASS}
                  value={editing.account_number}
                  onChange={(e) => setEditing({ ...editing, account_number: e.target.value })}
                />
              </Field>
              <Field label={t('balance')}>
                <input
                  type="number"
                  className={INPUT_CLASS}
                  value={editing.balance}
                  onChange={(e) => setEditing({ ...editing, balance: Number(e.target.value) })}
                />
              </Field>
              {(editing.cmc_vice_signatory || editing.other_signatory) && (
                <Field label={t('otherSignatory')}>
                  <input
                    className={INPUT_CLASS}
                    value={editing.other_signatory}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        other_signatory: e.target.value,
                        cmc_vice_signatory:
                          e.target.value === '' ? editing.cmc_vice_signatory : editing.cmc_vice_signatory,
                      })
                    }
                  />
                </Field>
              )}
            </div>

            <div className="space-y-2 border-t border-slate-100 pt-3">
              <CheckRow
                checked={editing.pastor_signatory}
                onChange={(v) => setEditing({ ...editing, pastor_signatory: v })}
                label={t('pastorSignatory')}
              />
              <CheckRow
                checked={editing.associate_signatory}
                onChange={(v) => setEditing({ ...editing, associate_signatory: v })}
                label={t('associateSignatory')}
              />
              <CheckRow
                checked={editing.cmc_vice_signatory}
                onChange={(v) => setEditing({ ...editing, cmc_vice_signatory: v })}
                label={t('cmcViceSignatory')}
                danger
              />
              <CheckRow
                checked={editing.joint_three_signatures}
                onChange={(v) => setEditing({ ...editing, joint_three_signatures: v })}
                label={t('jointThree')}
              />
            </div>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setEditing(null)}>
                {t('cancel')}
              </Button>
              <Button
                onClick={() => {
                  updateAccount(editing.id, editing);
                  setEditing(null);
                }}
              >
                {t('save')}
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <AlertDiagnosticModal
        alert={diagAlert && diagAlert.code !== 'green' ? diagAlert : null}
        onClose={() => setDiagAlert(null)}
      />
    </div>
  );
}
