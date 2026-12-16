import { createContext, useContext } from 'react';
import type { Locale } from './locale';
import { turkish } from '../data/turkish';

export const LocaleContext = createContext<Locale>('en');

export function translate(locale: Locale, text: string, values?: Record<string, string | number>): string {
  const localized = locale === 'tr' && Object.hasOwn(turkish, text) ? turkish[text] : text;
  return values ? localized.replace(/\{(\w+)\}/g, (match, key: string) => Object.hasOwn(values, key) ? String(values[key]) : match) : localized;
}

const translators = {
  en: (text: string, values?: Record<string, string | number>) => translate('en', text, values),
  tr: (text: string, values?: Record<string, string | number>) => translate('tr', text, values),
};

export function useLocale() {
  const locale = useContext(LocaleContext);
  return { locale, t: translators[locale], formatLocale: locale === 'tr' ? 'tr-TR' : 'en-GB' };
}
