'use strict'
const LiveMemoI18n = (() => {
  const languages = Object.freeze({ 'zh-CN': '简体中文', 'zh-TW': '繁體中文', en: 'English', ja: '日本語', ko: '한국어' })
  const supported = Object.freeze(Object.keys(languages))
  const catalogs = Object.create(null)
  const storageKey = 'livememo.locale'
  function browserLocale() {
    if (typeof navigator === 'undefined') return 'en'
    const preferred = navigator.language || navigator.languages?.[0]
    if (!preferred) return 'en'
    try {
      const { language, script, region } = new Intl.Locale(preferred)
      if (language === 'ja' || language === 'ko') return language
      if (language !== 'zh') return 'en'
      // An explicit script takes precedence over the regional default.
      if (script === 'Hant') return 'zh-TW'
      if (script === 'Hans') return 'zh-CN'
      return ['TW', 'HK', 'MO'].includes(region) ? 'zh-TW' : 'zh-CN'
    } catch {
      return 'en'
    }
  }
  // Keep automatic detection separate from a deliberate choice in Settings.
  let locale = browserLocale()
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
