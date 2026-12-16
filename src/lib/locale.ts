export type Locale = 'en' | 'tr';

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'tr';
}
