import { useState, useEffect, useCallback } from 'react';
import en from '../locales/en.json';
import ur from '../locales/ur.json';
import hi from '../locales/hi.json';

export type SupportedLanguage = 'en' | 'ur' | 'hi';

const translations: Record<SupportedLanguage, Record<string, string>> = {
  en,
  ur,
  hi
};

const LOCALE_STORAGE_KEY = 'crickiq_locale';

export function useTranslation() {
  const [lang, setLangState] = useState<SupportedLanguage>(() => {
    const saved = localStorage.getItem(LOCALE_STORAGE_KEY) as SupportedLanguage;
    if (saved && ['en', 'ur', 'hi'].includes(saved)) {
      return saved;
    }
    return 'en';
  });

  const setLanguage = useCallback((newLang: SupportedLanguage) => {
    setLangState(newLang);
    localStorage.setItem(LOCALE_STORAGE_KEY, newLang);
    document.documentElement.lang = newLang;
    document.documentElement.dir = newLang === 'ur' ? 'rtl' : 'ltr';
  }, []);

  const cycleLanguage = useCallback(() => {
    const order: SupportedLanguage[] = ['en', 'ur', 'hi'];
    const nextIdx = (order.indexOf(lang) + 1) % order.length;
    setLanguage(order[nextIdx]!);
  }, [lang, setLanguage]);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ur' ? 'rtl' : 'ltr';
  }, [lang]);

  const t = useCallback((key: keyof typeof en, params?: Record<string, string | number>): string => {
    const dict = translations[lang] || translations.en;
    let text = dict[key] || translations.en[key] || (key as string);
    if (params) {
      for (const [k, v] of Object.entries(params)) {
        text = text.replace(new RegExp(`\\{${k}\\}`, 'g'), String(v));
      }
    }
    return text;
  }, [lang]);

  return {
    lang,
    setLanguage,
    cycleLanguage,
    isRTL: lang === 'ur',
    t
  };
}
