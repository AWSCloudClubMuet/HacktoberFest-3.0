// ============================================================
// Global language context — English (en) / Urdu (ur)
// - Persists the selection in localStorage ('saawak_lang')
// - Dynamically sets <html lang dir> for full RTL layout
// - Applies the .font-urdu (Noto Nastaliq Urdu) font family
// ============================================================
import React, { createContext, useContext, useEffect, useState } from 'react';
import { translations, Language, TranslationKey } from '../i18n/translations';

interface LanguageContextValue {
  language: Language;
  setLanguage: (lang: Language) => void;
  toggleLanguage: () => void;
  t: (key: TranslationKey) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const STORAGE_KEY = 'saawak_lang';

function applyLanguageToDocument(language: Language) {
  const isUrdu = language === 'ur';
  document.documentElement.lang = language;
  document.documentElement.dir = isUrdu ? 'rtl' : 'ltr';
  document.body.classList.toggle('font-urdu', isUrdu);
  localStorage.setItem(STORAGE_KEY, language);
}

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved === 'ur' ? 'ur' : 'en';
  });

  useEffect(() => {
    applyLanguageToDocument(language);
  }, [language]);

  const setLanguage = (lang: Language) => setLanguageState(lang);
  const toggleLanguage = () => setLanguageState((prev) => (prev === 'en' ? 'ur' : 'en'));
  const t = (key: TranslationKey) => translations[language][key] ?? translations.en[key];

  return (
    <LanguageContext.Provider value={{ language, setLanguage, toggleLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
};

export function useLanguage(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return ctx;
}
