import { ROLES, type RoleDefinition } from '../roles';
import type { RoleId } from '../types';
import { EN } from './en';
import { VI } from './vi';
import { VI_ROLES } from './vi/roles';

/**
 * Every phone picks its own language, so the server never sends finished sentences in one.
 * It sends a Msg: the English template plus its parameters, and each device renders it.
 * The English template is also the lookup key: a missing translation simply reads in English.
 */
export type Lang = 'en' | 'vi';
export const LANGS: Lang[] = ['en', 'vi'];
export const LANG_LABEL: Record<Lang, string> = { en: 'English', vi: 'Tiếng Việt' };

export type MsgParam = string | number | Msg;
export interface Msg {
  /** English template, with {placeholders}. */
  s: string;
  p?: Record<string, MsgParam>;
}

const ROLE_PREFIX = '@role:';

export function msg(s: string, p?: Record<string, MsgParam>): Msg {
  return p ? { s, p } : { s };
}

/** A parameter that renders as the role's name in the reader's language. */
export function roleRef(id: RoleId): string {
  return ROLE_PREFIX + id;
}

const DICTS: Record<Lang, Record<string, string>> = { en: EN, vi: VI };

export function translate(s: string, lang: Lang): string {
  return DICTS[lang][s] ?? s;
}

export type RoleTextField =
  'name' | 'teamLabel' | 'timing' | 'summary' | 'cardLine' | 'winCondition' | 'tip' | 'script';
export type RoleText = Pick<RoleDefinition, RoleTextField>;

export function roleText(id: RoleId, field: RoleTextField, lang: Lang): string {
  if (lang === 'vi') {
    const v = VI_ROLES[id]?.[field];
    if (v) return v;
  }
  return ROLES[id][field];
}

export function roleName(id: RoleId, lang: Lang): string {
  return roleText(id, 'name', lang);
}

function param(v: MsgParam, lang: Lang): string {
  if (typeof v === 'number') return String(v);
  if (typeof v === 'string') {
    return v.startsWith(ROLE_PREFIX) ? roleName(v.slice(ROLE_PREFIX.length) as RoleId, lang) : v;
  }
  return fmt(v, lang);
}

/** Fills a template: t('{name} was elected Captain', { name }) or a server Msg. */
export function fmt(m: Msg | string, lang: Lang, p?: Record<string, MsgParam>): string {
  const s = typeof m === 'string' ? m : m.s;
  const params = typeof m === 'string' ? p : m.p;
  const template = translate(s, lang);
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (whole, key: string) => (key in params ? param(params[key], lang) : whole));
}
