import { useMemo } from 'react';
import { Printer } from 'lucide-react';
import { useAudit } from '../../context/AuditContext';
import { formatFcfa, runStationAudit } from '../../utils/auditEngine';
import { Button } from '../AuditUi';

export function AuditMemoPage() {
  const { data, activeStation, lang, isAdmin, t } = useAudit();

  const station = isAdmin ? activeStation ?? data.stations[0] : activeStation;
  const audit = useMemo(
    () => (station ? runStationAudit(data, station, lang) : null),
    [data, station, lang],
  );

  if (!station || !audit) return null;

  const accounts = data.bankAccounts
    .filter((a) => a.station_id === station.id)
    .sort((a, b) => a.account_key.localeCompare(b.account_key));
  const currentMonth = `${new Date().toISOString().slice(0, 7)}-01`;
  const reconciliations = data.reconciliations.filter(
    (r) => r.station_id === station.id && r.period_month === currentMonth,
  );
  const remarks = data.auditRemarks.filter((r) => r.station_id === station.id);
  const generatedOn = new Date().toLocaleDateString(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
  const color =
    audit.status === 'green' ? '#16A34A' : audit.status === 'orange' ? '#F97316' : '#DC2626';

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between print:hidden">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('auditMemo')}</h1>
          <p className="text-sm text-slate-500">{station.name}</p>
        </div>
        <Button onClick={() => window.print()}>
          <Printer size={16} /> {t('print')}
        </Button>
      </div>

      <div
        id="audit-memo"
        className="bg-white border border-slate-300 rounded-lg p-8 sm:p-12 max-w-4xl mx-auto text-slate-900"
      >
        <div className="text-center border-b-2 border-slate-900 pb-6">
          <div className="flex items-center justify-center gap-3">
            <div className="w-12 h-12 rounded-full border-2 border-slate-900 flex items-center justify-center font-black text-lg">
              WCI
            </div>
            <div className="text-left">
              <p className="text-lg font-black uppercase tracking-wide">
                Winners Chapel International
              </p>
              <p className="text-xs uppercase tracking-widest text-slate-600">
                Côte d&apos;Ivoire — {t('memoTitle')}
              </p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-3 text-left text-xs gap-4">
            <div>
              <p className="font-semibold text-slate-500 uppercase">{t('station')}</p>
              <p className="font-bold">{station.name}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-500 uppercase">{t('district')}</p>
              <p className="font-bold">{station.district}</p>
            </div>
            <div>
              <p className="font-semibold text-slate-500 uppercase">{t('memoGeneratedOn')}</p>
              <p className="font-bold">{generatedOn}</p>
            </div>
          </div>
        </div>

        <section className="mt-8">
          <h2 className="font-bold uppercase text-sm tracking-wide border-b border-slate-300 pb-1">
            {t('memoSection1')}
          </h2>
          <div className="mt-4 flex items-center gap-8">
            <div
              className="w-24 h-24 rounded-full flex items-center justify-center"
              style={{
                background: `conic-gradient(${color} ${(audit.score / 100) * 360}deg, #e2e8f0 0deg)`,
              }}
            >
              <div
                className="w-16 h-16 bg-white rounded-full flex items-center justify-center font-black"
                style={{ color }}
              >
                {audit.score}%
              </div>
            </div>
            <div className="text-sm space-y-1">
              <p>
                <span className="font-semibold">{t('activeRedAlerts')}:</span> {audit.alerts.length}
              </p>
              <p>
                <span className="font-semibold">{t('status')}:</span>{' '}
                {audit.status === 'green' ? t('green') : t('red')}
              </p>
              <p>
                <span className="font-semibold">{lang === 'fr' ? 'Période' : 'Period'}:</span>{' '}
                {currentMonth.slice(0, 7)}
              </p>
            </div>
          </div>
        </section>

        <section className="mt-8">
          <h2 className="font-bold uppercase text-sm tracking-wide border-b border-slate-300 pb-1">
            {t('memoSection2')}
          </h2>
          {audit.alerts.length === 0 ? (
            <p className="mt-3 text-sm text-green-800 font-medium">{t('memoNoAlerts')}</p>
          ) : (
            <ol className="mt-3 space-y-2 list-decimal list-inside text-sm">
              {audit.alerts.map((al, idx) => (
                <li key={`${al.code}-${idx}`}>
                  <span className="font-semibold">{t(al.code)}</span>
                  {al.accountKey && <span className="text-slate-500"> — {t(al.accountKey)}</span>}
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="mt-8">
          <h2 className="font-bold uppercase text-sm tracking-wide border-b border-slate-300 pb-1">
            {t('memoSection3')}
          </h2>
          <table className="mt-3 w-full text-xs border border-slate-300">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="border border-slate-300 px-2 py-1.5">{t('accounts')}</th>
                <th className="border border-slate-300 px-2 py-1.5">{t('bankName')}</th>
                <th className="border border-slate-300 px-2 py-1.5">{t('balance')}</th>
                <th className="border border-slate-300 px-2 py-1.5">{t('signatories')}</th>
                <th className="border border-slate-300 px-2 py-1.5">3 signatures</th>
                <th className="border border-slate-300 px-2 py-1.5">{t('status')}</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((acc) => {
                const ok = audit.accountChecks[acc.account_key].green;
                return (
                  <tr key={acc.id}>
                    <td className="border border-slate-300 px-2 py-1.5 font-medium">
                      {t(acc.account_key)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">{acc.bank_name}</td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right tabular-nums">
                      {formatFcfa(acc.balance)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5">
                      {acc.pastor_signatory ? 'P ✓' : 'P ✗'} / {acc.associate_signatory ? 'A ✓' : 'A ✗'}
                      {acc.cmc_vice_signatory || acc.other_signatory ? ' ⚠' : ''}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-center">
                      {acc.joint_three_signatures ? '✓' : '✗'}
                    </td>
                    <td
                      className={`border border-slate-300 px-2 py-1.5 text-center font-bold ${
                        ok ? 'text-green-700' : 'text-red-700'
                      }`}
                    >
                      {ok ? 'VERT' : 'ROUGE'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="mt-8">
          <h2 className="font-bold uppercase text-sm tracking-wide border-b border-slate-300 pb-1">
            {t('memoSection4')}
          </h2>
          <table className="mt-3 w-full text-xs border border-slate-300">
            <thead>
              <tr className="bg-slate-100 text-left">
                <th className="border border-slate-300 px-2 py-1.5">{t('accounts')}</th>
                <th className="border border-slate-300 px-2 py-1.5 text-right">
                  {t('calculatedBalance')}
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-right">
                  {t('statementBalance')}
                </th>
                <th className="border border-slate-300 px-2 py-1.5 text-right">{t('variance')}</th>
              </tr>
            </thead>
            <tbody>
              {reconciliations.map((rec) => {
                const theoretical =
                  rec.opening_balance +
                  rec.cash_deposits +
                  rec.transfers_in +
                  rec.capitalized_interest -
                  rec.transfers_out -
                  rec.withdrawals -
                  rec.bank_charges;
                const variance = theoretical - rec.statement_closing_balance;
                return (
                  <tr key={rec.id}>
                    <td className="border border-slate-300 px-2 py-1.5 font-medium">
                      {t(rec.account_key)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right tabular-nums">
                      {formatFcfa(theoretical)}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 text-right tabular-nums">
                      {formatFcfa(rec.statement_closing_balance)}
                    </td>
                    <td
                      className={`border border-slate-300 px-2 py-1.5 text-right tabular-nums font-bold ${
                        variance === 0 ? 'text-green-700' : 'text-red-700'
                      }`}
                    >
                      {formatFcfa(variance)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>

        <section className="mt-8">
          <h2 className="font-bold uppercase text-sm tracking-wide border-b border-slate-300 pb-1">
            {t('memoSection5')}
          </h2>
          {remarks.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">—</p>
          ) : (
            <ul className="mt-3 space-y-1.5 text-sm list-disc list-inside">
              {remarks.map((rem) => (
                <li key={rem.id}>{lang === 'fr' ? rem.remark_fr : rem.remark_en}</li>
              ))}
            </ul>
          )}
        </section>

        <div className="mt-12 grid grid-cols-2 gap-16 text-xs">
          <div>
            <div className="border-t border-slate-400 pt-2 font-semibold">
              {t('memoStationSign')}
            </div>
          </div>
          <div>
            <div className="border-t border-slate-400 pt-2 font-semibold">
              {t('memoSignature')}
            </div>
          </div>
        </div>

        <p className="mt-10 text-center text-[10px] text-slate-400">{t('memoFooter')}</p>
      </div>
    </div>
  );
}
