const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const root = path.join(__dirname, '..')
function setup(initial, denied = false, navigator = { language: 'zh-CN' }) {
  const values = { 'livememo.locale': initial }
  const document = { documentElement: { lang: '' } }
  const localStorage = {
    getItem(key) { if (denied) throw Error('denied'); return values[key] },
    setItem(key, value) { if (denied) throw Error('denied'); values[key] = value }
  }
  const context = vm.createContext({ document, localStorage, navigator })
  for (const file of ['i18n.js', 'i18n-locales.js']) vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context)
  return { i18n: vm.runInContext('LiveMemoI18n', context), values, document }
}
test('catalogs merge and switch across all five locales', () => {
  const { i18n, values, document } = setup()
  for (const [locale, nav, search] of [['zh-CN', '现场', '搜索'], ['zh-TW', '現場', '搜尋'], ['en', 'Shows', 'Search'], ['ko', '공연', '검색'], ['ja', 'ライブ', '検索']]) {
    assert.equal(i18n.setLocale(locale), true)
    assert.equal(i18n.t('nav.home'), nav)
    assert.equal(i18n.t('home.search'), search)
    assert.equal(values['livememo.locale'], locale)
    assert.equal(document.documentElement.lang, locale)
  }
  assert.equal(i18n.setLocale('invalid'), false)
  assert.equal(i18n.getLocale(), 'ja')
})
test('fallback, interpolation, and unavailable storage', () => {
  const { i18n, document } = setup('bad', true)
  assert.equal(i18n.getLocale(), 'zh-CN')
  i18n.register('zh-CN', { example: '你好 {name}' })
  assert.equal(i18n.setLocale('en'), true)
  assert.equal(i18n.t('example', { name: 'A' }), '你好 A')
  assert.equal(i18n.t('missing'), 'missing')
  assert.equal(document.documentElement.lang, 'en')
})
test('all registered catalogs share keys and cover static UI calls', () => {
  const catalogs = Object.create(null)
  const context = vm.createContext({ LiveMemoI18n: { register(lang, entries) { Object.assign(catalogs[lang] ||= {}, entries) } } })
  vm.runInContext(fs.readFileSync(path.join(root, 'i18n-locales.js'), 'utf8'), context)
  const locales = ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']
  const keys = Object.keys(catalogs['zh-CN']).sort()
  for (const locale of locales) assert.deepEqual(Object.keys(catalogs[locale]).sort(), keys, locale)
  for (const locale of locales) for (const key of ['theme.pine', 'theme.orange', 'theme.blue', 'theme.violet', 'theme.rose', 'theme.slate', 'home.showOne', 'home.showMany', 'home.cityOne', 'home.cityMany']) assert.ok(Object.hasOwn(catalogs[locale], key), `${locale} missing ${key}`)
  for (const locale of locales) for (const stem of ['me.showsCount', 'me.showCount', 'me.imageCount', 'me.recordCount']) for (const key of [stem, stem + 'One']) assert.ok(Object.hasOwn(catalogs[locale], key), `${locale} missing ${key}`)
  for (const locale of locales) for (const stem of ['backup.shows', 'backup.years', 'backup.files', 'backup.changes', 'backup.items', 'backup.everyDays', 'trash.daysLeft']) for (const key of [stem, stem + 'One']) assert.ok(Object.hasOwn(catalogs[locale], key), `${locale} missing ${key}`)
  for (const locale of locales) for (const layout of ['wall', 'tickets', 'journal', 'print', 'stub', 'type']) for (const suffix of ['name', 'desc']) assert.ok(Object.hasOwn(catalogs[locale], `share.layout.${layout}.${suffix}`), `${locale} missing share layout ${layout}.${suffix}`)
  for (const locale of locales) for (const key of ['share.style', 'share.typography', 'share.startColor', 'share.customTicketColor', 'share.useOne', 'share.useMany', ...['original', 'ocean', 'forest', 'plum', 'mono'].map((v) => 'share.palette.' + v)]) assert.ok(Object.hasOwn(catalogs[locale], key), `${locale} missing ${key}`)
  for (const locale of locales) for (const [group, values] of Object.entries({look:['classic','rock','dream','film'], wallContent:['stats','favorite','stops','none'], finish:['blend','flat','cycle'], decal:['none','stamp','bolt','heart','tape','own']})) for (const value of values) assert.ok(Object.hasOwn(catalogs[locale], `share.${group}.${value}`), `${locale} missing share.${group}.${value}`)
  for (const file of fs.readdirSync(root).filter((name) => name.endsWith('.js') && !name.startsWith('i18n'))) {
    const source = fs.readFileSync(path.join(root, file), 'utf8')
    for (const match of source.matchAll(/LiveMemoI18n\.t\(['"]([^'"]+)['"](?=\s*[,)])/g)) {
      for (const locale of locales) assert.ok(Object.hasOwn(catalogs[locale], match[1]), `${file}: ${locale} missing ${match[1]}`)
    }
  }
})
test('history labels translate without changing record names or unknown data', () => {
  const { i18n } = setup()
  const context = vm.createContext({ LiveMemoI18n: i18n })
  vm.runInContext(fs.readFileSync(path.join(root, 'backup.js'), 'utf8'), context)
  const reason = vm.runInContext('historyReason', context)
  i18n.setLocale('en')
  assert.equal(reason('添加 · 演出 <A>'), 'Add · 演出 <A>')
  assert.equal(reason('现场回忆 · 演出 <A>'), 'Show memories · 演出 <A>')
  assert.equal(reason('批量导入 2 场'), 'Import 2 shows')
  assert.equal(reason('批量修改 2 场演出状态'), 'Update status for 2 shows')
  assert.equal(reason('自定义原因'), '自定义原因')
  assert.equal(reason(null), null)
  const labels = ['添加 · X', '修改 · X', '删除 · X', '现场回忆 · X', '修改用户名', '修改应用主题色', '从备份恢复', '回退历史版本', '恢复演出', '移出回收站', '修改单场分享设置', '添加演出海报', '修改分享风格', '修改分享排版', '修改分享设置', '编辑海报墙', '保存年度回顾', '批量导入 2 场']
  for (const locale of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
    i18n.setLocale(locale)
    for (const label of labels) assert.ok(!reason(label).startsWith('history.reason.'), `${locale}: ${label}`)
  }
})

test('saved locale is restored at startup and invalid preferences are ignored', () => {
  for (const lang of ['en', 'ja', 'zh-CN', 'zh-TW', 'ko', 'invalid']) {
    const { i18n, document } = setup(lang)
    const expected = lang === 'invalid' ? 'zh-CN' : lang
    assert.equal(i18n.getLocale(), expected)
    assert.equal(document.documentElement.lang, expected)
  }
})

test('offline cache covers all scripts and loads both language files before the app', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  const files = [...html.matchAll(/<script defer src="([^"]+)"/g)].map(match => match[1])
  const cached = vm.runInNewContext(fs.readFileSync(path.join(root, 'cache-list.js'), 'utf8') + '\nCACHE_LIST')
  assert.deepEqual(files.slice(0, 2), ['i18n.js', 'i18n-locales.js'])
  for (const file of files) assert.ok(cached.includes(file), file)
  for (const file of cached) assert.ok(fs.existsSync(path.join(root, file)), file)
})

test('localized import examples produce three shows, including a two-day run', () => {
  const { i18n } = setup()
  const source = ['vocabulary.js', 'recognize.js'].map(f => fs.readFileSync(path.join(root, f), 'utf8')).join('\n')
  const read = vm.runInNewContext(source + '\nconcertReader(2026)')
  for (const lang of i18n.supported) {
    i18n.setLocale(lang)
    const [first, last] = i18n.t('paste.sample').split('\n').map(read)
    assert.equal(first.issues.length + last.issues.length, 0, lang)
    assert.equal(first.s.start, '2026-03-08')
    assert.equal(first.s.end, '2026-03-09')
    assert.equal(last.s.slot, '夜场')
  }
})

test('browser primary language determines the default without saving it', () => {
  const cases = {
    'zh': 'zh-CN', 'zh-CN': 'zh-CN', 'zh-SG': 'zh-CN', 'zh-Hans-HK': 'zh-CN',
    'zh-TW': 'zh-TW', 'zh-hk': 'zh-TW', 'zh-MO': 'zh-TW', 'zh-Hant-CN': 'zh-TW',
    'ja': 'ja', 'ja-JP': 'ja', 'en-GB': 'en', 'ko': 'ko', 'ko-KR': 'ko', 'ko-KP': 'ko', 'fr': 'en', '???': 'en',
  }
  for (const [language, expected] of Object.entries(cases)) {
    const { i18n, document, values } = setup(undefined, false, { language, languages: [language, 'ja'] })
    assert.equal(i18n.getLocale(), expected, language)
    assert.equal(document.documentElement.lang, expected)
    assert.equal(values['livememo.locale'], undefined)
  }
  assert.equal(setup(null, false, {}).i18n.getLocale(), 'en')
  assert.equal(setup(null, false, { languages: ['ja-JP'] }).i18n.getLocale(), 'ja')
})

test('manual selection overrides the browser unless unavailable or invalid', () => {
  const browser = { language: 'zh-HK' }
  assert.equal(setup('ja', false, browser).i18n.getLocale(), 'ja')
  assert.equal(setup('ja', true, browser).i18n.getLocale(), 'zh-TW')
  assert.equal(setup('invalid', false, browser).i18n.getLocale(), 'zh-TW')
})

test('Korean messages preserve placeholders and calendar item counts', () => {
  const { i18n } = setup()
  const catalog = {}
  vm.runInNewContext(fs.readFileSync(path.join(root, 'i18n-locales.js'), 'utf8'), {
    LiveMemoI18n: { register(lang, entries) { Object.assign(catalog[lang] ||= {}, entries) } },
  })
  const params = text => (text.match(/\{\w+\}/g) || []).sort()
  for (const [key, value] of Object.entries(catalog.ko)) {
    assert.ok(value.trim(), key)
    assert.deepEqual(params(value), params(catalog['zh-CN'][key]), key)
    assert.doesNotMatch(value, /[一-龥]/, key)
  }
  i18n.setLocale('ko')
  assert.equal(i18n.t('calendar.monthNames').split('|').length, 12)
  assert.equal(i18n.t('calendar.weekdays').split('|').length, 7)
  assert.equal(i18n.t('detail.weekdays').split('|').length, 7)
})
