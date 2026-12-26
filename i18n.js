'use strict'
const LiveMemoI18n = (() => {
  const languages = Object.freeze({ 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語' })
  const supported = Object.freeze(Object.keys(languages))
  const catalogs = Object.create(null)
  const storageKey = 'livememo.locale'
  let locale = 'zh-CN'
  try {
    const saved = localStorage.getItem(storageKey)
    if (supported.includes(saved)) locale = saved
  } catch {
    // Storage can be unavailable in private browsing.
  }
  function register(lang, messages) {
    if (supported.includes(lang)) Object.assign(catalogs[lang] ||= Object.create(null), messages)
  }
  function t(id, params = {}) {
    const template = catalogs[locale]?.[id] ?? catalogs['zh-CN']?.[id] ?? id
    return String(template).replace(/\{(\w+)\}/g, (match, key) =>
      Object.hasOwn(params, key) ? String(params[key]) : match,
    )
  }
  function setLocale(lang) {
    if (!supported.includes(lang)) return false
    locale = lang
    try {
      localStorage.setItem(storageKey, lang)
    } catch {
      // Continue using the selected language for this session.
    }
    if (typeof document !== 'undefined') document.documentElement.lang = lang
    return true
  }
  if (typeof document !== 'undefined') document.documentElement.lang = locale
  return { languages, supported, register, t, setLocale, getLocale: () => locale }
})()
