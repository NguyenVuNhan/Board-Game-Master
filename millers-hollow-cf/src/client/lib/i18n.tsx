import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { fmt, roleText, type Lang, type Msg, type MsgParam, type RoleTextField } from '../../shared/i18n';
import type { RoleId } from '../../shared/types';

export const LANG_KEY = 'mh_lang';

function initialLang(): Lang {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'vi') return saved;
  } catch {
    // Private mode: fall through to the browser language.
  }
  return typeof navigator !== 'undefined' && navigator.language?.toLowerCase().startsWith('vi') ? 'vi' : 'en';
}

interface LangValue {
  lang: Lang;
  setLang: (l: Lang) => void;
  /** Translate an English UI phrase, with {placeholders} filled from p. */
  t: (s: string, p?: Record<string, MsgParam>) => string;
  /** Render a Msg the server sent. */
  tm: (m: Msg) => string;
  /** A role's card text in the reader's language. */
  role: (id: RoleId, field?: RoleTextField) => string;
}

const LangContext = createContext<LangValue | null>(null);

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initialLang);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      localStorage.setItem(LANG_KEY, l);
    } catch {
      // Not saved: the choice still holds for this visit.
    }
  }, []);

  const value = useMemo<LangValue>(
    () => ({
      lang,
      setLang,
      t: (s, p) => fmt(s, lang, p),
      tm: (m) => fmt(m, lang),
      role: (id, field = 'name') => roleText(id, field, lang),
    }),
    [lang, setLang]
  );

  return <LangContext.Provider value={value}>{children}</LangContext.Provider>;
}

export function useT(): LangValue {
  const v = useContext(LangContext);
  if (!v) throw new Error('useT must be used inside LangProvider');
  return v;
}
