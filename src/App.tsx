import { useEffect, useState } from 'react';
import { LandingPage } from './components/LandingPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { WciAuditShell } from './components/WciAuditShell';
import { AuditProvider, type AuditSession } from './context/AuditContext';
import {
  loadLocalProfile,
  saveLocalProfile,
  clearLocalProfile,
} from './services/wciService';
import type { Language, UserProfile, UserRole } from './types';

const LANG_STORAGE_KEY = 'wci_portal_language';

const INITIAL_DEMO_PROFILE: UserProfile = {
  uid: 'demo-user',
  fullName: 'Trésorier / FMC (Démo)',
  email: 'tresorier@wci.ci',
  role: 'data_entry',
  stationId: 'station-issia',
  stationName: 'WCI-Issia',
  language: 'fr',
};

function getInitialLanguage(): Language {
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'fr') return saved;
  } catch {
    // ignore storage access errors
  }
  return 'fr';
}

export default function App() {
  const [language, setLanguage] = useState<Language>(getInitialLanguage);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoProfile, setDemoProfile] = useState<UserProfile>(INITIAL_DEMO_PROFILE);
  const [showAuth, setShowAuth] = useState(false);

  useEffect(() => {
    const stored = loadLocalProfile();
    if (stored) {
      setDemoProfile(stored);
      setIsDemoMode(true);
      setLanguage(stored.language);
    }
  }, []);

  const handleLanguageChange = async (nextLang: Language) => {
    setLanguage(nextLang);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, nextLang);
    } catch {
      // ignore storage access errors
    }

    if (isDemoMode) {
      setDemoProfile((prev) => ({ ...prev, language: nextLang }));
      saveLocalProfile({ ...demoProfile, language: nextLang });
    }
  };

  const handleAuthenticated = (authenticatedProfile: UserProfile) => {
    setIsDemoMode(true);
    setDemoProfile(authenticatedProfile);
    setLanguage(authenticatedProfile.language);
    saveLocalProfile(authenticatedProfile);
  };

  const handleLogout = async () => {
    setIsDemoMode(false);
    setShowAuth(false);
    clearLocalProfile();
  };

  const handleDemoRoleChange = (nextRole: UserRole) => {
    setDemoProfile((prev) => {
      const next = { ...prev, role: nextRole };
      saveLocalProfile(next);
      return next;
    });
  };

  const activeSession: AuditSession | null = isDemoMode
    ? { mode: 'demo', profile: { ...demoProfile, language } }
    : null;

  return (
    <ErrorBoundary>
      {activeSession ? (
        <AuditProvider
          session={activeSession}
          lang={language}
          setLang={handleLanguageChange}
          onSignOut={handleLogout}
          onDemoRoleChange={handleDemoRoleChange}
        >
          <WciAuditShell />
        </AuditProvider>
      ) : (
        <LandingPage
          language={language}
          onLanguageChange={handleLanguageChange}
          onSignIn={() => {
            setIsDemoMode(true);
            saveLocalProfile(demoProfile);
          }}
          onDemo={() => {
            setIsDemoMode(true);
            saveLocalProfile(demoProfile);
          }}
        />
      )}
    </ErrorBoundary>
  );
}
