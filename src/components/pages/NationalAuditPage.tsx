import { useMemo, useState } from 'react';
import { AlertTriangle, Plus, ShieldAlert, Trash2 } from 'lucide-react';
import { useAudit } from '../../context/AuditContext';
import type { AuditAlert, RemarkSeverity } from '../../types';
import { runStationAudit } from '../../utils/auditEngine';
import {
  AlertDiagnosticModal,
  Button,
  Card,
  Field,
  INPUT_CLASS,
  Modal,
} from '../AuditUi';

export function NationalAuditPage() {
  const { data, lang, setActiveStationId, addRemark, deleteRemark, t } = useAudit();
  const [diagAlert, setDiagAlert] = useState<AuditAlert | null>(null);
  const [remarkStationId, setRemarkStationId] = useState<string | null>(null);
  const [remarkFr, setRemarkFr] = useState('');
  const [remarkEn, setRemarkEn] = useState('');
  const [severity, setSeverity] = useState<RemarkSeverity>('warning');

  const stationSummaries = useMemo(
    () =>
      data.stations.map((station) => ({
        station,
        audit: runStationAudit(data, station, lang),
      })),
    [data, lang],
  );

  const nationalAverage = Math.round(
    stationSummaries.reduce((sum, item) => sum + item.audit.score, 0) /
      Math.max(stationSummaries.length, 1),
  );

  const handleSaveRemark = () => {
    if (!remarkStationId || (!remarkFr && !remarkEn)) return;
    addRemark({
      station_id: remarkStationId,
      period_month: null,
      remark_fr: remarkFr,
      remark_en: remarkEn,
      severity,
      locked: false,
    });
    setRemarkStationId(null);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('nationalDashboard')}</h1>
          <p className="text-sm text-slate-500">
            {lang === 'fr'
              ? `Moyenne nationale : ${nationalAverage}% · ${stationSummaries.length} stations`
              : `National average: ${nationalAverage}% · ${stationSummaries.length} stations`}
          </p>
        </div>
      </div>

      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-4">
        {stationSummaries.map(({ station, audit }) => {
          const badgeColor =
            audit.status === 'green'
              ? '#16A34A'
              : audit.status === 'orange'
              ? '#F97316'
              : '#DC2626';
          const remarks = data.auditRemarks.filter((r) => r.station_id === station.id);

          return (
            <Card key={station.id} className="p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-bold text-slate-900">{station.name}</p>
                  <p className="text-xs text-slate-500">{station.district}</p>
                </div>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-white"
                  style={{ backgroundColor: badgeColor }}
                >
                  <ShieldAlert size={12} /> {audit.score}%
                </span>
              </div>

              <div className="mt-4 h-2 rounded-full overflow-hidden" style={{ background: '#e2e8f0' }}>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${audit.score}%`, backgroundColor: badgeColor }}
                />
              </div>

              <div className="mt-3 flex items-center justify-between text-xs text-slate-600">
                <span>
                  <AlertTriangle size={12} className="inline text-red-600" /> {audit.alerts.length}{' '}
                  {t('alerts').toLowerCase()}
                </span>
                <button
                  type="button"
                  className="font-semibold text-slate-900 hover:underline"
                  onClick={() => {
                    setActiveStationId(station.id);
                    setDiagAlert(
                      audit.alerts[0] ?? {
                        code: 'green',
                        module: 'governance',
                        why: t('noRedAlerts'),
                        fix: '',
                      },
                    );
                  }}
                >
                  {t('view')} →
                </button>
              </div>

              <div className="mt-3 border-t border-slate-100 pt-3">
                <p className="text-[11px] font-semibold uppercase text-slate-400">
                  {t('remarks')}
                </p>
                <ul className="mt-1 space-y-1">
                  {remarks.map((rem) => (
                    <li
                      key={rem.id}
                      className="flex items-start justify-between gap-2 text-xs text-slate-700"
                    >
                      <span>
                        <span
                          className={`inline-block w-1.5 h-1.5 rounded-full mr-1.5 ${
                            rem.severity === 'critical'
                              ? 'bg-red-600'
                              : rem.severity === 'warning'
                              ? 'bg-orange-500'
                              : 'bg-slate-400'
                          }`}
                        />
                        {lang === 'fr' ? rem.remark_fr : rem.remark_en}
                      </span>
                      <button
                        type="button"
                        className="text-slate-400 hover:text-red-600"
                        onClick={() => deleteRemark(rem.id)}
                      >
                        <Trash2 size={12} />
                      </button>
                    </li>
                  ))}
                  {remarks.length === 0 && (
                    <li className="text-xs text-slate-400">{t('none')}</li>
                  )}
                </ul>
                <Button
                  variant="secondary"
                  small
                  className="mt-2"
                  onClick={() => {
                    setRemarkStationId(station.id);
                    setRemarkFr('');
                    setRemarkEn('');
                    setSeverity('warning');
                  }}
                >
                  <Plus size={12} /> {t('addRemark')}
                </Button>
              </div>
            </Card>
          );
        })}
      </div>

      <Modal
        open={remarkStationId !== null}
        onClose={() => setRemarkStationId(null)}
        title={t('addRemark')}
      >
        <div className="space-y-4">
          <Field label={`${t('remarks')} (FR)`}>
            <textarea
              className={INPUT_CLASS}
              rows={3}
              value={remarkFr}
              onChange={(e) => setRemarkFr(e.target.value)}
            />
          </Field>
          <Field label={`${t('remarks')} (EN)`}>
            <textarea
              className={INPUT_CLASS}
              rows={3}
              value={remarkEn}
              onChange={(e) => setRemarkEn(e.target.value)}
            />
          </Field>
          <Field label={t('severityInfo')}>
            <select
              className={INPUT_CLASS}
              value={severity}
              onChange={(e) => setSeverity(e.target.value as RemarkSeverity)}
            >
              <option value="info">{t('severityInfo')}</option>
              <option value="warning">{t('severityWarning')}</option>
              <option value="critical">{t('severityCritical')}</option>
            </select>
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setRemarkStationId(null)}>
              {t('cancel')}
            </Button>
            <Button onClick={handleSaveRemark}>{t('save')}</Button>
          </div>
        </div>
      </Modal>

      <AlertDiagnosticModal
        alert={diagAlert && diagAlert.code !== 'green' ? diagAlert : null}
        onClose={() => setDiagAlert(null)}
      />
    </div>
  );
}
