export type EmailLang = 'de' | 'en'

/** Text je nach Sprache des Kunden. Ohne Angabe Deutsch. */
export const t = <T,>(lang: EmailLang | undefined, de: T, en: T): T => (lang === 'en' ? en : de)

export const hello = (lang: EmailLang | undefined, name?: string) =>
  name ? `${t(lang, 'Hallo', 'Hello')} ${name},` : t(lang, 'Hallo,', 'Hello,')
