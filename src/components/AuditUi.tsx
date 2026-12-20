import { useState, type ChangeEvent, type ReactNode } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Info,
  Loader2,
  Paperclip,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import { useAudit } from '../context/AuditContext';
import type { AuditAlert, Language } from '../types';

export const INPUT_CLASS =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-500 bg-white';

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <div className={`bg-white rounded-xl border border-slate-200 shadow-sm ${className}`}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, icon }: { children: ReactNode; icon?: ReactNode }) {
  return (
    <div className="flex items-center gap-2 mb-4">
      {icon}
      <h2 className="text-lg font-semibold text-slate-800">{children}</h2>
    </div>
  );
}

export function StatusBadge({ ok, label }: { ok: boolean; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold text-white ${
        ok ? 'bg-green-600' : 'bg-red-600'
      }`}
    >
      {ok ? <CheckCircle2 size={13} /> : <AlertTriangle size={13} />}
      {label}
    </span>
  );
}

export function Button({
  children,
  onClick,
  variant = 'primary',
  type = 'button',
  small = false,
  disabled = false,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  type?: 'button' | 'submit';
  small?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  const pad = small ? 'px-2.5 py-1.5 text-xs' : 'px-4 py-2 text-sm';
  const style = {
    primary: 'bg-slate-900 text-white hover:bg-slate-800',
    secondary: 'bg-slate-100 text-slate-800 hover:bg-slate-200 border border-slate-200',
    danger: 'bg-red-600 text-white hover:bg-red-700',
    ghost: 'text-slate-600 hover:bg-slate-100',
  }[variant];

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`${pad} ${style} rounded-lg font-medium transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 ${className}`}
    >
      {children}
    </button>
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="block text-xs font-medium text-slate-600 mb-1">{label}</span>
      {children}
    </label>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  wide = false,
  printable = false,
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  wide?: boolean;
  printable?: boolean;
}) {
  if (!open) return null;
  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 ${
        printable ? 'print:static print:bg-white print:p-0 print:block' : ''
      }`}
      onClick={onClose}
    >
      <div
        className={`bg-white rounded-xl shadow-2xl w-full ${
          wide ? 'max-w-3xl' : 'max-w-lg'
        } max-h-[90vh] overflow-y-auto ${
          printable
            ? 'print:shadow-none print:max-w-none print:max-h-none print:overflow-visible print:rounded-none'
            : ''
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={`flex items-center justify-between px-5 py-4 border-b border-slate-200 sticky top-0 bg-white rounded-t-xl ${
            printable ? 'print:hidden' : ''
          }`}
        >
          <h3 className="font-semibold text-slate-800">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded hover:bg-slate-100 text-slate-500"
          >
            <X size={18} />
          </button>
        </div>
        <div className={printable ? 'p-5 print:p-0' : 'p-5'}>{children}</div>
      </div>
    </div>
  );
}

export function FileAttachBadge({
  docId,
  onAttach,
}: {
  docId: string | null;
  onAttach: (docId: string) => void;
}) {
  const { attachDoc, session, t, data } = useAudit();
  const [busy, setBusy] = useState(false);
  const isLive = session.mode === 'live';

  async function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const id = await attachDoc(file);
      onAttach(id);
    } finally {
      setBusy(false);
    }
  }

  if (docId) {
    const record = data.documents.find((d) => d.id === docId);
    const url = record?.download_url;
    if (url) {
      return (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 text-xs text-green-700 font-medium hover:underline"
        >
          <FileText size={14} /> {t('fileUploaded')}
        </a>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs text-green-700 font-medium">
        <FileText size={14} /> {t('fileUploaded')}
      </span>
    );
  }

  return (
    <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg px-2.5 py-1.5 cursor-pointer hover:bg-slate-50">
      {busy ? <Loader2 size={14} className="animate-spin" /> : isLive ? <Upload size={14} /> : <Paperclip size={14} />}
      {t(isLive ? 'uploadDoc' : 'demoAddDoc')}
      <input
        type="file"
        accept="image/*,.pdf"
        className="hidden"
        onChange={handleFileChange}
      />
    </label>
  );
}

export function LangSwitch({
  lang,
  setLang,
}: {
  lang: Language;
  setLang: (l: Language) => void;
}) {
  return (
    <div className="flex items-center rounded-full border border-slate-200 bg-white overflow-hidden text-xs font-semibold">
      <button
        type="button"
        onClick={() => setLang('fr')}
        className={`px-3 py-1.5 transition-colors ${
          lang === 'fr' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        FR
      </button>
      <button
        type="button"
        onClick={() => setLang('en')}
        className={`px-3 py-1.5 transition-colors ${
          lang === 'en' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
        }`}
      >
        EN
      </button>
    </div>
  );
}

export function AlertDiagnosticModal({
  alert,
  onClose,
}: {
  alert: AuditAlert | null;
  onClose: () => void;
}) {
  const { lang, t } = useAudit();
  if (!alert) return null;

  return (
    <Modal
      open
      onClose={onClose}
      title={
        <span className="flex items-center gap-2 text-red-700">
          <AlertTriangle size={18} />
          {t('diagnostic')}
        </span>
      }
    >
      <div className="rounded-lg border border-red-200 bg-red-50 p-4">
        <p className="font-semibold text-red-800">{t(alert.code) || alert.code}</p>
        {alert.accountKey && (
          <p className="mt-1 text-xs text-red-600 font-medium">{t(alert.accountKey)}</p>
        )}
      </div>

      <div className="mt-4">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
          {t('whyFailed')}
        </p>
        <p className="mt-1 text-sm text-slate-700 leading-relaxed">{alert.why}</p>
      </div>

      <div className="mt-4 rounded-lg border border-green-200 bg-green-50 p-4">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-green-700">
          <Wrench size={13} /> {t('howToFix')}
        </p>
        <p className="mt-1 text-sm text-green-900 leading-relaxed">{alert.fix}</p>
      </div>

      <div className="mt-4 flex items-center gap-2 text-xs text-slate-400">
        <Info size={13} />
        {lang === 'fr'
          ? 'Corrigez puis rechargez le tableau de bord : le badge passera au vert automatiquement.'
          : 'Fix it then refresh the dashboard: the badge will turn green automatically.'}
      </div>
    </Modal>
  );
}

export function CheckRow({
  checked,
  onChange,
  label,
  danger = false,
  disabled = false,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
  danger?: boolean;
  disabled?: boolean;
}) {
  return (
    <label className={`flex items-center gap-2 text-sm ${disabled ? 'opacity-60' : 'cursor-pointer'}`}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="w-4 h-4 rounded border-slate-300"
      />
      <span className={danger && checked ? 'text-red-700 font-medium' : 'text-slate-700'}>
        {label}
      </span>
    </label>
  );
}
