let shareBlob
function shareName(s) {
  if (!s) return ''
  if (s.picks) return s.artist
  let a = s.artist
  return (
    a +
    (sub(s)
      ? '「' +
        sub(s)
          .replace(/ (-FINAL-|-Extra-)$/, '」$1')
          .replace(/^(?!.*」)(.*)$/, '$1」')
      : '')
  )
}

// Older collections keep their original aliases as read-only defaults.
function shareAlias(s, layout) {
  return s.shareLabels?.[layout] ?? db.labels[s.id] ?? ''
}
// A wall override belongs to the current share, never to saved template preferences.
const wallGrouping = () => view.draftGrouping ?? view.wallGrouping ?? homeGrouping()
function shareGroups(shows, layout) {
  const grouping = layout === 'wall' ? wallGrouping() : layout === 'tickets' ? 'separate' : 'merged'
  return cards(shows, grouping)
}
function nameGroups(layout) {
  const ids = view.ids && new Set(view.ids)
  return shareGroups(yearItems().filter((s) => !ids || ids.has(s.id)), layout)
}
function labels() {
  const layout = view.layout
  const rows = nameGroups(layout)
  const perShow = layout === 'tickets' || (layout === 'wall' && wallGrouping() === 'separate')
  const name = LiveMemoI18n.t('share.layout.' + layout + '.name')
  const targets = Object.entries(styles).filter(([k]) => k !== layout)
  return (
    topbar(name + ' · ' + LiveMemoI18n.t('alias.short')) +
    (rows.length
      ? `
    <p class="notice">${LiveMemoI18n.t('alias.hint', { name })}</p>
    <form id="labels">
    ${rows.map((s) => field(esc(when(s) + ' · ' + s.city), s.id, shareAlias(s, layout) || shareName(s), 'maxlength="100" placeholder="' + esc(shareName(s)) + '"')).join('')}
    <div class="alias-actions">
      <div>${LiveMemoI18n.t('alias.sync')}${targets.map(([key]) => `<label><input type="checkbox" data-sync="${key}">${LiveMemoI18n.t('share.layout.' + key + '.name')}</label>`).join('')}</div>
      <small>${LiveMemoI18n.t('alias.overwrite')}${perShow ? ' ' + LiveMemoI18n.t('alias.early') : ''}</small>
      <button class="primary">${LiveMemoI18n.t('alias.save', { name })}</button>
    </div></form>`
      : '<p class="empty">' + LiveMemoI18n.t('alias.empty') + '</p>')
  )
}
document.addEventListener('change', (e) => {
  if (!e.target.matches('#labels [data-sync]')) return
  const count = document.querySelectorAll('#labels [data-sync]:checked').length
  $('#labels button.primary').textContent = count
    ? LiveMemoI18n.t('alias.multi', { count: 1 + count })
    : LiveMemoI18n.t('alias.save', { name: LiveMemoI18n.t('share.layout.' + view.layout + '.name') })
})
function assignAlias(s, key, value) {
  const labels = { ...s.shareLabels }
  if (value === (db.labels[s.id] || '')) delete labels[key]
  else labels[key] = value
  if (Object.keys(labels).length) s.shareLabels = labels
  else delete s.shareLabels
}
async function saveLabels(form) {
  const layout = view.layout
  const targets = Array.from(form.querySelectorAll('[data-sync]:checked'), (el) => el.dataset.sync)
  const edits = new Map()
  for (const input of form.querySelectorAll('input[name]')) {
    if (input.value.trim() === input.defaultValue.trim()) continue
    const value = input.value.trim()
    edits.set(input.name, value === shareName(find(input.name)) ? '' : value)
  }
  // Expand edits to the source card's dates, then regroup for each destination.
  for (const { id, members } of nameGroups(layout)) {
    if (!edits.has(id)) continue
    for (const member of members) {
      edits.set(member.id, edits.get(id))
      assignAlias(member, layout, edits.get(id))
    }
  }
  for (const target of targets) {
    for (const { members } of nameGroups(target)) {
      const first = members.find(s => edits.has(s.id))
      if (first) for (const member of members) assignAlias(member, target, edits.get(first.id))
    }
  }
  if (!edits.size || (await save('修改' + styles[layout][0] + '短名称'))) back()
}

const shareList = () =>
  yearItems().filter((s) =>
    view.ids ? view.ids.includes(s.id) : view.past ? statusOf(s) === '已参加' : inTour(s),
  )
const styles = {
  wall: ['海报墙', '点海报换图、取景或改名，点底栏切换内容'],
  tickets: ['票根', '每场一张票，连演的每一天单独留念'],
  journal: ['年表', '按时间排列，保留演出名和音乐节阵容'],
}
const layoutIcons = {
  print: 'Image', stub: 'PosterStub', type: 'TextOnly',
  wall: 'PosterWall', tickets: 'Stub', journal: 'Timeline',
}
function singleImage(s) {
  return (view.singleArt?.id === s.id && mediaURL(view.singleArt.key)) || src(s)
}
function singleCopy(s) {
  const title = s.title.startsWith(s.artist + ' ') ? s.title.slice(s.artist.length).trim() : s.title
  return { id: s.id, artist: s.artist, title: s.picks ? s.picks.join('  /  ') : title || s.short }
}
function editSingleCopy(s) {
  const original = singleCopy(s)
  const copy = view.singleCopy?.id === s.id ? view.singleCopy : original
  sheet(
    LiveMemoI18n.t('share.singleText'),
    `<form id="singleText">
    ${field(s.picks ? LiveMemoI18n.t('share.festivalName') : LiveMemoI18n.t('share.artist'), 'artist', copy.artist, 'required maxlength="100"')}
    ${field(s.picks ? LiveMemoI18n.t('share.lineupArtist') : LiveMemoI18n.t('share.showName'), 'title', copy.title, 'maxlength="300"')}
    <p class="notice">${LiveMemoI18n.t('share.onlyShare')}</p>
    <div class="flex">${btn('restoreText', LiveMemoI18n.t('share.restoreOriginal'), 'pill')}${s.short && !s.picks ? btn('compactText', LiveMemoI18n.t('share.shortTitle'), 'pill') : ''}</div>
    <button class="primary">${LiveMemoI18n.t('share.applyText')}</button></form>`,
  )
  const form = $('#singleText')
  form.querySelector('[data-a=restoreText]').onclick = () => {
    form.elements.artist.value = original.artist
    form.elements.title.value = original.title
  }
  const short = form.querySelector('[data-a=compactText]')
  if (short)
    short.onclick = () => {
      form.elements.title.value = s.short
    }
  form.onsubmit = (e) => {
    e.preventDefault()
    const artist = form.elements.artist.value.trim()
    if (!artist) return toast(LiveMemoI18n.t('share.needName'))
    view.singleCopy = { id: s.id, artist, title: form.elements.title.value.trim() }
    modal.close()
    render()
  }
}
function singleSettings() {
  const opts = db.options
  const flags = [
    ['noDate', LiveMemoI18n.t('share.hideDate'), !!opts.noDate],
    ['noCity', LiveMemoI18n.t('share.hideCity'), !!opts.noCity],
    ['singleVenue', LiveMemoI18n.t('share.showVenue'), opts.singleVenue ?? !opts.noCity],
    ['singleSignature', LiveMemoI18n.t('share.showSignature'), opts.singleSignature !== false],
  ]
  sheet(
    LiveMemoI18n.t('share.singleSettings'),
    `<form id="singleSettings">
    ${flags.map(([key, t, on]) => `<label class="row">${t}<input type="checkbox" name="${key}" ${on ? 'checked' : ''}></label>`).join('')}
    <p class="notice">${LiveMemoI18n.t('share.privacy')}</p>
    <button class="primary">${LiveMemoI18n.t('share.applySettings')}</button></form>`,
  )
  $('#singleSettings').onsubmit = async (e) => {
    e.preventDefault()
    const f = new FormData(e.target)
    for (const [key] of flags) db.options[key] = f.has(key)
    modal.close()
    await save('修改单场分享设置')
    render()
  }
}
function singlePicker(s, layout) {
  const keys = unique([s.art, ...(s.gallery || [])]).filter((key) => storedMedia.has(key))
  const originalView = view
  const use = (key) => {
    view.singleArt = { id: s.id, key }
    view.layout = layout
    modal.close()
    render()
  }
  sheet(
    LiveMemoI18n.t('wall.choose'),
    `<div class="choices">${keys
      .map((k, i) =>
        btn(
          'localArt:' + i,
          `<img src="${mediaURL(k)}" alt="${LiveMemoI18n.t('wall.poster', { count: i + 1 })}">`,
          singleImage(s) === mediaURL(k) ? 'on' : '',
        ),
      )
      .join('')}</div>
    <input id="addPoster" type="file" accept="image/*" style="display:none">
    ${posterActions('localPhoto')}
    <p class="notice">${LiveMemoI18n.t(s.art ? 'wall.existing' : 'wall.new')}</p>`,
  )
  modal.querySelectorAll('[data-a^="localArt:"]').forEach((el, i) => {
    el.onclick = () => use(keys[i])
  })
  setupPosterSearch(s.artist, s.picks ? '' : s.title)
  const input = $('#addPoster')
  const add = modal.querySelector('[data-a=localPhoto]')
  add.onclick = () => input.click()
  input.onchange = async () => {
    const file = input.files[0]
    input.value = ''
    if (!file || busy) return
    add.disabled = true
    const id = await readPhoto(file)
    add.disabled = false
    if (!id || !input.isConnected || view !== originalView || !modal.open || busy || find(s.id) !== s)
      return
    storedMedia.set(id, file)
    s.gallery = unique([...(s.gallery || []), s.art, id].filter(Boolean))
    if (!s.art) s.art = id
    if ((await save('添加演出海报')) && view === originalView) use(id)
  }
}
function recommend(shows) {
  if (shows.length === 1) return singleImage(shows[0]) ? 'print' : 'type'
  return 'wall'
}
function currentLayout(shows) {
  const available = shows.length === 1 ? singleControls : styles
  return Object.hasOwn(available, view.layout) ? view.layout : recommend(shows)
}
function designName(layout, style) {
  if (Object.hasOwn(singleControls, layout)) {
    const [key] = singleControls[layout]
    return LiveMemoI18n.t('share.' + key + '.' + style[key])
  }
  if (layout === 'wall') return LiveMemoI18n.t('share.look.' + style.look)
  if (layout === 'journal') return LiveMemoI18n.t('share.decal.' + style.decal)
  return LiveMemoI18n.t('share.finish.' + style.finish)
}
function wallContentHint(content) {
  if (content === 'none') return LiveMemoI18n.t('share.footerNoneHint')
  if (content === 'stops') return LiveMemoI18n.t(db.options.noCity ? 'share.stopsHiddenHint' : 'share.stopsHint')
  if (content === 'favorite') return LiveMemoI18n.t(counts(shareList()).length ? 'share.favoriteHint' : 'share.noArtistsHint')
  const shows = shareList()
  return [
    LiveMemoI18n.t('share.statShows', { count: shows.length }),
    LiveMemoI18n.t('share.statArtists', { count: counts(shows).length }),
    ...(db.options.noCity ? [] : [LiveMemoI18n.t('share.statCities', { count: counts(shows, false).length })]),
  ].join(' · ')
}
function colorRow(key, label, value, current, reset, swatches) {
  const selected = value === reset
  const custom = !selected && !swatches.some(([, hex, id = hex]) => id === value)
  const preset = (id, name, hex) =>
    btn(
      'formatChoice:' + key + ':' + id,
      hex ? `<i style="background:${hex}"></i>` : LiveMemoI18n.t('share.default'),
      hex ? 'tone' : 'tone-reset',
      `aria-label="${name}" title="${name}" aria-pressed="${value === id}"`,
    )
  return `<div class="wall-color" role="group" aria-label="${label}">
    <span>${label}</span>
    ${preset(reset, LiveMemoI18n.t('share.default'))}
    ${swatches.map(([name, hex, id = hex]) => preset(id, LiveMemoI18n.t(name), hex)).join('')}
    <label class="tone-picker ${custom ? 'is-custom' : ''}" title="${LiveMemoI18n.t('share.customColor', { label })}">
      <i style="--tone:${current}"></i><span>${LiveMemoI18n.t('share.custom')}</span>
      <input type="color" aria-label="${LiveMemoI18n.t('share.customColor', { label })}" data-color="${key}" value="${current}">
    </label>
  </div>`
}
function singleDesignPanel(layout, style) {
  const [key, values] = singleControls[layout]
  const { ground, stock, accent } = singleColors(layout, style)
  const options = values.map(value => [value, LiveMemoI18n.t('share.' + key + '.' + value)])
  const paper = layout === 'stub'
    ? colorRow('stock', LiveMemoI18n.t('share.paper'), style.stock, stock, 'auto',
        ticketSwatches.map(([name, hex]) => [name, hex]))
    : ''
  return `<div class="single-design">
    ${formatRow(key, LiveMemoI18n.t('share.' + key), options, style[key])}
    <div class="wall-colors">
      ${paper}
      ${colorRow('ground', LiveMemoI18n.t('share.backgroundColor'), style.ground, ground, 'auto', sheetGrounds)}
      ${colorRow('accent', LiveMemoI18n.t('share.accentColor'), style.accent, accent, 'auto', wallAccents)}
    </div>
  </div>`
}
function designPanel(layout, style) {
  if (Object.hasOwn(singleControls, layout)) return singleDesignPanel(layout, style)
  const choice = (key, value, content, cls = '') =>
    btn(
      'formatChoice:' + key + ':' + value,
      content,
      cls,
      'aria-pressed="' + (value === style[key]) + '"',
    )
  if (layout === 'wall') {
    const colors = wallColors(style)
    const bars = Object.entries(wallBars)
      .filter(([id]) => id !== 'theme')
      .map(([id, [label, hex]]) => [label, hex, id])
    const classic = style.look === 'classic'
    const ground = classic
      ? colorRow('ground', LiveMemoI18n.t('share.backgroundColor'), style.ground, style.ground, wallGrounds[0][1], wallGrounds.slice(1))
      : ''
    const accent = colorRow(
      'accent',
      LiveMemoI18n.t('share.accentColor'),
      style.accent,
      style.accent === 'auto' ? colors.dateInk : style.accent,
      'auto',
      wallAccents,
    )
    const footer =
      style.content === 'none'
        ? ''
        : colorRow('bar', LiveMemoI18n.t('share.footerColor'), style.bar, colors.footerFill, 'theme', bars)
    return `<div class="decisions walls" style="--ground:${style.ground};--contrast:${readableInk(style.ground, '#19191d', '#fff8ed')}">${Object.entries(
      wallLooks,
    )
      .map(([k, title]) =>
        choice('look', k, '<i aria-hidden="true" class="sw-' + k + '"><b></b></i>' + LiveMemoI18n.t('share.look.' + k)),
      )
      .join('')}</div>
    <div class="wall-colors">${ground}${accent}</div>
    <section class="wall-footer" aria-label="${LiveMemoI18n.t('share.footer')}">
      <div class="wall-footer-head"><b>${LiveMemoI18n.t('share.footer')}</b><small>${wallContentHint(style.content)}</small></div>
      <div class="format-seg" role="group" aria-label="${LiveMemoI18n.t('share.footerContent')}">${Object.entries(wallContent)
        .map(([k, v]) => choice('content', k, LiveMemoI18n.t('share.wallContent.' + k)))
        .join('')}</div>
      ${footer}
    </section>`
  }
  const { bg, spot } = sheetColors(layout, style)
  const colors = `<div class="wall-colors">
    ${colorRow('ground', LiveMemoI18n.t('share.backgroundColor'), style.ground, bg, 'auto', sheetGrounds)}
    ${colorRow('accent', LiveMemoI18n.t('share.accentColor'), style.accent, style.accent === 'auto' ? spot : style.accent, 'auto', wallAccents)}
  </div>`
  if (layout === 'tickets') {
    const blend = style.finish === 'blend'
    const swatches = ticketSwatches
      .map(([name, stock, end], i) =>
        btn(
          'formatChoice:swatch:' + i,
          '<i style="background:' +
            (blend ? 'linear-gradient(120deg,' + stock + ',' + end + ')' : stock) +
            '"></i>',
          '',
          `aria-label="${LiveMemoI18n.t(name)}" aria-pressed="${style.stock === stock && (!blend || style.end === end)}"`,
        ),
      )
      .join('')
    const input = (key, title, color = style[key]) =>
      `<label class="choose-ink"><i style="background:${color}"></i>${title}<input type="color" value="${color}" data-color="${key}" aria-label="${title}"></label>`
    const cycle = style.finish === 'cycle'
    const controls = cycle
      ? `<div class="ink-mix four-inks">${style.cycle.map((color, i) => input('cycle' + i, LiveMemoI18n.t('share.colorNumber', { count: i + 1 }), color)).join('')}</div>`
      : `<div class="ink-presets">${swatches}</div>
      <div class="ink-mix">${input('stock', LiveMemoI18n.t(blend ? 'share.startColor' : 'share.customTicketColor'))}${blend ? input('end', LiveMemoI18n.t('share.endColor')) : ''}</div>`
    const hint = cycle
      ? LiveMemoI18n.t('share.cycleHint')
      : ticketInk(style).wash
        ? LiveMemoI18n.t('share.lightenedHint')
        : LiveMemoI18n.t('share.contrastHint')
    return `<div class="ticket-style">
      <div class="format-seg" role="group" aria-label="${LiveMemoI18n.t('share.ticketColor')}">${Object.entries(ticketFinishes)
        .map(([k, v]) => choice('finish', k, LiveMemoI18n.t('share.finish.' + k)))
        .join('')}</div>
      ${controls}
      <p class="design-hint">${hint}</p>
    </div>${colors}`
  }
  const src = mediaURL(style.stickerId)
  const options = Object.entries(decals)
    .filter(([k]) => k !== 'own')
    .map(([k, name]) =>
      choice(
        'decal',
        k,
        '<canvas data-stamp="' + k + '" width="180" height="110" aria-hidden="true"></canvas>' + LiveMemoI18n.t('share.decal.' + k),
      ),
    )
    .join('')
  const upload = btn(
    'formatUpload',
    ic('ImagePlus', 17) + (src ? LiveMemoI18n.t('wall.replace') : LiveMemoI18n.t('wall.sticker')),
    'pick-sticker',
  )
  return `<div class="decisions stickers">${options}</div>
    <div class="sticker-files">${src ? choice('decal', 'own', '<img src="' + src + '" alt="">' + LiveMemoI18n.t('share.decal.own')) + upload + btn('formatRemove', LiveMemoI18n.t('photo.remove'), 'remove-sticker') : upload}</div>
    <input id="stickerFile" type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden style="display:none">
    <p class="design-hint">${LiveMemoI18n.t('wall.png')}</p>${colors}`
}
function paintStamps() {
  for (const el of document.querySelectorAll('[data-stamp]')) {
    const ctx = el.getContext('2d')
    ctx.translate(90, 55)
    if (el.dataset.stamp === 'none') {
      ctx.strokeStyle = '#adada8'
      ctx.lineWidth = 5
      ctx.beginPath()
      ctx.arc(0, 0, 29, 0, Math.PI * 2)
      ctx.moveTo(-20, 20)
      ctx.lineTo(20, -20)
      ctx.stroke()
    } else {
      ctx.scale(0.46, 0.46)
      ctx.translate(-837, -225)
      const { spot } = sheetColors('journal', view.format)
      journalArt(ctx, el.dataset.stamp, '#172329', accentOn('#ededeb', spot), String(db.year))
    }
  }
}
document.addEventListener('change', async (e) => {
  const el = e.target
  if (!view.design || !view.format || busy || working) return
  if (el.dataset.color) return formatAction('formatChoice', el.dataset.color + ':' + el.value)
  if (el.id !== 'stickerFile') return
  const file = el.files[0]
  el.value = ''
  const stickerId = await readPhoto(file)
  if (!stickerId || !el.isConnected || busy || working) return
  storedMedia.set(stickerId, file)
  view.format = { ...view.format, stickerId, decal: 'own' }
  render()
})
function formatActions(label) {
  return `<div class="format-actions">${btn('formatReset', LiveMemoI18n.t('share.resetDefault'), 'small')}${btn('formatCancel', LiveMemoI18n.t('common.cancel'), 'plain')}${btn('formatApply', LiveMemoI18n.t('share.saveFormat', { label }), 'primary')}</div>`
}
function wallSizeNote(style, plan) {
  const n = plan.groups.length
  const grid = wallGrid(n, plan.cols, style)
  if (!grid.overflow) return ''
  const cols = plan.choices.find((c) => !wallGrid(n, c, style).overflow)
  const tip = cols ? LiveMemoI18n.t('wall.columns', { cols, label: grid.label }) : LiveMemoI18n.t('wall.reduce')
  return `<p class="grid-note">${LiveMemoI18n.t('wall.overflow')} ${tip}</p>`
}
function formatRow(key, name, choices, selected) {
  return `<div class="format-row"><span>${name}</span><div class="format-seg" role="group" aria-label="${name}">${choices.map(([v, t]) => btn('formatChoice:' + key + ':' + v, t, '', 'aria-pressed="' + (selected === v) + '"')).join('')}</div></div>`
}
function typographyPanel(layout, shows, style) {
  const plan = columnPlan(layout, shows, style)
  const row = (key, name, choices, selected = style[key]) => formatRow(key, name, choices, selected)
  const auto = plan.choices.includes(style.columns) ? style.columns : 0
  return `<div class="format-box">
    ${
      layout === 'wall'
        ? row('grouping', LiveMemoI18n.t('share.thisWall'), [
            ['merged', LiveMemoI18n.t('filter.mergeRuns')],
            ['separate', LiveMemoI18n.t('filter.separateShows')],
          ], wallGrouping()) +
          row(
            'aspect',
            LiveMemoI18n.t('share.aspect'),
            Object.entries(wallAspects).map(([k, v]) => [k, k === 'free' ? LiveMemoI18n.t('share.unlimited') : v[0]]),
          )
        : ''
    }
    ${plan.choices.length > 1 ? row('columns', LiveMemoI18n.t('share.columns'), [[0, LiveMemoI18n.t('share.auto')], ...plan.choices.map((v) => [v, LiveMemoI18n.t('share.columnCount', { count: v })])], auto) : ''}
    ${layout === 'wall' ? wallSizeNote(style, plan) : ''}
    ${row('size', LiveMemoI18n.t('share.fontSize'), [
      [88, LiveMemoI18n.t('share.small')],
      [100, LiveMemoI18n.t('share.standard')],
      [112, LiveMemoI18n.t('share.large')],
    ])}
    ${row('face', LiveMemoI18n.t('share.font'), [
      ['system', LiveMemoI18n.t('share.sans')],
      ['book', LiveMemoI18n.t('share.serif')],
      ['code', LiveMemoI18n.t('share.mono')],
    ])}
    ${
      Object.hasOwn(styles, layout)
        ? ''
        : row(
            'palette',
            LiveMemoI18n.t('share.textColor'),
            Object.entries(colorSets).map(([key, [name, fg, spot]]) => [
              key,
              `<i style="background:${spot || '#e74622'}"></i>${LiveMemoI18n.t('share.palette.' + key)}`,
            ]),
          )
    }
    ${formatActions(LiveMemoI18n.t('share.typography'))}
  </div>`
}
async function formatAction(a, v) {
  const shows = shareList(),
    layout = currentLayout(shows)
  if (a === 'formatStart' || a === 'formatDesign') {
    view.design = a === 'formatDesign'
    view.format = posterStyle(layout)
    view.y = 0
  } else if (!view.format) return
  else if (a === 'formatUpload') return $('#stickerFile').click()
  else if (a === 'formatRemove') {
    view.format.stickerId = ''
    if (view.format.decal === 'own') view.format.decal = 'none'
  } else if (a === 'formatChoice' && layout === 'wall' && v.startsWith('grouping:')) {
    const grouping = v.split(':')[1]
    if (grouping === wallGrouping()) return
    view.draftGrouping = grouping
    view.y = scrollY
  } else if (a === 'formatChoice') {
    const [key, value] = v.split(':')
    let patch
    if (key === 'swatch') {
      patch = { stock: ticketSwatches[value][1], end: ticketSwatches[value][2] }
    } else if (/^cycle[0-3]$/.test(key)) {
      const cycle = [...view.format.cycle]
      cycle[Number(key.at(-1))] = value
      patch = { cycle }
    } else patch = { [key]: ['columns', 'size'].includes(key) ? Number(value) : value }
    const draft = posterStyle(layout, { ...view.format, ...patch })
    if (JSON.stringify(draft) === JSON.stringify(view.format)) return
    view.format = draft
    view.y = scrollY
  } else if (a === 'formatReset') {
    const defaults = posterStyle(layout, {})
    if (view.design) {
      Object.assign(view.format, decoration(layout, { stickerId: view.format.stickerId }))
    } else {
      view.format = { ...defaults, ...decoration(layout, view.format) }
      if (layout === 'wall') view.draftGrouping = homeGrouping()
    }
  } else {
    if (a === 'formatApply') {
      const style = posterStyle(layout, view.format)
      if (JSON.stringify(style) !== JSON.stringify(posterStyle(layout))) {
        db.options.typography = { ...db.options.typography, [layout]: style }
        if (!(await save(view.design ? '修改分享风格' : '修改分享排版'))) return
      }
      if (view.draftGrouping) view.wallGrouping = view.draftGrouping
    }
    delete view.draftGrouping
    delete view.format
    delete view.design
    view.y = 0
  }
  render()
}
// A share started from the wall or recap always belongs to a single year.
// Switching years rebuilds the selection from the original filters, never from another year's IDs.
function openYearShare(year, shareFilters, replace = false) {
  const props = { year, shareFilters }
  if (replace && view.wallGrouping) props.wallGrouping = view.wallGrouping
  if (Object.values(shareFilters).some(Boolean))
    props.ids = filtered(shareFilters).filter(s => yearOf(s) === year && inTour(s)).map(s => s.id)
  go('share', props, replace)
}
function shareYears() {
  return unique(filtered(view.shareFilters).filter(inTour).map(yearOf)).sort((a, b) => b - a)
}
function shareTitle(one) {
  const title = LiveMemoI18n.t(one ? 'share.singleShare' : 'share.makeShare')
  if (!view.shareFilters) return title
  const label = `<span>${db.year}</span> ${title}`
  if (shareYears().length < 2) return `<span class="share-year">${label}</span>`
  return btn('shareYears', label + ic('ChevronDown', 15), 'share-year',
    `aria-label="${title} · ${db.year} · ${LiveMemoI18n.t('home.selectYear')}"`)
}
function share() {
  const shows = shareList(),
    best = recommend(shows)
  const one = shows.length === 1
  const choices = Object.fromEntries(Object.keys(one ? singleControls : styles).map(key => [key, [LiveMemoI18n.t('share.layout.' + key + '.name'), LiveMemoI18n.t('share.layout.' + key + '.desc')]]))
  const layout = currentLayout(shows)
  const style = posterStyle(layout, view.format)
  const plan = columnPlan(layout, shows, style)
  const formatButton = btn('formatStart', '<b>Aa</b> ' + LiveMemoI18n.t('share.format'), 'format-open')
  const picture = one && singleImage(shows[0])
  const scope = view.ids ? LiveMemoI18n.t('share.custom') : view.past ? LiveMemoI18n.t('share.attended') : LiveMemoI18n.t('share.withTickets')
  const head = topbar(shareTitle(one), shows.length ? formatButton : '')
  const range = btn(
    'chooseShows',
    ic('Tickets', 17) + scope + ' · ' + shows.length + ' ' + LiveMemoI18n.t(shows.length === 1 ? 'share.showOne' : 'share.showMany') + ic('ChevronDown', 15),
    'range-btn',
  )
  if (!shows.length)
    return head + range + '<p class="notice">' + LiveMemoI18n.t('share.noShows') + '</p>'
  const tools = one
    ? [
        ['singleArt', 'ImagePlus', picture ? LiveMemoI18n.t('share.poster') : LiveMemoI18n.t('share.addPoster')],
        ['singleText', 'Pencil', LiveMemoI18n.t('share.text')],
        ['name', 'UserRoundPen', LiveMemoI18n.t('share.signature')],
        ['singleSettings', 'Settings2', LiveMemoI18n.t('share.settings')],
      ]
    : [
        ...(layout === 'wall' ? [['covers', 'Image', LiveMemoI18n.t('share.covers')]] : []),
        ['labels', 'Pencil', LiveMemoI18n.t('share.shortNames')],
        ['name', 'UserRoundPen', LiveMemoI18n.t('share.signature')],
        ['sharePrefs', 'Settings2', LiveMemoI18n.t('share.settings')],
      ]
  const proof =
    layout === 'wall'
      ? '<div class="proof wall-proof"><div class="wall-paper"><img id="print" alt="' + LiveMemoI18n.t('wall.preview') + '"><div class="wall-hits"></div></div></div>'
      : btn('preview', '<img id="print" alt="' + LiveMemoI18n.t('wall.expand') + '">', 'proof')
  const hint =
    layout === 'wall'
      ? btn('zoomWall', LiveMemoI18n.t('share.rendering'), 'wall-zoom-btn', 'id="sizeHint" disabled')
      : '<small id="sizeHint" aria-live="polite">' + LiveMemoI18n.t('share.rendering') + '</small>'
  if (view.format) {
    const editing = LiveMemoI18n.t(view.design ? 'share.style' : 'share.typography')
    const info = view.design
      ? designName(layout, style)
      : plan.choices.length > 1
        ? LiveMemoI18n.t('share.columnCount', { count: plan.cols })
        : LiveMemoI18n.t('share.currentTemplate')
    return `<header class="between studio format-head">${btn('formatCancel', ic('ChevronLeft') + LiveMemoI18n.t('common.back'))}<b>${choices[layout][0]} · ${editing}</b><small>${info}</small></header>
      <div class="studio formatting ${view.design ? 'designing' : ''}">${proof}${hint}${view.design ? designPanel(layout, style) + formatActions(editing) : typographyPanel(layout, shows, style)}</div>`
  }
  const layoutInfo =
    layout === 'wall' && style.aspect !== 'free'
      ? (currentWallGrid(shows, style).overflow ? LiveMemoI18n.t('share.unlimited') : wallAspects[style.aspect][0]) +
        ' · ' + LiveMemoI18n.t('share.columnCount', { count: plan.cols })
      : plan.choices.length > 1
        ? (plan.choices.includes(style.columns) ? '' : LiveMemoI18n.t('share.auto') + ' · ') + LiveMemoI18n.t('share.columnCount', { count: plan.cols })
        : style.size + '%'
  return (
    head +
    `<div class="studio ${one ? 'solo' : ''}">
    <div class="between">${range}${hint}</div>
    ${proof}
    <div class="template-strip" role="group" aria-label="${LiveMemoI18n.t('share.chooseLayout')}">${Object.entries(choices)
      .map(([key, [name]]) =>
        btn(
          'layout:' + key,
          ic(layoutIcons[key], 22) + name,
          key === layout ? 'chosen' : '',
          'aria-pressed="' + (key === layout) + '"',
        ),
      )
      .join('')}</div>
    <div class="design-links">${btn('formatDesign', `<span>${LiveMemoI18n.t('share.style')}</span><span>${designName(layout, style)} ${ic('ChevronRight', 15)}</span>`, 'layout-link')}${btn('formatStart', `<span>${LiveMemoI18n.t('share.typography')}</span><span>${layoutInfo} ${ic('ChevronRight', 15)}</span>`, 'layout-link')}</div>
    <p class="style-tip">${best === layout ? '<b>' + LiveMemoI18n.t('share.recommended') + '</b>' : ''}${one && !picture ? LiveMemoI18n.t('share.addPosterTip') : layout === 'wall' && style.content === 'none' ? LiveMemoI18n.t('wall.hidden') : choices[layout][1]}</p>
    <div class="edit-bar">${tools.map(([a, k, t]) => btn(a, ic(k, 16) + t)).join('')}</div>
    ${btn('export', ic('Share2', 18) + LiveMemoI18n.t('share.exportImage'), 'primary', 'disabled')}
    <a id="download" class="center small" download="LiveMemo-${db.year}.jpg"></a>
    ${!one && !view.ids ? row('archiveYear', 'Bookmark', LiveMemoI18n.t('wall.archive'), db.recaps[db.year] ? LiveMemoI18n.t('wall.update') : '') : ''}
  </div>`
  )
}
function chooseShows() {
  const available = yearItems().filter(inTour)
  const selected = new Set(shareList().map((s) => s.id))
  const artists = counts(available).map(([a]) => a)
  sheet(
    LiveMemoI18n.t('share.chooseShows'),
    `<form id="pickShows"><div class="flex">
    ${btn('pickScope:all', LiveMemoI18n.t('share.withTickets'), 'pill')}${btn('pickScope:past', LiveMemoI18n.t('share.attendedOnly'), 'pill')}${btn('pickScope:none', LiveMemoI18n.t('share.clearSelection'), 'pill')}
    </div>
    ${artists.length > 1 ? `<select id="byArtist" aria-label="${LiveMemoI18n.t('share.byArtist')}"><option value="">${LiveMemoI18n.t('share.quickArtist')}</option>${artists.map((a) => `<option>${esc(a)}</option>`).join('')}</select>` : ''}
    ${available
      .map(
        (s) => `<label class="row">
      <input type="checkbox" value="${esc(s.id)}" ${selected.has(s.id) ? 'checked' : ''}>
      <span class="grow">${esc(s.artist)}<small class="clip">${esc([when(s), s.city, sub(s)].filter(Boolean).join(' · '))}</small></span>
      </label>`,
      )
      .join('')}
    <div class="controls"><button class="primary"></button></div></form>`,
  )
  const form = $('#pickShows'),
    submit = form.querySelector('button.primary')
  const choices = () => Array.from(form.querySelectorAll('input:checked'), (el) => el.value)
  const sync = () => {
    const n = choices().length
    submit.disabled = !n
    submit.textContent = n ? LiveMemoI18n.t(n === 1 ? 'share.useOne' : 'share.useMany', { count: n }) : LiveMemoI18n.t('share.selectShows')
  }
  form.onchange = (e) => {
    if (e?.target.id === 'byArtist' && e.target.value) {
      for (const el of form.querySelectorAll('input'))
        el.checked = people(find(el.value)).includes(e.target.value)
    } else if ($('#byArtist')) $('#byArtist').value = ''
    sync()
  }
  sync()
  form.onsubmit = (e) => {
    e.preventDefault()
    const ids = choices()
    if (!ids.length) return
    const past = available.filter((s) => statusOf(s) === '已参加')
    view.past =
      past.length !== available.length &&
      ids.length === past.length &&
      past.every((s) => ids.includes(s.id))
    view.ids = view.past || ids.length === available.length ? null : ids
    delete view.layout
    modal.close()
    render()
  }
}
function sharePreferences() {
  const opts = db.options
  sheet(
    LiveMemoI18n.t('share.generalSettings'),
    '<form id="options">' +
      field(LiveMemoI18n.t('share.mainTitle'), 'title', opts.title || 'MY LIVE TOUR', 'maxlength="24"') +
      [
        ['noCity', LiveMemoI18n.t('share.hideCity')],
        ['noDate', LiveMemoI18n.t('share.hideDate')],
        ['showVenue', LiveMemoI18n.t('share.showVenue')],
      ]
        .map(
          ([k, t]) =>
            `<label class="row">${t}<input type="checkbox" name="${k}" ${opts[k] ? 'checked' : ''}></label>`,
        )
        .join('') +
      '<button class="primary">' + LiveMemoI18n.t('share.applySettings') + '</button></form>',
  )
  $('#options').onsubmit = async (e) => {
    e.preventDefault()
    const f = new FormData(e.target)
    db.options = {
      ...opts,
      title: f.get('title').trim() || 'MY LIVE TOUR',
      noCity: f.has('noCity'),
      noDate: f.has('noDate'),
      showVenue: e.target.elements.showVenue ? f.has('showVenue') : !!opts.showVenue,
    }
    modal.close()
    await save('修改分享设置')
    render()
  }
}
// The editor and the exported wall share the same image rectangle.
const wallOriginal = (s) => s.members.find((m) => m.art)?.art || ''
const wallSource = (s) => db.covers[s.id] || wallOriginal(s)
function wallPosition(s, ref = wallSource(s), ignoreSaved = false) {
  const local = !ignoreSaved && s.wallCrop?.ref === ref ? s.wallCrop : null
  const fallback = ref === wallOriginal(s) ? s.members.find((m) => m.art === ref)?.crop : null
  const frame = local || fallback
  return {
    x: clipValue(frame?.x ?? 50, 0, 100),
    y: clipValue(frame?.y ?? 50, 0, 100),
    z: frame?.z ?? 1,
    fit: !!frame?.fit,
  }
}
function wallBounds(img, frame, wallHeight) {
  const z =
    (frame.fit ? Math.min : Math.max)(wallWidth / img.naturalWidth, wallHeight / img.naturalHeight) *
    frame.z
  const w = z * img.naturalWidth,
    h = z * img.naturalHeight
  return { w, h, x: ((wallWidth - w) * frame.x) / 100, y: ((wallHeight - h) * frame.y) / 100 }
}
function wallPickOverlay(ctx, h, photo) {
  const height = Math.min(h, photo ? 116 : 74)
  const fade = ctx.createLinearGradient(0, h - height, 0, h)
  fade.addColorStop(0, 'transparent')
  fade.addColorStop(1, '#020c21f5')
  ctx.fillStyle = photo ? fade : '#182337'
  ctx.fillRect(0, h - height, wallWidth, height)
}
function drawWallImage(ctx, img, frame, wallHeight) {
  const { x, y, w, h } = wallBounds(img, frame, wallHeight)
  ctx.drawImage(img, x, y, w, h)
}
function wallPhotos(s) {
  return unique([
    wallOriginal(s),
    wallSource(s),
    ...db.items
      .filter((m) => m.artist === s.artist)
      .flatMap((m) => [m.art, db.covers[m.id], ...(m.gallery || [])]),
  ]).filter((k) => storedMedia.has(k))
}
function wallPreviewHeight() {
  return currentWallGrid(shareList(), posterStyle('wall', view.format)).artHeight
}
function coverSheet(scroll = 0) {
  const cardsHTML = () =>
    shareGroups(shareList(), 'wall')
      .map((s) => {
        const art = wallSource(s)
        const action = art ? LiveMemoI18n.t('detail.edit') : LiveMemoI18n.t('wall.add')
        return btn(
          'reframe:' + s.id,
          cover({ ...s, art, crop: wallPosition(s) }) +
            `<div class="grow"><b class="clip">${esc(s.artist)}</b><small class="clip">${esc(sub(s))}</small><small>${esc(when(s) + ' · ' + s.city)}</small></div><span>${action}</span>`,
          'mini wall-mini',
        )
      })
      .join('')
  sheet(LiveMemoI18n.t('wall.cover'), '<p class="notice">' + LiveMemoI18n.t('wall.tip') + '</p>' + cardsHTML())
  const h = wallPreviewHeight()
  for (const cover of modal.querySelectorAll('.wall-mini .cover')) {
    cover.style.aspectRatio = wallWidth + '/' + h
    cover.style.width = Math.min(54, (88 * wallWidth) / h) + 'px'
  }
  modal.scrollTop = scroll
}
function editWallPhoto(id, origin) {
  const s = shareGroups(shareList(), 'wall').find((m) => m.id === id)
  if (!s) return
  const choices = wallPhotos(s)
  const wallHeight = wallPreviewHeight()
  const scroll = modal.scrollTop
  const initial = wallSource(s)
  const sourceName = shareAlias(s, 'wall') || shareName(s)
  let ref = initial,
    frame,
    img,
    upload
  const picks = unique(s.members.flatMap((m) => m.picks || []))
  sheet(
    LiveMemoI18n.t('wall.edit'),
    `<div class="crop-title clip">${esc([when(s), s.city, s.artist].join(' · '))}</div>
    <label class="tile-name">${LiveMemoI18n.t('alias.short')}<input type="text" maxlength="100" value="${esc(sourceName)}" placeholder="${esc(shareName(s))}" enterkeyhint="done"></label>
    <div class="tile-crop">
    <div class="wall-stage"><canvas width="696" height="${Math.round(wallHeight * 3)}" aria-label="${LiveMemoI18n.t('wall.drag')}"></canvas></div>
    <p class="design-hint">${LiveMemoI18n.t('wall.drag')}</p>
    <div class="crop-modes format-seg">
      <button type="button">${LiveMemoI18n.t('wall.fill')}</button><button type="button">${LiveMemoI18n.t('wall.fit')}</button><button type="button">${LiveMemoI18n.t('wall.reset')}</button>
    </div>
    <div class="wall-sliders">${['z', 'x', 'y'].map((k, i) => `<label>${[LiveMemoI18n.t('crop.zoom'), LiveMemoI18n.t('wall.x'), LiveMemoI18n.t('wall.y')][i]}<input type="range" data-axis="${k}" min="${i ? 0 : 1}" max="${i ? 100 : 3}" step="${i ? 1 : 0.01}"><output></output></label>`).join('')}</div>
    </div>
    <input type="file" accept="image/*" id="tileUpload" hidden style="display:none">
    <div class="tile-media">
      <button type="button" class="tile-add">${ic('ImagePlus', 18)}${initial ? LiveMemoI18n.t('wall.photo') : LiveMemoI18n.t('share.addPoster')}</button>
      <div class="wall-roll" aria-label="${LiveMemoI18n.t('wall.choose')}">${choices.map((k, i) => `<button type="button" aria-label="${k === wallOriginal(s) ? LiveMemoI18n.t('wall.original') : LiveMemoI18n.t('wall.option', { count: i + 1 })}"><img src="${mediaURL(k)}" alt="">${k === wallOriginal(s) ? '<span>' + LiveMemoI18n.t('wall.source') + '</span>' : ''}</button>`).join('')}</div>
    </div>
    <p class="design-hint tile-feedback">${LiveMemoI18n.t('wall.only')}</p>
    <div class="controls wall-buttons"><button type="button" class="plain">${LiveMemoI18n.t('common.cancel')}</button><button type="button" class="primary" disabled>${LiveMemoI18n.t('wall.save')}</button></div>`,
  )
  modal.classList.add('tile-editor')
  modal.scrollTop = 0
  const canvas = $('.wall-stage canvas'),
    ctx = canvas.getContext('2d')
  const sliders = [...modal.querySelectorAll('[data-axis]')]
  const [fill, fit, reset] = modal.querySelectorAll('.crop-modes button')
  const [cancel, apply] = modal.querySelectorAll('.wall-buttons button')
  const thumbs = [...modal.querySelectorAll('.wall-roll button')]
  const alias = $('.tile-name input'),
    uploadInput = $('#tileUpload'),
    add = $('.tile-add')
  const notice = $('.tile-feedback')
  alias.onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) alias.blur()
  }
  add.onclick = () => uploadInput.click()
  uploadInput.onchange = async () => {
    const file = uploadInput.files[0]
    uploadInput.value = ''
    if (!file || busy || working) return
    add.disabled = true
    const previous = ref
    const key = await readPhoto(file)
    if (!canvas.isConnected || !modal.open) return
    add.disabled = false
    if (previous !== ref) return
    if (!key) {
      notice.textContent = LiveMemoI18n.t('wall.invalid')
      return
    }
    upload = { key, file }
    notice.textContent = LiveMemoI18n.t('wall.use')
    select(key)
  }
  const points = new Map()
  ctx.scale(3, canvas.height / wallHeight)
  const paint = () => {
    ctx.fillStyle = s.tint || '#30344a'
    ctx.fillRect(0, 0, wallWidth, wallHeight)
    if (!img?.naturalWidth) return
    drawWallImage(ctx, img, frame, wallHeight)
    if (picks.length) {
      wallPickOverlay(ctx, wallHeight, true)
      ctx.textAlign = 'center'
      ctx.fillStyle = '#cceafa'
      ctx.font = 'bold 13px monospace'
      ctx.fillText('MY PICKS', 116, Math.max(16, wallHeight - 55))
      ctx.fillStyle = 'white'
      ctx.font = 'bold 20px sans-serif'
      ctx.fillText(picks.join('  /  '), 116, Math.max(43, wallHeight - 21), 219)
    }
    const { w, h } = wallBounds(img, frame, wallHeight)
    for (const el of sliders) {
      const k = el.dataset.axis
      el.disabled =
        k === 'x' ? Math.abs(w - wallWidth) < 0.01 : k === 'y' ? Math.abs(h - wallHeight) < 0.01 : false
      el.value = frame[k]
      el.nextElementSibling.value = Math.round(frame[k] * (k === 'z' ? 100 : 1)) + '%'
    }
    fit.setAttribute('aria-pressed', frame.fit)
    fill.setAttribute('aria-pressed', !frame.fit)
  }
  const select = (k) => {
    if (upload && upload.key !== k) {
      upload = null
      notice.textContent = LiveMemoI18n.t('wall.only')
    }
    ref = k
    $('.tile-crop').hidden = !ref
    frame = wallPosition(s, ref)
    apply.disabled = true
    points.clear()
    thumbs.forEach((el, i) => {
      const chosen = choices[i] === k
      el.setAttribute('aria-pressed', chosen)
      if (chosen) {
        const roll = el.parentElement
        roll.scrollLeft = el.offsetLeft - (roll.clientWidth - el.clientWidth) / 2
      }
    })
    if (!ref) {
      img = null
      apply.disabled = false
      return
    }
    const next = new Image()
    img = next
    const local = upload?.key === ref ? URL.createObjectURL(upload.file) : null
    next.onload = () => {
      if (local) URL.revokeObjectURL(local)
      if (canvas.isConnected && modal.open && next === img) {
        paint()
        apply.disabled = false
        $('.wall-stage + p').textContent = LiveMemoI18n.t('wall.drag')
      }
    }
    next.onerror = () => {
      if (local) URL.revokeObjectURL(local)
      if (canvas.isConnected && modal.open && next === img)
        $('.wall-stage + p').textContent = LiveMemoI18n.t('wall.error')
    }
    next.src = local || mediaURL(k)
    paint()
  }
  thumbs.forEach((el, i) => (el.onclick = () => select(choices[i])))
  fill.onclick = () => {
    frame = { fit: false, x: 50, y: 50, z: 1 }
    paint()
  }
  fit.onclick = () => {
    frame = { fit: true, x: 50, y: 50, z: 1 }
    paint()
  }
  reset.onclick = () => {
    frame = wallPosition(s, ref, true)
    paint()
  }
  for (const el of sliders)
    el.oninput = () => {
      frame[el.dataset.axis] = +el.value
      paint()
    }
  const pointer = (e) => {
    const box = canvas.getBoundingClientRect()
    return {
      x: ((e.clientX - box.left) * wallWidth) / box.width,
      y: ((e.clientY - box.top) * wallHeight) / box.height,
    }
  }
  const gesture = () => {
    const [a, b] = points.values()
    return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.hypot(a.x - b.x, a.y - b.y) } : a
  }
  canvas.onpointerdown = (e) => {
    if (apply.disabled || points.size === 2) return
    canvas.setPointerCapture(e.pointerId)
    points.set(e.pointerId, pointer(e))
  }
  canvas.onpointermove = (e) => {
    if (!points.has(e.pointerId)) return
    const from = gesture()
    points.set(e.pointerId, pointer(e))
    const to = gesture(),
      old = wallBounds(img, frame, wallHeight)
    if (from.span) frame.z = clipValue((frame.z * to.span) / from.span, 1, 3)
    const { w, h } = wallBounds(img, frame, wallHeight)
    // Keep the point between the fingers under the gesture as the scale changes.
    const position = (delta, offset) =>
      Math.abs(delta) < 0.01 ? 50 : clipValue((offset / delta) * 100, 0, 100)
    frame.x = position(wallWidth - w, to.x - ((from.x - old.x) * w) / old.w)
    frame.y = position(wallHeight - h, to.y - ((from.y - old.y) * h) / old.h)
    paint()
  }
  canvas.onpointerup =
    canvas.onpointercancel =
    canvas.onlostpointercapture =
      (e) => points.delete(e.pointerId)
  cancel.onclick = () => {
    if (origin === 'list') coverSheet(scroll)
    else if (origin === 'zoom') zoomWall(scroll)
    else modal.close()
  }
  apply.onclick = async () => {
    if (busy || working || apply.disabled || add.disabled) return
    const show = find(s.id)
    const name = alias.value.trim()
    if (name !== sourceName)
      for (const member of s.members) assignAlias(member, 'wall', name === shareName(s) ? '' : name)
    if (ref) {
      if (upload?.key === ref) storedMedia.set(ref, upload.file)
      if (ref === wallOriginal(s)) delete db.covers[s.id]
      else db.covers[s.id] = ref
      const base = wallPosition(s, ref, true)
      if (Object.keys(base).every((k) => frame[k] === base[k])) delete show.wallCrop
      else show.wallCrop = { ref, ...frame }
    }
    const page = view
    if (!(await save('编辑海报墙')) || page !== view) return
    const active = canvas.isConnected && modal.open
    if (active && origin !== 'list') modal.close()
    if (active && origin === 'zoom') view.returnZoom = scroll
    view.y = scrollY
    render()
    if (active && origin === 'list') coverSheet(scroll)
  }
  select(ref)
}

function mountWall(el, result, style) {
  const paper = el.closest('.wall-paper')
  paper.style.setProperty('--aspect', result.width / result.height)
  const hits = paper.querySelector('.wall-hits')
  hits.innerHTML = result.regions
    .map(({ id, label, x, y, w, h }) =>
      btn(
        'editTile:' + id,
        '',
        'wall-hit',
        `aria-label="${LiveMemoI18n.t('wall.editItem', { name: esc(label) })}" style="left:${100 * x}%;top:${100 * y}%;width:${100 * w}%;height:${100 * h}%"`,
      ),
    )
    .join('')
  if (!view.format && style.content !== 'none') {
    const last = result.regions.at(-1)
    hits.innerHTML += btn(
      'formatDesign',
      '',
      'wall-hit',
      'aria-label="' + LiveMemoI18n.t('wall.footer') + '" style="inset:' + 100 * (last.y + last.h) + '% 4% 0"',
    )
  }
  const grid = currentWallGrid(shareList(), style)
  const zoom = $('#sizeHint')
  zoom.innerHTML =
    (grid.overflow ? LiveMemoI18n.t('share.unlimited') + ' ' : view.format ? LiveMemoI18n.t('share.exportPrefix') : '') +
    result.width +
    ' × ' +
    result.height +
    ic('Maximize2', 14) +
    LiveMemoI18n.t('wall.zoom')
  zoom.disabled = false
}
function zoomWall(scroll = 0) {
  const original = $('.wall-paper')
  if (!original || !shareURL) return
  const paper = original.cloneNode(true)
  paper.querySelector('img').removeAttribute('id')
  const footer = paper.querySelector('[data-a=formatDesign]')
  if (footer) footer.onclick = () => modal.close()
  sheet(LiveMemoI18n.t('wall.tap'), '')
  modal.className = 'wall-zoom'
  modal.append(paper)
  modal.scrollTop = scroll
}
async function shareAction(a, v) {
  if (view.page === 'share' && a === 'zoomWall') return zoomWall()
  if (view.page === 'share' && a === 'editTile')
    return editWallPhoto(v, modal.classList.contains('wall-zoom') && modal.open ? 'zoom' : 'preview')
  if (view.page === 'share' && a.startsWith('format')) return formatAction(a, v)
  if (view.page === 'share' && ['layout', 'singleText', 'singleSettings', 'singleArt'].includes(a)) {
    const shows = shareList()
    if (shows.length === 1) {
      const s = shows[0]
      if (a === 'singleText') return editSingleCopy(s)
      if (a === 'singleSettings') return singleSettings()
      if (a === 'singleArt') return singlePicker(s, view.layout === 'stub' ? 'stub' : 'print')
      if (!Object.hasOwn(singleControls, v)) return
      if (v !== 'type' && !singleImage(s)) return singlePicker(s, v)
    } else if (!Object.hasOwn(styles, v)) return
    if (v === view.layout) return
    view.layout = v
    render()
    return
  }
  if (a === 'shareYears') {
    return sheet(LiveMemoI18n.t('home.selectYear'),
      '<div class="choices">' + shareYears().map(year =>
        btn('shareYear:' + year, year, 'pill ' + (year === db.year ? 'on' : ''))).join('') + '</div>')
  }
  if (a === 'shareYear') {
    if (+v === db.year) return modal.close()
    return openYearShare(+v, view.shareFilters, true)
  }
  if (a === 'chooseShows') return chooseShows()
  if (a === 'pickScope') {
    const f = $('#pickShows')
    for (const el of f.querySelectorAll('input')) {
      el.checked = v === 'all' || (v === 'past' && statusOf(find(el.value)) === '已参加')
    }
    f.onchange()
    return
  }
  if (a === 'sharePrefs') return sharePreferences()
  if (a === 'archiveYear' && shareBlob) {
    const k = uid()
    storedMedia.set(k, shareBlob)
    db.recaps[db.year] = k
    if (await save('保存年度回顾')) toast(LiveMemoI18n.t('wall.saved'))
  }
  if (a === 'preview' && shareURL) light(shareURL)
  if (a === 'covers') return coverSheet()
  if (a === 'reframe') return editWallPhoto(v, 'list')
  if (a === 'export' && shareBlob) {
    let file = new File([shareBlob], 'LiveMemo-' + db.year + '.jpg', { type: 'image/jpeg' })
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
      else $('#download').click()
    } catch (e) {
      if (e.name !== 'AbortError') light(shareURL)
    }
  }
}
async function prepareShare() {
  const returnZoom = view.returnZoom
  delete view.returnZoom
  if (view.design) paintStamps()
  let token = ++shareToken,
    el = $('#print')
  if (shareURL) URL.revokeObjectURL(shareURL)
  shareURL = ''
  shareBlob = null
  try {
    const shows = shareList()
    const layout = currentLayout(shows)
    const style = posterStyle(layout, view.format)
    const result = await renderPoster(
      shows,
      layout,
      () => token !== shareToken || !el.isConnected,
      style,
    )
    if (!result) return
    const { blob, width, height } = result
    if (token !== shareToken || !el.isConnected) return
    shareBlob = blob
    shareURL = URL.createObjectURL(blob)
    el.src = shareURL
    // Seed the custom picker with the actual colors sampled from this poster.
    if (view.design && result.singleColors) {
      for (const input of document.querySelectorAll('.single-design [data-color]')) {
        const key = input.dataset.color
        if (style[key] === 'auto') input.value = result.singleColors[key]
      }
    }
    if (layout === 'wall') mountWall(el, result, style)
    else
      $('#sizeHint').textContent = (view.format ? LiveMemoI18n.t('share.exportPrefix') : '') + width + ' × ' + height + ' · ' + LiveMemoI18n.t('share.tapToEnlarge')
    if (returnZoom !== undefined && !modal.open) zoomWall(returnZoom)
    if (view.format) return
    $('#download').href = shareURL
    $('#download').textContent = LiveMemoI18n.t('wall.download')
    $('[data-a="export"]').disabled = false
  } catch (e) {
    if (!el.isConnected || token !== shareToken) return
    if (e.message === 'poster unavailable' && shareList().length === 1) {
      toast(LiveMemoI18n.t('wall.failed'))
      delete view.format
      view.layout = 'type'
      render()
      return
    }
    $('#sizeHint').textContent = LiveMemoI18n.t('wall.fewer')
    toast(LiveMemoI18n.t('wall.render'))
    console.error(e)
  }
}
