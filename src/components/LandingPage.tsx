import { ArrowRight, BarChart3, Building2, CheckCircle2, Landmark, Package } from 'lucide-react';
import type { Language } from '../types';
import { DICTIONARY } from '../i18n';

function t(lang: Language, key: string): string {
  const entry = DICTIONARY[key];
  if (!entry) return key;
  return entry[lang] ?? entry.fr;
}

export function LandingPage({
  language,
  onLanguageChange,
  onSignIn,
  onDemo,
}: {
  language: Language;
  onLanguageChange: (l: Language) => void;
  onSignIn: () => void;
  onDemo: () => void;
}) {
  const features = [
    { icon: <BarChart3 size={20} />, title: t(language, 'landingFeature1Title'), body: t(language, 'landingFeature1Body') },
    { icon: <Landmark size={20} />, title: t(language, 'landingFeature2Title'), body: t(language, 'landingFeature2Body') },
    { icon: <CheckCircle2 size={20} />, title: t(language, 'landingFeature3Title'), body: t(language, 'landingFeature3Body') },
    { icon: <Package size={20} />, title: t(language, 'landingFeature4Title'), body: t(language, 'landingFeature4Body') },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-10 bg-white/80 backdrop-blur border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Building2 size={20} className="text-amber-600" />
            <span className="font-bold text-slate-900">{t(language, 'appName')}</span>
          </div>
          <div className="flex items-center gap-3">
            <div className="rounded-full border border-slate-200 bg-white overflow-hidden text-xs font-semibold">
              <button
                type="button"
                onClick={() => onLanguageChange('fr')}
                className={`px-3 py-1.5 ${language === 'fr' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                FR
              </button>
              <button
                type="button"
                onClick={() => onLanguageChange('en')}
                className={`px-3 py-1.5 ${language === 'en' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'}`}
              >
                EN
              </button>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="text-sm font-semibold text-slate-700 hover:text-slate-900"
            >
              {t(language, 'landingCta')}
            </button>
          </div>
        </div>
      </header>

      <main>
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-24">
          <div className="max-w-3xl">
            <p className="text-xs uppercase tracking-wide text-amber-700 font-semibold">
              {t(language, 'appSub')}
            </p>
            <h1 className="mt-3 text-4xl sm:text-5xl font-bold tracking-tight text-slate-900">
              {t(language, 'landingTagline')}
            </h1>
            <p className="mt-5 text-lg text-slate-600">{t(language, 'landingIntro')}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={onSignIn}
                className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800"
              >
                {t(language, 'landingCta')} <ArrowRight size={16} />
              </button>
              <button
                type="button"
                onClick={onDemo}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                {t(language, 'landingDemo')}
              </button>
            </div>
          </div>
        </section>

        <section className="bg-white border-y border-slate-200">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {features.map((f) => (
                <div key={f.title} className="rounded-xl border border-slate-200 p-5">
                  <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
                    {f.icon}
                  </div>
                  <h3 className="mt-4 text-base font-semibold text-slate-900">{f.title}</h3>
                  <p className="mt-2 text-sm text-slate-600">{f.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="max-w-6xl mx-auto px-4 sm:px-6 py-8 text-xs text-slate-500">
        {t(language, 'landingFooter')}
      </footer>
    </div>
  );
}