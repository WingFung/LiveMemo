// Called by offline.cjs in a disposable tab. Match components by their position
// in the same screen, never by translated text or the total page height.
module.exports = async function narrowLayout() {
  const range = document.createRange()
  const metrics = document.createElement('canvas').getContext('2d')
  const results = new Map()
  const errors = []

  function measure(screen, root = app) {
    const lang = LiveMemoI18n.getLocale()
    function record(key, count, text) {
      const id = screen + key
      if (lang === 'zh-CN' || lang === 'zh-TW') {
        results.set(id, Math.min(results.get(id) ?? Infinity, count))
      } else if (count > results.get(id)) {
        errors.push([innerWidth, lang, id, results.get(id), count, text.slice(0, 100)])
      }
    }
    function visit(el, path) {
      if (!el.getClientRects().length || el.matches('svg,option,textarea')) return
      const style = getComputedStyle(el)
      if (el.matches('input[placeholder],select')) {
        const room = el.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
        const value = el.placeholder || el.selectedOptions?.[0]?.text || ''
        metrics.font = style.fontSize + ' ' + style.fontFamily
        record(path + '/field', Number(metrics.measureText(value).width > room + 1), value)
      }
      for (const [i, node] of el.childNodes.entries()) {
        if (node.nodeType !== Node.TEXT_NODE || !node.data.trim()) continue
        range.selectNodeContents(node)
        // Fallback fonts can give multiple fragments on one line different tops.
        const tops = []
        for (const rect of range.getClientRects()) {
          if (rect.width && !tops.some(y => Math.abs(y - rect.top) < 4)) tops.push(rect.top)
        }
        if (tops.length) record(path + '/text' + i, tops.length, node.data)
      }
      if (style.display.includes('grid')) {
        record(path + '/grid', style.gridTemplateRows.split(' ').length, el.className)
      } else if (style.flexWrap === 'wrap') {
        const children = [...el.children].filter(c => c.offsetHeight)
        const rows = new Set(children.map(c => Math.round(c.offsetTop + c.offsetHeight / 2)))
        record(path + '/rows', rows.size, el.className)
      }
      if (el.clientWidth && !el.matches('input,select'))
        record(path + '/overflow', Number(el.scrollWidth > el.clientWidth + 2), el.className)
      for (const [i, child] of [...el.children].entries()) visit(child, path + '.' + i)
    }
    for (const details of root.querySelectorAll('details')) details.open = true
    visit(root, '')
  }

  // The export tests render real posters. Use constant dimensions here to
  // compare the surrounding controls without waiting for canvas work.
  prepareShare = () => {
    const hint = document.querySelector('#sizeHint')
    if (hint) hint.innerHTML = '2160 × 2086' + (view.layout === 'wall'
      ? ic('Maximize2', 14) + LiveMemoI18n.t('wall.zoom')
      : ' · ' + LiveMemoI18n.t('share.tapToEnlarge'))
  }
  function show(page, props = {}, name = page) {
    view = { page, ...props }
    render()
    measure(name)
  }
  function dialog(open, name = open.name) {
    open()
    measure(name, modal)
    modal.close()
  }
  for (const lang of ['zh-CN', 'zh-TW', 'en', 'ja', 'ko']) {
    LiveMemoI18n.setLocale(lang)
    db = baseState()
    db.year = 2026
    ledger = { lastExport: 0, lastChecked: 0, changes: 0, history: [] }
    for (const page of ['home', 'recap', 'backup', 'me', 'timeline']) show(page, {}, 'empty-' + page)
    const first = { ...blank(), id: 'a', artist: 'Echo', title: 'Daylight', short: 'Light',
      city: 'Tokyo', start: '2026-09-12', end: '2026-09-12', status: '已参加' }
    db.items = [first, { ...first, id: 'b', start: '2026-09-13', end: '2026-09-13' },
      { ...first, id: 'c', artist: 'Pulse', start: '2026-09-24', end: '2026-09-24', status: '已购票' }]
    for (const page of ['home', 'me', 'recap', 'add', 'copy', 'paste', 'album', 'trash', 'manage', 'backup']) show(page)
    show('storage')
    await refreshStorage()
    measure('storage-ready')
    ledger.lastExport = ledger.lastChecked = Date.parse('2026-12-29T17:31:55Z')
    ledger.changes = 12
    ledger.history = [{ at: ledger.lastExport, reason: '修改应用主题色', data: db }]
    db.trash = [{ ...first, id: 'd', deleted: Date.now() }]
    for (const page of ['backup', 'me', 'timeline', 'trash']) show(page, {}, 'saved-' + page)
    incoming = { state: structuredClone(db), files: new Map(), manifest: { created: ledger.lastExport },
      selected: new Set(), useBackup: new Set() }
    for (const mode of ['select', 'full']) {
      incoming.mode = mode
      show('restorePage', {}, mode)
    }
    incoming = null
    show('calendar', { m: 9 })
    dialog(() => document.querySelector('[data-a="months"]').click(), 'months')
    for (const open of [filterSheet, yearSheet, editSignature, installSheet, languageSheet, themeSheet]) dialog(open)
    draft = blank()
    show('edit', {}, 'new')
    dialog(() => datePicker('start'), 'date')
    draft = structuredClone(first)
    for (const page of ['memory', 'detail', 'edit']) show(page, { id: first.id })
    dialog(() => {
      pickImage(draft)
      modal.querySelector('[aria-controls="posterSearch"]').click()
    }, 'poster')
    review = [{ s: first, line: 'Echo' }, { partial: blank(), line: 'Pulse', issues: ['issue.city', 'issue.date'] }]
    show('verify')
    show('edit', { index: 0 }, 'review')
    for (const layout of ['wall', 'tickets', 'journal', 'print', 'stub', 'type']) {
      const single = ['print', 'stub', 'type'].includes(layout)
      const props = single ? { layout, ids: [first.id] } : { layout }
      if (!single) show('labels', props, layout + '-names')
      show('share', props, layout)
      if (layout === 'wall') {
        for (const open of [chooseShows, sharePreferences, coverSheet]) dialog(open)
        dialog(() => editWallPhoto(first.id, 'list'), 'crop')
      }
      if (layout === 'print') {
        dialog(() => editSingleCopy(first), 'singleText')
        dialog(() => singlePicker(first, layout), 'singlePicker')
        dialog(singleSettings)
      }
      const format = posterStyle(layout)
      show('share', { ...props, format }, layout + '-format')
      if (!single) show('share', { ...props, format, design: true }, layout + '-style')
    }
  }
  return errors
}
