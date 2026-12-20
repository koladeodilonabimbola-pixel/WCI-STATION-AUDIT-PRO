import { useMemo, useState } from 'react';
import { useAudit } from '../../context/AuditContext';
import { runStationAudit } from '../../utils/auditEngine';
import type { AuditTask } from '../../types';

export function WorkflowPage() {
  const { data, activeStation, lang, t, addAuditTask, updateAuditTask, deleteAuditTask } = useAudit();
  const isFr = lang === 'fr';
  const [stationId, setStationId] = useState<string>(activeStation?.id || data.stations[0]?.id || '');
  const [ownerDraft, setOwnerDraft] = useState<Record<string, string>>({});

  const station = data.stations.find((s) => s.id === stationId) || data.stations[0] || null;
  const audit = station ? runStationAudit(data, station, lang) : null;

  const tasksForStation = data.auditTasks.filter((tk) => tk.station_id === stationId);

  const taskKey = (code: string, refId?: string) => `${code}::${refId || ''}`;

  const existingTask = (code: string, refId?: string) =>
    tasksForStation.find((tk) => tk.alert_code === code && (tk.ref_id || '') === (refId || ''));

  const handleCreateTask = (code: string, refId?: string, title?: string) => {
    if (!station) return;
    if (existingTask(code, refId)) return;
    addAuditTask({
      station_id: station.id,
      alert_code: code,
      ref_id: refId || null,
      title: title || code,
      status: 'open',
      owner: ownerDraft[taskKey(code, refId)] || '',
      due_date: null,
    });
  };

  const statuses: AuditTask['status'][] = ['open', 'in_progress', 'resolved'];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h1 className="text-xl font-bold text-slate-900">
          {isFr ? 'Suivi des actions d’audit' : 'Audit action tracking'}
        </h1>
        <select
          value={stationId}
          onChange={(e) => setStationId(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm"
        >
          {data.stations.map((s) => (
            <option key={s.id} value={s.id}>{s.name}</option>
          ))}
        </select>
      </div>

      {audit && audit.alerts.length === 0 && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-green-800">
          {isFr ? 'Aucune alerte pour cette station.' : 'No alerts for this station.'}
        </div>
      )}

      {audit && audit.alerts.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-slate-700">
            {isFr ? 'Alertes détectées' : 'Detected alerts'} ({audit.alerts.length})
          </h2>
          {audit.alerts.map((a, i) => {
            const tk = existingTask(a.code, a.refId);
            return (
              <div key={i} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-800">{a.code}</p>
                    <p className="text-xs text-slate-500">{a.why}</p>
                  </div>
                  {!tk ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        placeholder={isFr ? 'Responsable' : 'Owner'}
                        value={ownerDraft[taskKey(a.code, a.refId)] || ''}
                        onChange={(e) =>
                          setOwnerDraft((prev) => ({ ...prev, [taskKey(a.code, a.refId)]: e.target.value }))
                        }
                        className="rounded border border-slate-200 px-2 py-1 text-xs w-28"
                      />
                      <button
                        type="button"
                        onClick={() => handleCreateTask(a.code, a.refId, a.code)}
                        className="rounded bg-slate-900 text-white px-2 py-1 text-xs"
                      >
                        {isFr ? 'Créer tâche' : 'Create task'}
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">{isFr ? 'Tâche existante' : 'Task exists'}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <div className="space-y-2">
        <h2 className="text-sm font-semibold text-slate-700">
          {isFr ? 'Tâches' : 'Tasks'} ({tasksForStation.length})
        </h2>
        {tasksForStation.length === 0 && (
          <p className="text-xs text-slate-400">{isFr ? 'Aucune tâche.' : 'No tasks.'}</p>
        )}
        {tasksForStation.map((tk) => (
          <div key={tk.id} className="rounded-lg border border-slate-200 bg-white p-3 space-y-2">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <p className="text-sm font-semibold text-slate-800">{tk.title}</p>
              <button type="button" onClick={() => deleteAuditTask(tk.id)} className="text-xs text-red-600 hover:underline">
                {isFr ? 'Supprimer' : 'Delete'}
              </button>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={tk.status}
                onChange={(e) => updateAuditTask(tk.id, { status: e.target.value as AuditTask['status'] })}
                className="rounded border border-slate-200 px-2 py-1 text-xs"
              >
                {statuses.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <input
                type="text"
                value={tk.owner}
                onChange={(e) => updateAuditTask(tk.id, { owner: e.target.value })}
                placeholder={isFr ? 'Responsable' : 'Owner'}
                className="rounded border border-slate-200 px-2 py-1 text-xs w-32"
              />
              <input
                type="date"
                value={tk.due_date || ''}
                onChange={(e) => updateAuditTask(tk.id, { due_date: e.target.value || null })}
                className="rounded border border-slate-200 px-2 py-1 text-xs"
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}