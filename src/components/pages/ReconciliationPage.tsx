import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Eye,
  FileText,
  Plus,
  Printer,
  Trash2,
} from 'lucide-react';
import { useAudit } from '../../context/AuditContext';
import { ACCOUNT_KEYS, type AccountKey, type AuditAlert, type ReconciliationRecord } from '../../types';
import { formatFcfa, formatMonthLabel, runStationAudit } from '../../utils/auditEngine';
import {
  AlertDiagnosticModal,
  Button,
  Card,
  Field,
  INPUT_CLASS,
  Modal,
} from '../AuditUi';

function getMonthBounds(ym: string): { start: string; end: string } {
  const [yStr, mStr] = ym.split('-');
  const y = Number(yStr) || new Date().getUTCFullYear();
  const m = Number(mStr) || new Date().getUTCMonth() + 1;
  const lastDay = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return {
    start: `${yStr}-${mStr}-01`,
    end: `${yStr}-${mStr}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function ReconciliationPage() {
  const {
    data,
    activeStation,
    lang,
    isAdmin,
    upsertReconciliation,
    addStatementLine,
    updateStatementLine,
    deleteStatementLine,
    t,
  } = useAudit();
  const currentMonth = `${new Date().toISOString().slice(0, 7)}-01`;
  const defaultYm = currentMonth.slice(0, 7);
  const defaultBounds = getMonthBounds(defaultYm);

  const [diagAlert, setDiagAlert] = useState<AuditAlert | null>(null);
  const [selectedAccount, setSelectedAccount] = useState<AccountKey>('pool');
  const [statementModalOpen, setStatementModalOpen] = useState(false);
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewMonth, setPreviewMonth] = useState(defaultYm);
  const [previewStart, setPreviewStart] = useState(defaultBounds.start);
  const [previewEnd, setPreviewEnd] = useState(defaultBounds.end);
  const [newLine, setNewLine] = useState({
    line_date: new Date().toISOString().slice(0, 10),
    label: '',
    debit: 0,
    credit: 0,
  });

  const station = isAdmin ? activeStation ?? data.stations[0] : activeStation;
  const audit = useMemo(
    () => (station ? runStationAudit(data, station, lang) : null),
    [data, station, lang],
  );

  if (!station || !audit) return null;

  const monthRecons = data.reconciliations
    .filter((r) => r.station_id === station.id && r.period_month === currentMonth)
    .sort((a, b) => a.account_key.localeCompare(b.account_key));

  const currentRecon: ReconciliationRecord =
    monthRecons.find((r) => r.account_key === selectedAccount) ?? {
      id: `${station.id}-rec-${selectedAccount}-${currentMonth.slice(0, 7)}`,
      station_id: station.id,
      account_key: selectedAccount,
      period_month: currentMonth,
      opening_balance: 0,
      cash_deposits: 0,
      transfers_in: 0,
      capitalized_interest: 0,
      transfers_out: 0,
      withdrawals: 0,
      bank_charges: 0,
      statement_closing_balance: 0,
    };

  const lines = data.statementLines
    .filter(
      (l) =>
        l.station_id === station.id &&
        l.account_key === selectedAccount &&
        l.period_month === currentMonth,
    )
    .sort((a, b) => a.line_date.localeCompare(b.line_date));

  const calcTheoretical = (rec: ReconciliationRecord) =>
    rec.opening_balance +
    rec.cash_deposits +
    rec.transfers_in +
    rec.capitalized_interest -
    rec.transfers_out -
    rec.withdrawals -
    rec.bank_charges;

  let running = currentRecon.opening_balance;
  const linesWithBalance = lines.map((line) => {
    running += line.credit - line.debit;
    return { line, balance: running };
  });
  const statementClosing = linesWithBalance.length
    ? linesWithBalance[linesWithBalance.length - 1].balance
    : currentRecon.opening_balance;

  const handleAddLine = () => {
    if (!newLine.label) return;
    addStatementLine({
      station_id: station.id,
      account_key: selectedAccount,
      period_month: currentMonth,
      line_date: newLine.line_date,
      label: newLine.label,
      debit: newLine.debit,
      credit: newLine.credit,
    });
    setNewLine({
      line_date: newLine.line_date,
      label: '',
      debit: 0,
      credit: 0,
    });
  };

  const handleSaveStatement = () => {
    const totalCredit = lines.reduce((sum, l) => sum + l.credit, 0);
    const totalDebit = lines.reduce((sum, l) => sum + l.debit, 0);
    upsertReconciliation({
      ...currentRecon,
      cash_deposits: totalCredit,
      withdrawals: totalDebit,
      statement_closing_balance: statementClosing,
    });
    setStatementModalOpen(false);
  };

  const openPreviewModal = () => {
    const bounds = getMonthBounds(defaultYm);
    setPreviewMonth(defaultYm);
    setPreviewStart(bounds.start);
    setPreviewEnd(bounds.end);
    setPreviewModalOpen(true);
  };

  const handlePreviewMonthChange = (ym: string) => {
    if (!ym) return;
    setPreviewMonth(ym);
    const bounds = getMonthBounds(ym);
    setPreviewStart(bounds.start);
    setPreviewEnd(bounds.end);
  };

  const selectedBankAccount = data.bankAccounts.find(
    (a) => a.station_id === station.id && a.account_key === selectedAccount,
  );
  const previewMonthPeriod = `${previewMonth}-01`;
  const previewMonthBounds = getMonthBounds(previewMonth);
  const previewRecon: ReconciliationRecord =
    data.reconciliations.find(
      (r) =>
        r.station_id === station.id &&
        r.account_key === selectedAccount &&
        r.period_month === previewMonthPeriod,
    ) ?? {
      id: `${station.id}-rec-${selectedAccount}-${previewMonth}`,
      station_id: station.id,
      account_key: selectedAccount,
      period_month: previewMonthPeriod,
      opening_balance: 0,
      cash_deposits: 0,
      transfers_in: 0,
      capitalized_interest: 0,
      transfers_out: 0,
      withdrawals: 0,
      bank_charges: 0,
      statement_closing_balance: 0,
    };

  const allAccountLines = data.statementLines
    .filter((l) => l.station_id === station.id && l.account_key === selectedAccount)
    .sort((a, b) => a.line_date.localeCompare(b.line_date));

  const isFullPreviewMonth =
    previewStart === previewMonthBounds.start && previewEnd === previewMonthBounds.end;

  const monthAllLines = allAccountLines.filter(
    (l) =>
      l.period_month === previewMonthPeriod ||
      (l.line_date >= previewMonthBounds.start && l.line_date <= previewMonthBounds.end),
  );

  const previewLines = allAccountLines.filter((l) => {
    if (previewStart && l.line_date < previewStart) return false;
    if (previewEnd && l.line_date > previewEnd) return false;
    return true;
  });

  const priorInMonthDelta = monthAllLines
    .filter((l) => previewStart && l.line_date < previewStart)
    .reduce((sum, l) => sum + l.credit - l.debit, 0);

  const previewOpening = previewRecon.opening_balance + priorInMonthDelta;
  let previewRunning = previewOpening;
  const previewLinesWithBalance = previewLines.map((line) => {
    previewRunning += line.credit - line.debit;
    return { line, balance: previewRunning };
  });
  const previewTotalDebit = previewLines.reduce((sum, l) => sum + l.debit, 0);
  const previewTotalCredit = previewLines.reduce((sum, l) => sum + l.credit, 0);
  const previewClosing = previewRunning;

  const monthTotalCredit = monthAllLines.reduce((sum, l) => sum + l.credit, 0);
  const monthTotalDebit = monthAllLines.reduce((sum, l) => sum + l.debit, 0);
  const monthClosing =
    previewRecon.opening_balance +
    monthAllLines.reduce((sum, l) => sum + l.credit - l.debit, 0);

  const isStatementSynced =
    previewRecon.cash_deposits === monthTotalCredit &&
    previewRecon.withdrawals === monthTotalDebit &&
    previewRecon.statement_closing_balance === monthClosing;

  const handleApplyPreviewUpdates = () => {
    upsertReconciliation({
      ...previewRecon,
      cash_deposits: monthTotalCredit,
      withdrawals: monthTotalDebit,
      statement_closing_balance: monthClosing,
    });
  };

  const theoreticalVal = calcTheoretical(currentRecon);
  const variance = theoreticalVal - currentRecon.statement_closing_balance;

  const previewTheoretical = calcTheoretical(previewRecon);
  const previewVariance = previewTheoretical - previewRecon.statement_closing_balance;

  const formatShortDate = (iso: string) => {
    if (!iso) return '—';
    const d = new Date(`${iso}T00:00:00Z`);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB');
  };

  return (
    <div className="space-y-6">
      <div className={previewModalOpen || statementModalOpen ? 'space-y-6 print:hidden' : 'space-y-6'}>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t('reconciliation')}</h1>
        <p className="text-sm text-slate-500">
          {station.name} · {formatMonthLabel(currentMonth, lang)}
        </p>
      </div>

      <div className="flex flex-wrap gap-2">
        {ACCOUNT_KEYS.map((key) => {
          const rec = monthRecons.find((r) => r.account_key === key);
          const calc = rec ? calcTheoretical(rec) : 0;
          const diff = rec ? calc - rec.statement_closing_balance : 0;
          const ok = rec ? diff === 0 : true;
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
                {rec ? formatFcfa(rec.statement_closing_balance) : '—'}
              </span>
            </button>
          );
        })}
      </div>

      <Card className={`p-5 ${variance === 0 ? '' : 'border-red-300'}`}>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500 font-medium">
              {t('balance')} — {t(selectedAccount)} · {formatMonthLabel(currentMonth, lang)}
            </p>
            <div className="mt-2 grid grid-cols-3 gap-6 text-sm">
              <div>
                <p className="text-xs text-slate-500">{t('calculatedBalance')}</p>
                <p className="font-bold tabular-nums">{formatFcfa(theoreticalVal)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{t('statementBalance')}</p>
                <p className="font-bold tabular-nums">
                  {formatFcfa(currentRecon.statement_closing_balance)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">{t('variance')}</p>
                <p
                  className={`font-bold tabular-nums ${
                    variance === 0 ? 'text-green-700' : 'text-red-700'
                  }`}
                >
                  {formatFcfa(variance)}
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {variance === 0 ? (
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-green-700">
                <CheckCircle2 size={16} /> VERT
              </span>
            ) : (
              <button
                type="button"
                onClick={() =>
                  setDiagAlert({
                    code: 'alertReconMismatch',
                    module: 'reconciliation',
                    accountKey: currentRecon.account_key,
                    why: t('alertReconMismatchWhy'),
                    fix: t('alertReconMismatchFix'),
                    refId: currentRecon.id,
                  })
                }
                className="inline-flex items-center gap-1 text-sm font-semibold text-red-700 hover:underline"
              >
                <AlertTriangle size={16} /> ROUGE
              </button>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="secondary" onClick={openPreviewModal}>
                <Eye size={16} /> {t('preview')}
              </Button>
              <Button
                onClick={() => {
                  setStatementModalOpen(true);
                  setNewLine({
                    line_date: newLine.line_date,
                    label: '',
                    debit: 0,
                    credit: 0,
                  });
                }}
              >
                <FileText size={16} /> {t('miniStatement')}
              </Button>
            </div>
          </div>
        </div>
      </Card>

      <Card className="p-5">
        <p className="text-sm font-semibold text-slate-800 mb-3">{t('openingBalance')}</p>
        <div className="flex items-end gap-3">
          <Field label={`${t('openingBalance')} (${t(selectedAccount)})`}>
            <input
              type="number"
              className={INPUT_CLASS}
              value={currentRecon.opening_balance}
              onChange={(e) =>
                upsertReconciliation({
                  ...currentRecon,
                  opening_balance: Number(e.target.value),
                })
              }
            />
          </Field>
        </div>
      </Card>
      </div>

      <Modal
        open={statementModalOpen}
        onClose={() => setStatementModalOpen(false)}
        title={`${t('miniStatement')} — ${t(selectedAccount)}`}
        wide
        printable
      >
        <div>
          <p className="text-sm text-slate-600 print:hidden">{t('statementIntro')}</p>

          <div className="mt-4 print:mt-0 rounded-lg border border-slate-300 overflow-hidden">
            <div className="bg-slate-900 text-white px-4 py-3 flex items-center justify-between">
              <div>
                <p className="text-xs uppercase tracking-widest text-slate-300">WCI Audit-Guard</p>
                <p className="font-bold text-sm">
                  {t('miniStatement')} — {t(selectedAccount)} · {formatMonthLabel(currentMonth, lang)}
                </p>
              </div>
              <p className="text-xs text-slate-300">{station.name}</p>
            </div>

            <table className="w-full text-xs">
              <thead>
                <tr className="bg-slate-100 text-left uppercase tracking-wide text-slate-500">
                  <th className="px-3 py-2 font-medium">{t('statementHeaderDate')}</th>
                  <th className="px-3 py-2 font-medium">{t('statementHeaderLabel')}</th>
                  <th className="px-3 py-2 font-medium text-right">{t('statementHeaderDebit')}</th>
                  <th className="px-3 py-2 font-medium text-right">{t('statementHeaderCredit')}</th>
                  <th className="px-3 py-2 font-medium text-right">{t('runningBalance')}</th>
                  <th className="px-3 py-2 print:hidden" />
                </tr>
              </thead>
              <tbody>
                <tr className="border-t border-slate-200 bg-slate-50">
                  <td className="px-3 py-2 text-slate-500" colSpan={4}>
                    {t('openingBalance')}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums font-semibold">
                    {formatFcfa(currentRecon.opening_balance)}
                  </td>
                  <td className="print:hidden" />
                </tr>

                {linesWithBalance.map(({ line, balance }) => (
                  <tr key={line.id} className="border-t border-slate-100">
                    <td className="px-3 py-2 whitespace-nowrap text-slate-600">{line.line_date}</td>
                    <td className="px-3 py-2 text-slate-800">
                      <input
                        className="w-full bg-transparent border-b border-transparent hover:border-slate-200 focus:border-slate-900 focus:outline-none"
                        value={line.label}
                        onChange={(e) => updateStatementLine(line.id, { label: e.target.value })}
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        className="w-24 text-right tabular-nums bg-transparent border-b border-transparent hover:border-slate-200 focus:border-slate-900 focus:outline-none"
                        value={line.debit || ''}
                        placeholder="0"
                        onChange={(e) =>
                          updateStatementLine(line.id, { debit: Number(e.target.value) || 0 })
                        }
                      />
                    </td>
                    <td className="px-3 py-2 text-right">
                      <input
                        type="number"
                        className="w-24 text-right tabular-nums bg-transparent border-b border-transparent hover:border-slate-200 focus:border-slate-900 focus:outline-none"
                        value={line.credit || ''}
                        placeholder="0"
                        onChange={(e) =>
                          updateStatementLine(line.id, { credit: Number(e.target.value) || 0 })
                        }
                      />
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-semibold">
                      {formatFcfa(balance)}
                    </td>
                    <td className="px-3 py-2 text-right print:hidden">
                      <button
                        type="button"
                        onClick={() => deleteStatementLine(line.id)}
                        className="text-slate-400 hover:text-red-600"
                        title={t('delete')}
                      >
                        <Trash2 size={13} />
                      </button>
                    </td>
                  </tr>
                ))}

                <tr className="border-t border-slate-200 bg-slate-50 print:hidden">
                  <td className="px-3 py-2">
                    <input
                      type="date"
                      className="rounded border border-slate-200 px-1.5 py-1"
                      value={newLine.line_date}
                      onChange={(e) => setNewLine({ ...newLine, line_date: e.target.value })}
                    />
                  </td>
                  <td className="px-3 py-2">
                    <input
                      className="w-full rounded border border-slate-200 px-1.5 py-1"
                      placeholder={t('statementHeaderLabel')}
                      value={newLine.label}
                      onChange={(e) => setNewLine({ ...newLine, label: e.target.value })}
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      className="w-24 text-right rounded border border-slate-200 px-1.5 py-1"
                      value={newLine.debit || ''}
                      placeholder="0"
                      onChange={(e) =>
                        setNewLine({ ...newLine, debit: Number(e.target.value) || 0 })
                      }
                    />
                  </td>
                  <td className="px-3 py-2 text-right">
                    <input
                      type="number"
                      className="w-24 text-right rounded border border-slate-200 px-1.5 py-1"
                      value={newLine.credit || ''}
                      placeholder="0"
                      onChange={(e) =>
                        setNewLine({ ...newLine, credit: Number(e.target.value) || 0 })
                      }
                    />
                  </td>
                  <td />
                  <td className="px-3 py-2 text-right">
                    <Button small onClick={handleAddLine} disabled={!newLine.label}>
                      <Plus size={12} />
                    </Button>
                  </td>
                </tr>
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-slate-900 bg-slate-100">
                  <td className="px-3 py-3 font-bold" colSpan={4}>
                    {t('statementClosingLine')}
                  </td>
                  <td className="px-3 py-3 text-right font-black tabular-nums text-base">
                    {formatFcfa(statementClosing)}
                  </td>
                  <td className="print:hidden" />
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 print:hidden">
            <p className="text-xs text-slate-500">
              {t('calculatedBalance')}:{' '}
              <span className="font-bold tabular-nums">{formatFcfa(statementClosing)}</span> ·{' '}
              {t('variance')}:{' '}
              <span
                className={`font-bold tabular-nums ${
                  statementClosing === currentRecon.statement_closing_balance
                    ? 'text-green-700'
                    : 'text-red-700'
                }`}
              >
                {formatFcfa(statementClosing - currentRecon.statement_closing_balance)}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="secondary"
                small
                onClick={() => {
                  setStatementModalOpen(false);
                  openPreviewModal();
                }}
              >
                <Eye size={13} /> {t('preview')}
              </Button>
              <Button variant="secondary" small onClick={() => window.print()}>
                <Printer size={13} /> {t('print')}
              </Button>
              <Button onClick={handleSaveStatement}>{t('save')}</Button>
            </div>
          </div>
        </div>
      </Modal>

      <Modal
        open={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        title={
          <span className="flex items-center gap-2">
            <Eye size={18} className="text-slate-700" />
            {t('previewTitle')}
          </span>
        }
        wide
        printable
      >
        <div className="space-y-4">
          {/* Period selector & update status bar (hidden on print) */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3 print:hidden">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-600">
                <Calendar size={14} className="text-slate-500" />
                {t('previewPeriod')}
              </p>
              <Button
                variant="ghost"
                small
                onClick={() => handlePreviewMonthChange(previewMonth)}
                disabled={isFullPreviewMonth}
              >
                {t('resetPeriod')}
              </Button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label={t('month')}>
                <input
                  type="month"
                  aria-label={t('month')}
                  className={INPUT_CLASS}
                  value={previewMonth}
                  onChange={(e) => handlePreviewMonthChange(e.target.value)}
                />
              </Field>
              <Field label={t('periodFrom')}>
                <input
                  type="date"
                  aria-label={t('periodFrom')}
                  className={INPUT_CLASS}
                  value={previewStart}
                  max={previewEnd || undefined}
                  onChange={(e) => setPreviewStart(e.target.value)}
                />
              </Field>
              <Field label={t('periodTo')}>
                <input
                  type="date"
                  aria-label={t('periodTo')}
                  className={INPUT_CLASS}
                  value={previewEnd}
                  min={previewStart || undefined}
                  onChange={(e) => setPreviewEnd(e.target.value)}
                />
              </Field>
            </div>

            <div
              className={`flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${
                isStatementSynced
                  ? 'bg-green-50 border-green-200 text-green-800'
                  : 'bg-amber-50 border-amber-200 text-amber-900'
              }`}
            >
              <div className="flex items-center gap-2 font-medium">
                {isStatementSynced ? (
                  <CheckCircle2 size={15} className="text-green-700 shrink-0" />
                ) : (
                  <AlertTriangle size={15} className="text-amber-700 shrink-0" />
                )}
                <span>
                  <strong>{t('updateStatus')}: </strong>
                  {isStatementSynced ? t('statusSynced') : t('statusPendingSave')}
                </span>
              </div>
              {!isStatementSynced && (
                <Button small onClick={handleApplyPreviewUpdates}>
                  {t('applyAndSave')}
                </Button>
              )}
            </div>
          </div>

          {/* Printable Preview Sheet */}
          <div
            id="mini-statement-preview"
            className="rounded-lg border border-slate-300 bg-white overflow-hidden print:border-slate-400"
          >
            <div className="bg-slate-900 text-white px-5 py-4 flex flex-wrap items-center justify-between gap-3 print:bg-white print:text-slate-900 print:border-b-2 print:border-slate-900">
              <div>
                <p className="text-[11px] uppercase tracking-widest text-slate-300 print:text-slate-500">
                  Winners Chapel International Côte d&apos;Ivoire — WCI Audit-Guard
                </p>
                <h3 className="text-base font-bold mt-0.5">
                  {t('miniStatement')} — {t(selectedAccount)}
                </h3>
                <p className="text-xs text-slate-300 print:text-slate-600 mt-0.5">
                  {selectedBankAccount
                    ? `${selectedBankAccount.bank_name} · ${selectedBankAccount.account_number}`
                    : ''}
                </p>
              </div>
              <div className="text-left sm:text-right text-xs space-y-0.5">
                <p className="font-bold text-sm">{station.name}</p>
                <p className="text-slate-300 print:text-slate-600">
                  {t('previewPeriod')} : {formatShortDate(previewStart)} →{' '}
                  {formatShortDate(previewEnd)}
                </p>
                <p className="text-slate-400 print:text-slate-500">
                  {t('memoGeneratedOn')} {formatShortDate(new Date().toISOString().slice(0, 10))}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200 border-b border-slate-200 bg-slate-50 text-xs">
              <div className="p-3">
                <p className="text-slate-500">{t('openingBalance')}</p>
                <p className="font-bold tabular-nums text-slate-900 mt-0.5">
                  {formatFcfa(previewOpening)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-slate-500">{t('totalCredits')}</p>
                <p className="font-bold tabular-nums text-green-700 mt-0.5">
                  +{formatFcfa(previewTotalCredit)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-slate-500">{t('totalDebits')}</p>
                <p className="font-bold tabular-nums text-red-700 mt-0.5">
                  -{formatFcfa(previewTotalDebit)}
                </p>
              </div>
              <div className="p-3">
                <p className="text-slate-500">{t('periodClosingBalance')}</p>
                <p className="font-black tabular-nums text-slate-900 mt-0.5">
                  {formatFcfa(previewClosing)}
                </p>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead>
                  <tr className="bg-slate-100 text-left uppercase tracking-wide text-slate-600 border-b border-slate-200">
                    <th className="px-3 py-2 font-semibold">{t('statementHeaderDate')}</th>
                    <th className="px-3 py-2 font-semibold">{t('statementHeaderLabel')}</th>
                    <th className="px-3 py-2 font-semibold text-right">
                      {t('statementHeaderDebit')}
                    </th>
                    <th className="px-3 py-2 font-semibold text-right">
                      {t('statementHeaderCredit')}
                    </th>
                    <th className="px-3 py-2 font-semibold text-right">
                      {t('runningBalance')}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-slate-200 bg-slate-50/70">
                    <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                      {formatShortDate(previewStart)}
                    </td>
                    <td className="px-3 py-2 font-medium text-slate-700" colSpan={3}>
                      {t('openingBalance')}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums font-semibold text-slate-900">
                      {formatFcfa(previewOpening)}
                    </td>
                  </tr>

                  {previewLinesWithBalance.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-6 text-center text-slate-400 italic"
                      >
                        {t('noLinesInPeriod')}
                      </td>
                    </tr>
                  ) : (
                    previewLinesWithBalance.map(({ line, balance }) => (
                      <tr key={line.id} className="border-b border-slate-100">
                        <td className="px-3 py-2 whitespace-nowrap text-slate-600">
                          {formatShortDate(line.line_date)}
                        </td>
                        <td className="px-3 py-2 text-slate-800">{line.label}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-red-700">
                          {line.debit > 0 ? formatFcfa(line.debit) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-green-700">
                          {line.credit > 0 ? formatFcfa(line.credit) : '—'}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold text-slate-900">
                          {formatFcfa(balance)}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-900 bg-slate-100">
                    <td className="px-3 py-2.5 font-bold text-slate-900" colSpan={2}>
                      {t('periodClosingBalance')}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold text-red-700">
                      {formatFcfa(previewTotalDebit)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-bold text-green-700">
                      {formatFcfa(previewTotalCredit)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-black text-slate-900 text-sm">
                      {formatFcfa(previewClosing)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>

            <div className="px-4 py-3 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-4">
                <span>
                  {t('calculatedBalance')}:{' '}
                  <strong className="tabular-nums">{formatFcfa(previewTheoretical)}</strong>
                </span>
                <span>
                  {t('statementBalance')}:{' '}
                  <strong className="tabular-nums">
                    {formatFcfa(previewRecon.statement_closing_balance)}
                  </strong>
                </span>
                <span>
                  {t('variance')}:{' '}
                  <strong
                    className={`tabular-nums ${
                      previewVariance === 0 ? 'text-green-700' : 'text-red-700'
                    }`}
                  >
                    {formatFcfa(previewVariance)}
                  </strong>
                </span>
              </div>
              <span
                className={`font-bold ${
                  previewVariance === 0 ? 'text-green-700' : 'text-red-700'
                }`}
              >
                {previewVariance === 0 ? 'VERT' : 'ROUGE'}
              </span>
            </div>

            <div className="hidden print:grid grid-cols-2 gap-12 px-5 pt-8 pb-4 text-xs">
              <div className="border-t border-slate-400 pt-2 font-semibold">
                {t('memoStationSign')}
              </div>
              <div className="border-t border-slate-400 pt-2 font-semibold">
                {t('memoSignature')}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 print:hidden">
            <Button
              variant="secondary"
              small
              onClick={() => {
                setPreviewModalOpen(false);
                setStatementModalOpen(true);
              }}
            >
              <FileText size={13} /> {t('miniStatement')}
            </Button>
            <div className="flex gap-2">
              <Button variant="secondary" onClick={() => setPreviewModalOpen(false)}>
                {t('close')}
              </Button>
              <Button onClick={() => window.print()}>
                <Printer size={15} /> {t('print')}
              </Button>
            </div>
          </div>
        </div>
      </Modal>

      <AlertDiagnosticModal alert={diagAlert} onClose={() => setDiagAlert(null)} />
    </div>
  );
}
