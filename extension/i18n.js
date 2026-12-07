// Localizzazione minima: t(key, vars) con segnaposto {nome}. Lingua predefinita: italiano
// (i moduli puri e i test lavorano in italiano finché il pannello non chiama setLang).
import { IT, LANGS } from './locales/index.js';

export { LANGS };
let lang = 'it';

export function setLang(l) { lang = LANGS[l] ? l : 'it'; }
export function getLang() { return lang; }
export function detectLang(stored, navLang) {
  if (stored && LANGS[stored]) return stored;
  const l = String(navLang || '').slice(0, 2).toLowerCase();
  return LANGS[l] ? l : 'en';
}
export function t(key, vars) {
  let s = LANGS[lang][key];
  if (s === undefined) s = IT[key];
  if (s === undefined) return key;
  return vars ? s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m)) : s;
}

// Applica le traduzioni agli elementi marcati con data-i18n / data-i18n-html / -ph / -aria / -title.
export function applyI18n(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((/** @type {HTMLElement} */ e) => { e.textContent = t(e.dataset.i18n); });
  root.querySelectorAll('[data-i18n-html]').forEach((/** @type {HTMLElement & HTMLInputElement} */ e) => { e.innerHTML = t(e.dataset.i18nHtml); });
  root.querySelectorAll('[data-i18n-ph]').forEach((/** @type {HTMLElement & HTMLInputElement} */ e) => { e.placeholder = t(e.dataset.i18nPh); });
  root.querySelectorAll('[data-i18n-aria]').forEach((/** @type {HTMLElement & HTMLInputElement} */ e) => { e.setAttribute('aria-label', t(e.dataset.i18nAria)); });
  root.querySelectorAll('[data-i18n-title]').forEach((/** @type {HTMLElement & HTMLInputElement} */ e) => { e.title = t(e.dataset.i18nTitle); });
  if (root.documentElement) root.documentElement.lang = lang;
}
