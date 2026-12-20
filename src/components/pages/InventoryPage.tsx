import { useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, Plus } from 'lucide-react';
import { useAudit } from '../../context/AuditContext';
import { ASSET_CONDITIONS, type AssetCondition, type AuditAlert } from '../../types';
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

export function InventoryPage() {
  const {
    data,
    activeStation,
    lang,
    isAdmin,
    addAsset,
    updateAsset,
    deleteAsset,
    setRegisterConfirmed,
    t,
  } = useAudit();
  const [diagAlert, setDiagAlert] = useState<AuditAlert | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [draft, setDraft] = useState({
    name: '',
    category: 'furniture',
    serial_code: '',
    acquisition_date: new Date().toISOString().slice(0, 10),
    condition: 'good' as AssetCondition,
    value_fcfa: 0,
    photo_doc_id: null as string | null,
  });
  const [error, setError] = useState<string | null>(null);

  const station = isAdmin ? activeStation ?? data.stations[0] : activeStation;
  const audit = useMemo(
    () => (station ? runStationAudit(data, station, lang) : null),
    [data, station, lang],
  );

  if (!station || !audit) return null;

  const assets = data.assets.filter((a) => a.station_id === station.id);
  const totalValue = assets.reduce((sum, a) => sum + a.value_fcfa, 0);
  const currentMonth = `${new Date().toISOString().slice(0, 7)}-01`;
  const confirmed =
    data.assetConfirmations.find(
      (c) => c.station_id === station.id && c.period_month === currentMonth,
    )?.confirmed ?? false;
  const regAlert = audit.alerts.find((a) => a.code === 'alertRegisterNotConfirmed');

  const handleSave = () => {
    if (!draft.name || draft.value_fcfa <= 0) {
      setError(t('requiredFields'));
      return;
    }
    addAsset({
      ...draft,
      acquisition_date: draft.acquisition_date || null,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t('inventory')}</h1>
          <p className="text-sm text-slate-500">
            {station.name} · {t('totalAssetValue')}:{' '}
            <span className="font-bold text-slate-800">{formatFcfa(totalValue)}</span>
          </p>
        </div>
        <Button
          onClick={() => {
            setDraft({
              name: '',
              category: 'furniture',
              serial_code: '',
              acquisition_date: new Date().toISOString().slice(0, 10),
              condition: 'good',
              value_fcfa: 0,
              photo_doc_id: null,
            });
            setModalOpen(true);
            setError(null);
          }}
        >
          <Plus size={16} /> {t('add')}
        </Button>
      </div>

      <Card className={`p-5 ${confirmed ? '' : 'border-red-300'}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {confirmed ? (
              <CheckCircle2 size={18} className="text-green-600" />
            ) : (
              <AlertTriangle size={18} className="text-red-600" />
            )}
            <p className="font-semibold text-slate-800">{t('registerConfirmedThisMonth')}</p>
          </div>
          <div className="flex items-center gap-3">
            {confirmed ? (
              <StatusBadge ok label="VERT" />
            ) : (
              <button type="button" onClick={() => regAlert && setDiagAlert(regAlert)}>
                <StatusBadge ok={false} label="ROUGE" />
              </button>
            )}
            <Button
              variant={confirmed ? 'secondary' : 'primary'}
              small
              onClick={() => setRegisterConfirmed(station.id, currentMonth, !confirmed)}
            >
              {confirmed ? (lang === 'fr' ? 'Annuler' : 'Undo') : lang === 'fr' ? 'Confirmer' : 'Confirm'}
            </Button>
          </div>
        </div>
      </Card>

      <div className="overflow-x-auto">
        <Card>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-4 py-3 font-medium">{t('assetName')}</th>
                <th className="px-4 py-3 font-medium">{t('serialCode')}</th>
                <th className="px-4 py-3 font-medium">{t('acquisitionDate')}</th>
                <th className="px-4 py-3 font-medium">{t('condition')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('valueFcfa')}</th>
                <th className="px-4 py-3 font-medium">{t('photo')}</th>
                <th className="px-4 py-3" />
              </tr>
            </thead>
            <tbody>
              {assets.map((asset) => (
                <tr key={asset.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3 font-medium text-slate-800">{asset.name}</td>
                  <td className="px-4 py-3 text-slate-600">{asset.serial_code}</td>
                  <td className="px-4 py-3 text-slate-600">{asset.acquisition_date}</td>
                  <td className="px-4 py-3">{t(asset.condition)}</td>
                  <td className="px-4 py-3 text-right tabular-nums font-semibold">
                    {formatFcfa(asset.value_fcfa)}
                  </td>
                  <td className="px-4 py-3">
                    <FileAttachBadge
                      docId={asset.photo_doc_id}
                      onAttach={(docId) => updateAsset(asset.id, { photo_doc_id: docId })}
                    />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="ghost" small onClick={() => deleteAsset(asset.id)}>
                      {t('delete')}
                    </Button>
                  </td>
                </tr>
              ))}
              {assets.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-500">
                    {t('noData')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Card>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={t('add')} wide>
        <div className="grid sm:grid-cols-2 gap-4">
          <Field label={t('assetName')}>
            <input
              className={INPUT_CLASS}
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
          </Field>
          <Field label={t('serialCode')}>
            <input
              className={INPUT_CLASS}
              value={draft.serial_code}
              onChange={(e) => setDraft({ ...draft, serial_code: e.target.value })}
            />
          </Field>
          <Field label={t('acquisitionDate')}>
            <input
              type="date"
              className={INPUT_CLASS}
              value={draft.acquisition_date}
              onChange={(e) => setDraft({ ...draft, acquisition_date: e.target.value })}
            />
          </Field>
          <Field label={t('condition')}>
            <select
              className={INPUT_CLASS}
              value={draft.condition}
              onChange={(e) => setDraft({ ...draft, condition: e.target.value as AssetCondition })}
            >
              {ASSET_CONDITIONS.map((cond) => (
                <option key={cond} value={cond}>
                  {t(cond)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t('valueFcfa')}>
            <input
              type="number"
              className={INPUT_CLASS}
              value={draft.value_fcfa}
              onChange={(e) => setDraft({ ...draft, value_fcfa: Number(e.target.value) })}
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

      <AlertDiagnosticModal alert={diagAlert} onClose={() => setDiagAlert(null)} />
    </div>
  );
}
