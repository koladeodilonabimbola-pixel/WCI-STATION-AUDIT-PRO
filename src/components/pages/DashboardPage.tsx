import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Edit3,
  FileText,
  Phone,
  User,
} from 'lucide-react';
import { useAudit } from '../../context/AuditContext';
import { OFFICER_ROLES, type AuditAlert, type OfficerRole } from '../../types';
import { runStationAudit } from '../../utils/auditEngine';
import { recordSnapshot, loadSnapshots, type AuditSnapshot } from '../../services/wciService';
import {
  AlertDiagnosticModal,
  Button,
  Card,
  Field,
  INPUT_CLASS,
  Modal,
  SectionTitle,
} from '../AuditUi';

function ChurchOfficeCard() {
  const { data, activeStation, setOfficer, isAdmin, t } = useAudit();
  const [open, setOpen] = useState(false);

  const initialDraft = () =>
    Object.fromEntries(
      OFFICER_ROLES.map((roleKey) => {
        const officer = data.stationOfficers.find(
          (o) => o.station_id === activeStation?.id && o.role_key === roleKey,
        );
        return [
          roleKey,
          {
            full_name: officer?.full_name ?? '',
            contact: officer?.contact ?? '',
            detail: officer?.detail ?? '',
          },
        ];
      }),
    ) as Record<OfficerRole, { full_name: string; contact: string; detail: string }>;

  const [draft, setDraft] = useState(initialDraft);

  if (!activeStation) return null;

  const officers = OFFICER_ROLES.map((role) => ({
    role,
    officer:
      data.stationOfficers.find(
        (o) => o.station_id === activeStation.id && o.role_key === role,
      ) ?? null,
  }));

  const handleOpen = () => {
    setDraft(initialDraft());
    setOpen(true);
  };

  const handleSave = () => {
    for (const role of OFFICER_ROLES) {
      setOfficer(activeStation.id, role, draft[role]);
    }
    setOpen(false);
  };

  return (
    <Card className="p-6">
      <div className="flex items-center justify-between mb-4">
        <SectionTitle icon={<Building2 size={18} className="text-slate-500" />}>
          <span className="mb-0">{t('churchOffice')}</span>
        </SectionTitle>
        {isAdmin && (
          <Button variant="secondary" small onClick={handleOpen}>
            <Edit3 size={13} /> {t('editOffice')}
          </Button>
        )}
      </div>

      <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
        {officers.map(({ role, officer }) => (
          <div key={role} className="rounded-lg border border-slate-200 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              {t(role)}
            </p>
            {officer?.full_name ? (
              <>
                <p className="mt-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-800">
                  <User size={14} className="text-slate-400" /> {officer.full_name}
                </p>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-600">
                  <Phone size={14} className="text-slate-400" /> {officer.contact || '—'}
                </p>
                {role === 'other' && officer.detail && (
                  <p className="mt-1 text-xs text-slate-500 italic">{officer.detail}</p>
                )}
              </>
            ) : (
              <p className="mt-2 text-sm text-slate-400 italic">{t('none')}</p>
            )}
          </div>
        ))}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title={t('churchOffice')} wide>
        <div className="space-y-5">
          {OFFICER_ROLES.map((role) => (
            <div key={role} className="rounded-lg border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-3">
                {t(role)}
              </p>
              <div className="grid sm:grid-cols-3 gap-3">
                <Field label={t('officerFullName')}>
                  <input
                    className={INPUT_CLASS}
                    value={draft[role].full_name}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        [role]: { ...prev[role], full_name: e.target.value },
                      }))
                    }
                  />
                </Field>
                <Field label={t('officerContact')}>
                  <input
                    className={INPUT_CLASS}
                    value={draft[role].contact}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        [role]: { ...prev[role], contact: e.target.value },
                      }))
                    }
                  />
                </Field>
                {role === 'other' && (
                  <Field label={t('officerDetail')}>
                    <input
                      className={INPUT_CLASS}
                      value={draft[role].detail}
                      onChange={(e) =>
                        setDraft((prev) => ({
                          ...prev,
                          [role]: { ...prev[role], detail: e.target.value },
                        }))
                      }
                    />
                  </Field>
                )}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => setOpen(false)}>
            {t('cancel')}
          </Button>
          <Button onClick={handleSave}>{t('save')}</Button>
        </div>
      </Modal>
    </Card>
  );
}

export type PageKey =
  | 'dashboard'
  | 'governance'
  | 'collections'
  | 'expenses'
  | 'special'
  | 'reconciliation'
  | 'inventory'
  | 'national'
  | 'memo'
  | 'workflow';

export function DashboardPage({ setPage }: { setPage: (page: PageKey) => void }) {
  const { data, activeStation, lang, isAdmin, t } = useAudit();
  const [selectedAlert, setSelectedAlert] = useState<AuditAlert | null>(null);
  const [alertModuleFilter, setAlertModuleFilter] = useState<string>('all');

  const station = isAdmin ? activeStation ?? data.stations[0] : activeStation;
  const audit = useMemo(
    () => (station ? runStationAudit(data, station, lang) : null),
    [data, station, lang],
  );

  useEffect(() => {
    if (station && audit) {
      recordSnapshot(station.id, audit.score, audit.status);
    }
  }, [station?.id, audit?.score, audit?.status]);

  if (!station || !audit) return null;

  const color =
    audit.status === 'green' ? '#16A34A' : audit.status === 'orange' ? '#F97316' : '#DC2626';
  const deg = (audit.score / 100) * 360;
  const moduleLabels: Record<string, string> = {
    governance: 'governance',
    collections: 'collections',
    expenses: 'expenses',
    special: 'specialAccounts',
    reconciliation: 'reconciliation',
    inventory: 'inventory',
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{station.name}</h1>
        <p className="text-sm text-slate-500">
          {station.district} · {station.city}
        </p>
      </div>

      <ChurchOfficeCard />

      <div className="grid lg:grid-cols-5 gap-6">
        <Card className="lg:col-span-2 p-6">
          <p className="text-xs uppercase tracking-wide text-slate-500 font-medium">
            {t('auditReadiness')}
          </p>
          <div className="mt-4 flex items-center gap-6">
            <div
              className="relative w-32 h-32 rounded-full flex items-center justify-center shrink-0"
              style={{
                background: `conic-gradient(${color} ${deg}deg, #e2e8f0 ${deg}deg)`,
              }}
            >
              <div className="w-24 h-24 bg-white rounded-full flex items-center justify-center">
                <span className="text-2xl font-bold" style={{ color }}>
                  {audit.score}%
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <span
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-semibold text-white"
                style={{ backgroundColor: color }}
              >
                {audit.status === 'green' ? (
                  <CheckCircle2 size={15} />
                ) : (
                  <AlertTriangle size={15} />
                )}
                {audit.status === 'green' ? t('green') : t('red')}
              </span>
              <p className="text-sm text-slate-600">
                {t('activeRedAlerts')}:{' '}
                <span className="font-bold text-red-600">{audit.alerts.length}</span>
              </p>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-3 p-6">
          <SectionTitle icon={<AlertTriangle size={18} className="text-red-600" />}>
            {t('activeRedAlerts')}
          </SectionTitle>
          {audit.alerts.length === 0 ? (
            <p className="text-sm text-green-700 font-medium flex items-center gap-2">
              <CheckCircle2 size={16} /> {t('noRedAlerts')}
            </p>
          ) : (
            <>
              {audit.alerts.length > 5 && (
                <div className="mb-2">
                  <select
                    value={alertModuleFilter}
                    onChange={(e) => setAlertModuleFilter(e.target.value)}
                    className="text-xs border border-slate-300 rounded-lg px-2 py-1 bg-white text-slate-700"
                    aria-label="Filter alerts by module"
                  >
                    <option value="all">
                      {lang === 'fr' ? 'Tous les modules' : 'All modules'} ({audit.alerts.length})
                    </option>
                    {Array.from(new Set(audit.alerts.map((a) => a.module))).map((m) => (
                      <option key={m} value={m}>
                        {t(moduleLabels[m])} ({audit.alerts.filter((a) => a.module === m).length})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <ul className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {(alertModuleFilter === 'all'
                  ? audit.alerts
                  : audit.alerts.filter((a) => a.module === alertModuleFilter)
                ).map((al, idx) => (
                <li key={`${al.code}-${al.refId ?? idx}`}>
                  <button
                    type="button"
                    onClick={() => setSelectedAlert(al)}
                    className="w-full text-left flex items-center justify-between gap-3 rounded-lg border border-slate-200 px-3 py-2.5 hover:border-red-300 hover:bg-red-50 transition-colors group"
                  >
                    <span className="min-w-0">
                      <span className="block text-sm font-medium text-slate-800 truncate">
                        {t(al.code)}
                      </span>
                      {al.accountKey && (
                        <span className="block text-xs text-slate-500">{t(al.accountKey)}</span>
                      )}
                    </span>
                    <span className="flex items-center gap-1 text-xs font-semibold text-red-600 shrink-0 group-hover:translate-x-0.5 transition-transform">
                      {t('view')} <ArrowRight size={13} />
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            </>
          )}
        </Card>
      </div>

      <Card className="p-6">
        <SectionTitle>{t('moduleCompliance')}</SectionTitle>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {audit.moduleScores.map((ms) => {
            const pct = Math.round(((ms.total - Math.min(ms.failed, ms.total)) / ms.total) * 100);
            const barColor = pct === 100 ? '#16A34A' : pct >= 60 ? '#F97316' : '#DC2626';
            return (
              <div key={ms.module} className="rounded-lg border border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-medium text-slate-700">
                    {t(moduleLabels[ms.module])}
                  </p>
                  <span className="text-sm font-bold tabular-nums" style={{ color: barColor }}>
                    {pct}%
                  </span>
                </div>
                <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{ width: `${pct}%`, backgroundColor: barColor }}
                  />
                </div>
                {ms.failed > 0 && (
                  <p className="mt-1.5 text-xs text-red-600 font-medium">
                    {ms.failed} {lang === 'fr' ? 'alerte(s)' : 'alert(s)'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      <button
        type="button"
        onClick={() => setPage('memo')}
        className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
      >
        <FileText size={16} /> {t('auditMemo')}
      </button>

      <Card className="p-6">
        <SectionTitle>{lang === 'fr' ? 'Tendance de conformité' : 'Compliance trend'}</SectionTitle>
        <TrendChart stationId={station.id} />
      </Card>

      <AlertDiagnosticModal alert={selectedAlert} onClose={() => setSelectedAlert(null)} />
    </div>
  );
}

function TrendChart({ stationId }: { stationId: string }) {
  const snaps = loadSnapshots()
    .filter((s: AuditSnapshot) => s.station_id === stationId)
    .sort((a: AuditSnapshot, b: AuditSnapshot) => a.date.localeCompare(b.date));
  if (snaps.length < 2) {
    return (
      <p className="text-xs text-slate-400">
        {snaps.length === 0
          ? 'Aucun historique pour le moment.'
          : 'Un seul point enregistré ; revenez plus tard.'}
      </p>
    );
  }
  const w = 320;
  const h = 120;
  const pad = 16;
  const xs = snaps.map((_, i) => pad + (i / (snaps.length - 1)) * (w - 2 * pad));
  const ys = snaps.map((s) => h - pad - (s.score / 100) * (h - 2 * pad));
  const points = xs.map((x, i) => `${x},${ys[i]}`).join(' ');
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-32" role="img" aria-label="Compliance trend">
      <polyline fill="none" stroke="#0f172a" strokeWidth="2" points={points} />
      {xs.map((x, i) => (
        <circle key={i} cx={x} cy={ys[i]} r="3" fill="#0f172a" />
      ))}
      <text x={pad} y={h - 2} fontSize="9" fill="#64748b">{snaps[0].date}</text>
      <text x={w - pad} y={h - 2} fontSize="9" fill="#64748b" textAnchor="end">{snaps[snaps.length - 1].date}</text>
    </svg>
  );
}
