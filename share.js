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
function nameGroups() {
  const ids = view.ids && new Set(view.ids)
  return cards(yearItems().filter((s) => !ids || ids.has(s.id)))
}
function labels() {
  const layout = view.layout
  const groups = nameGroups()
  const rows = layout === 'tickets' ? groups.flatMap((s) => s.members).sort(byDate) : groups
  const name = styles[layout][0]
  const targets = Object.entries(styles).filter(([k]) => k !== layout)
  return (
    topbar(name + ' · 短名称') +
    (rows.length
      ? `
    <p class="notice">默认只修改${name}。清空后保存可恢复演出原名。</p>
    <form id="labels">
    ${rows.map((s) => field(esc(when(s) + ' · ' + s.city), s.id, shareAlias(s, layout) || shareName(s), 'maxlength="100" placeholder="' + esc(shareName(s)) + '"')).join('')}
    <div class="alias-actions">
      <div>同时更新${targets.map(([key, [title]]) => `<label><input type="checkbox" data-sync="${key}">${title}</label>`).join('')}</div>
      <small>仅同步本次改动，覆盖勾选模板中对应的名称。${layout === 'tickets' ? '连演合并时，采用本次改动中日期最早的名称。' : ''}</small>
      <button class="primary">保存到${name}</button>
    </div></form>`
      : '<p class="empty">本年暂无演出</p>')
  )
}
document.addEventListener('change', (e) => {
  if (!e.target.matches('#labels [data-sync]')) return
  const count = document.querySelectorAll('#labels [data-sync]:checked').length
  $('#labels button.primary').textContent = count
    ? '保存到 ' + (1 + count) + ' 个模板'
    : '保存到' + styles[view.layout][0]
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
  for (const { members } of nameGroups()) {
    const changed = members.filter((s) => edits.has(s.id))
    if (!changed.length) continue
    const value = edits.get(changed[0].id)
    for (const s of members) {
      if (layout !== 'tickets') assignAlias(s, layout, value)
      else if (edits.has(s.id)) assignAlias(s, layout, edits.get(s.id))
      for (const target of targets) assignAlias(s, target, value)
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
const singleStyles = {
  print: ['原幅', '完整保留海报，信息区配色取自原图'],
  stub: ['海报票根', '纸质票根，演出信息与海报分区展示'],
  type: ['纯文字', '只用艺人、演出名和场次排版'],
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
    '单场文字',
    `<form id="singleText">
    ${field(s.picks ? '音乐节名称' : '艺人', 'artist', copy.artist, 'required maxlength="100"')}
    ${field(s.picks ? '想看的艺人' : '演出名', 'title', copy.title, 'maxlength="300"')}
    <p class="notice">只用于这次分享，不修改演出记录。</p>
    <div class="flex">${btn('restoreText', '恢复原名', 'pill')}${s.short && !s.picks ? btn('compactText', '用短标题', 'pill') : ''}</div>
    <button class="primary">应用文字</button></form>`,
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
    if (!artist) return toast('请填写名称')
    view.singleCopy = { id: s.id, artist, title: form.elements.title.value.trim() }
    modal.close()
    render()
  }
}
function singleSettings() {
  const opts = db.options
  const flags = [
    ['noDate', '隐藏日期', !!opts.noDate],
    ['noCity', '隐藏城市', !!opts.noCity],
    ['singleVenue', '显示场馆', opts.singleVenue ?? !opts.noCity],
    ['singleSignature', '显示个人署名', opts.singleSignature !== false],
  ]
  sheet(
    '单场设置',
    `<form id="singleSettings">
    ${flags.map(([key, t, on]) => `<label class="row">${t}<input type="checkbox" name="${key}" ${on ? 'checked' : ''}></label>`).join('')}
    <p class="notice">隐藏选项只影响排版文字。请检查海报本身是否印有日期、地点或个人信息。</p>
    <button class="primary">应用设置</button></form>`,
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
    '选择海报',
    `<div class="choices">${keys
      .map((k, i) =>
        btn(
          'localArt:' + i,
          `<img src="${mediaURL(k)}" alt="海报 ${i + 1}">`,
          singleImage(s) === mediaURL(k) ? 'on' : '',
        ),
      )
      .join('')}</div>
    <input id="addPoster" type="file" accept="image/*" style="display:none">
    ${posterActions('localPhoto')}
    <p class="notice">${s.art ? '新图会存入这场演出的海报图库。选图仅用于本次分享，原海报保持不变。' : '所选图片会保存为这场演出的海报。'}图片仅保存在本机。</p>`,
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
  const available = shows.length === 1 ? singleStyles : styles
  return Object.hasOwn(available, view.layout) ? view.layout : recommend(shows)
}
function designName(layout, style) {
  if (layout === 'wall') return wallLooks[style.look]
  if (layout === 'journal') return decals[style.decal]
  return ticketFinishes[style.finish]
}
function wallContentHint(content) {
  if (content === 'none') return '画幅不变，底栏空间均分给每排海报'
  if (content === 'stops')
    return db.options.noCity
      ? '已隐藏城市，TOUR STOPS 只列出场次和可见日期'
      : 'TOUR STOPS 按首次到访顺序列出城市'
  if (content === 'favorite')
    return counts(shareList()).length
      ? '按所选演出统计，次数相同的艺人并列显示'
      : '没有记录艺人，暂时展示统计'
  const shows = shareList()
  return [
    counts(shows).length + ' 组艺人',
    shows.length + ' 场演出',
    ...(db.options.noCity ? [] : [counts(shows, false).length + ' 座城市']),
  ].join('　·　')
}
function colorRow(key, label, value, current, reset, swatches) {
  const selected = value === reset
  const custom = !selected && !swatches.some(([, hex, id = hex]) => id === value)
  const preset = (id, name, hex) =>
    btn(
      'formatChoice:' + key + ':' + id,
      hex ? `<i style="background:${hex}"></i>` : '默认',
      hex ? 'tone' : 'tone-reset',
      `aria-label="${name}" title="${name}" aria-pressed="${value === id}"`,
    )
  return `<div class="wall-color" role="group" aria-label="${label}">
    <span>${label}</span>
    ${preset(reset, '默认')}
    ${swatches.map(([name, hex, id = hex]) => preset(id, name, hex)).join('')}
    <label class="tone-picker ${custom ? 'is-custom' : ''}" title="自选${label}">
      <i style="--tone:${current}"></i><span>自选</span>
      <input type="color" aria-label="自选${label}" data-color="${key}" value="${current}">
    </label>
  </div>`
}
function designPanel(layout, style) {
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
      ? colorRow('ground', '背景色', style.ground, style.ground, wallGrounds[0][1], wallGrounds.slice(1))
      : ''
    const accent = colorRow(
      'accent',
      '强调色',
      style.accent,
      style.accent === 'auto' ? colors.dateInk : style.accent,
      'auto',
      wallAccents,
    )
    const footer =
      style.content === 'none'
        ? ''
        : colorRow('bar', '底栏色', style.bar, colors.footerFill, 'theme', bars)
    return `<div class="decisions walls" style="--ground:${style.ground};--contrast:${readableInk(style.ground, '#19191d', '#fff8ed')}">${Object.entries(
      wallLooks,
    )
      .map(([k, title]) =>
        choice('look', k, '<i aria-hidden="true" class="sw-' + k + '"><b></b></i>' + title),
      )
      .join('')}</div>
    <div class="wall-colors">${ground}${accent}</div>
    <section class="wall-footer" aria-label="底栏">
      <div class="wall-footer-head"><b>底栏</b><small>${wallContentHint(style.content)}</small></div>
      <div class="format-seg" role="group" aria-label="底栏内容">${Object.entries(wallContent)
        .map(([k, v]) => choice('content', k, v))
        .join('')}</div>
      ${footer}
    </section>`
  }
  const { bg, spot } = sheetColors(layout, style)
  const colors = `<div class="wall-colors">
    ${colorRow('ground', '背景色', style.ground, bg, 'auto', sheetGrounds)}
    ${colorRow('accent', '强调色', style.accent, style.accent === 'auto' ? spot : style.accent, 'auto', wallAccents)}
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
          `aria-label="${name}" aria-pressed="${style.stock === stock && (!blend || style.end === end)}"`,
        ),
      )
      .join('')
    const input = (key, title, color = style[key]) =>
      `<label class="choose-ink"><i style="background:${color}"></i>${title}<input type="color" value="${color}" data-color="${key}" aria-label="${title}"></label>`
    const cycle = style.finish === 'cycle'
    const controls = cycle
      ? `<div class="ink-mix four-inks">${style.cycle.map((color, i) => input('cycle' + i, '第' + (i + 1) + '色', color)).join('')}</div>`
      : `<div class="ink-presets">${swatches}</div>
      <div class="ink-mix">${input('stock', blend ? '起始色' : '自选票色')}${blend ? input('end', '结束色') : ''}</div>`
    const hint = cycle
      ? '点选每种颜色，按演出顺序循环使用'
      : ticketInk(style).wash
        ? '为看清文字，已自动调浅票面'
        : '字色会根据票面明暗自动适配'
    return `<div class="ticket-style">
      <div class="format-seg" role="group" aria-label="票色">${Object.entries(ticketFinishes)
        .map(([k, v]) => choice('finish', k, v))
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
        '<canvas data-stamp="' + k + '" width="180" height="110" aria-hidden="true"></canvas>' + name,
      ),
    )
    .join('')
  const upload = btn(
    'formatUpload',
    ic('ImagePlus', 17) + (src ? '换一张' : '从相册添加贴图'),
    'pick-sticker',
  )
  return `<div class="decisions stickers">${options}</div>
    <div class="sticker-files">${src ? choice('decal', 'own', '<img src="' + src + '" alt="">我的贴图') + upload + btn('formatRemove', '移除', 'remove-sticker') : upload}</div>
    <input id="stickerFile" type="file" accept="image/png,image/jpeg,image/webp,image/avif" hidden style="display:none">
    <p class="design-hint">推荐透明 PNG，原比例放在年份右侧</p>${colors}`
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
  return `<div class="format-actions">${btn('formatReset', '恢复默认', 'small')}${btn('formatCancel', '取消', 'plain')}${btn('formatApply', '保存' + label, 'primary')}</div>`
}
function wallSizeNote(shows, style, plan) {
  const n = cards(shows).length
  const grid = wallGrid(n, plan.cols, style)
  if (!grid.overflow) return ''
  const cols = plan.choices.find((c) => !wallGrid(n, c, style).overflow)
  const tip = cols ? `选 ${cols} 列以上可用 ${grid.label}` : '建议减少所选演出'
  return `<p class="grid-note">当前行数过多，预览和导出暂用不限比例。${tip}。</p>`
}
function typographyPanel(layout, shows, style) {
  const plan = columnPlan(layout, shows, style)
  const row = (key, name, choices, selected = style[key]) =>
    `<div class="format-row"><span>${name}</span><div class="format-seg" role="group" aria-label="${name}">${choices.map(([v, t]) => btn('formatChoice:' + key + ':' + v, t, '', 'aria-pressed="' + (selected === v) + '"')).join('')}</div></div>`
  const auto = plan.choices.includes(style.columns) ? style.columns : 0
  return `<div class="format-box">
    ${
      layout === 'wall'
        ? row(
            'aspect',
            '比例',
            Object.entries(wallAspects).map(([k, v]) => [k, v[0]]),
          )
        : ''
    }
    ${plan.choices.length > 1 ? row('columns', '列数', [[0, '自动'], ...plan.choices.map((v) => [v, v + '列'])], auto) : ''}
    ${layout === 'wall' ? wallSizeNote(shows, style, plan) : ''}
    ${row('size', '字号', [
      [88, '小'],
      [100, '标准'],
      [112, '大'],
    ])}
    ${row('face', '字体', [
      ['system', '黑体'],
      ['book', '宋体'],
      ['code', '等宽'],
    ])}
    ${
      Object.hasOwn(styles, layout)
        ? ''
        : row(
            'palette',
            '字色',
            Object.entries(colorSets).map(([key, [name, fg, spot]]) => [
              key,
              `<i style="background:${spot || '#e74622'}"></i>${name}`,
            ]),
          )
    }
    ${formatActions('排版')}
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
    } else view.format = { ...defaults, ...decoration(layout, view.format) }
  } else {
    if (a === 'formatApply') {
      db.options.typography = { ...db.options.typography, [layout]: posterStyle(layout, view.format) }
      if (!(await save(view.design ? '修改分享风格' : '修改分享排版'))) return
    }
    delete view.format
    delete view.design
    view.y = 0
  }
  render()
}
function share() {
  const shows = shareList(),
    best = recommend(shows)
  const one = shows.length === 1
  const choices = one ? singleStyles : styles
  const layout = currentLayout(shows)
  const style = posterStyle(layout, view.format)
  const plan = columnPlan(layout, shows, style)
  const formatButton = btn('formatStart', '<b>Aa</b> 排版', 'format-open')
  const picture = one && singleImage(shows[0])
  const scope = view.ids ? '自选' : view.past ? '已参加' : '含已购票'
  const head = topbar(one ? '单场分享' : '制作分享图', shows.length ? formatButton : '')
  const range = btn(
    'chooseShows',
    ic('Tickets', 17) + scope + ' · ' + shows.length + ' 场' + ic('ChevronDown', 15),
    'range-btn',
  )
  if (!shows.length)
    return head + range + '<p class="notice">当前没有可展示的演出。点上方按钮重新选择场次。</p>'
  const tools = one
    ? [
        ['singleArt', 'ImagePlus', picture ? '海报' : '加海报'],
        ['singleText', 'Pencil', '文字'],
        ['name', 'UserRoundPen', '署名'],
        ['singleSettings', 'Settings2', '设置'],
      ]
    : [
        ...(layout === 'wall' ? [['covers', 'Image', '封面']] : []),
        ['labels', 'Pencil', '短名称'],
        ['name', 'UserRoundPen', '署名'],
        ['sharePrefs', 'Settings2', '设置'],
      ]
  const proof =
    layout === 'wall'
      ? '<div class="proof wall-proof"><div class="wall-paper"><img id="print" alt="海报墙预览"><div class="wall-hits"></div></div></div>'
      : btn('preview', '<img id="print" alt="轻点放大分享图">', 'proof')
  const hint =
    layout === 'wall'
      ? btn('zoomWall', '正在排版…', 'wall-zoom-btn', 'id="sizeHint" disabled')
      : '<small id="sizeHint" aria-live="polite">正在排版…</small>'
  if (view.format) {
    const editing = view.design ? '风格' : '排版'
    const info = view.design
      ? designName(layout, style)
      : plan.choices.length > 1
        ? plan.cols + ' 列'
        : '当前模板'
    return `<header class="between studio format-head">${btn('formatCancel', ic('ChevronLeft') + '返回')}<b>${choices[layout][0]} · ${editing}</b><small>${info}</small></header>
      <div class="studio formatting ${view.design ? 'designing' : ''}">${proof}${hint}${view.design ? designPanel(layout, style) + formatActions(editing) : typographyPanel(layout, shows, style)}</div>`
  }
  const layoutInfo =
    layout === 'wall' && style.aspect !== 'free'
      ? (currentWallGrid(shows, style).overflow ? '不限' : wallAspects[style.aspect][0]) +
        ' · ' +
        plan.cols +
        '列'
      : plan.choices.length > 1
        ? (plan.choices.includes(style.columns) ? '' : '自动 · ') + plan.cols + ' 列'
        : style.size + '%'
  return (
    head +
    `<div class="studio ${one ? 'solo' : ''}">
    <div class="between">${range}${hint}</div>
    ${proof}
    <div class="template-strip" role="group" aria-label="选择模板">${Object.entries(choices)
      .map(([key, [name]]) =>
        btn(
          'layout:' + key,
          one
            ? `<i class="sample ${key}" aria-hidden="true">${picture && key !== 'type' ? `<img src="${picture}" alt="">` : ''}</i>${name}`
            : ic({ wall: 'PosterWall', tickets: 'Stub', journal: 'Timeline' }[key], 22) + name,
          key === layout ? 'chosen' : '',
          'aria-pressed="' + (key === layout) + '"',
        ),
      )
      .join('')}</div>
    ${one ? '' : `<div class="design-links">${btn('formatDesign', `<span>风格</span><span>${designName(layout, style)} ${ic('ChevronRight', 15)}</span>`, 'layout-link')}${btn('formatStart', `<span>排版</span><span>${layoutInfo} ${ic('ChevronRight', 15)}</span>`, 'layout-link')}</div>`}
    <p class="style-tip">${best === layout ? '<b>推荐</b>' : ''}${one && !picture ? '点「加海报」即可使用原幅和海报票根' : layout === 'wall' && style.content === 'none' ? '点海报编辑，在「风格」中恢复底栏' : choices[layout][1]}</p>
    <div class="edit-bar">${tools.map(([a, k, t]) => btn(a, ic(k, 16) + t)).join('')}</div>
    ${btn('export', ic('Share2', 18) + '导出高清图片', 'primary', 'disabled')}
    <a id="download" class="center small" download="LiveMemo-${db.year}.jpg"></a>
    ${!one && !view.ids ? row('archiveYear', 'Bookmark', '存入年度回顾', db.recaps[db.year] ? '更新' : '') : ''}
  </div>`
  )
}
function chooseShows() {
  const available = yearItems().filter(inTour)
  const selected = new Set(shareList().map((s) => s.id))
  const artists = counts(available).map(([a]) => a)
  sheet(
    '选择演出',
    `<form id="pickShows"><div class="flex">
    ${btn('pickScope:all', '含已购票', 'pill')}${btn('pickScope:past', '仅已参加', 'pill')}${btn('pickScope:none', '清空', 'pill')}
    </div>
    ${artists.length > 1 ? `<select id="byArtist" aria-label="按艺人选择"><option value="">按艺人快速选择</option>${artists.map((a) => `<option>${esc(a)}</option>`).join('')}</select>` : ''}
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
    submit.textContent = n ? '使用这 ' + n + ' 场' : '请选择演出'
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
    '分享设置',
    '<form id="options">' +
      field('主标题', 'title', opts.title || 'MY LIVE TOUR', 'maxlength="24"') +
      [
        ['noCity', '隐藏城市'],
        ['noDate', '隐藏日期'],
        ['showVenue', '显示场馆'],
      ]
        .map(
          ([k, t]) =>
            `<label class="row">${t}<input type="checkbox" name="${k}" ${opts[k] ? 'checked' : ''}></label>`,
        )
        .join('') +
      '<button class="primary">应用设置</button></form>',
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
    cards(shareList())
      .map((s) => {
        const art = wallSource(s)
        const action = art ? '编辑' : '加海报'
        return btn(
          'reframe:' + s.id,
          cover({ ...s, art, crop: wallPosition(s) }) +
            `<div class="grow"><b class="clip">${esc(s.artist)}</b><small class="clip">${esc(sub(s))}</small><small>${esc(when(s) + ' · ' + s.city)}</small></div><span>${action}</span>`,
          'mini wall-mini',
        )
      })
      .join('')
  sheet('海报墙封面', '<p class="notice">点海报调整取景、换图或修改短名称。</p>' + cardsHTML())
  const h = wallPreviewHeight()
  for (const cover of modal.querySelectorAll('.wall-mini .cover')) {
    cover.style.aspectRatio = wallWidth + '/' + h
    cover.style.width = Math.min(54, (88 * wallWidth) / h) + 'px'
  }
  modal.scrollTop = scroll
}
function editWallPhoto(id, origin) {
  const s = cards(shareList()).find((m) => m.id === id)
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
    '编辑海报',
    `<div class="crop-title clip">${esc([when(s), s.city, s.artist].join(' · '))}</div>
    <label class="tile-name">短名称<input type="text" maxlength="100" value="${esc(sourceName)}" placeholder="${esc(shareName(s))}" enterkeyhint="done"></label>
    <div class="tile-crop">
    <div class="wall-stage"><canvas width="696" height="${Math.round(wallHeight * 3)}" aria-label="拖动调整海报位置，双指缩放"></canvas></div>
    <p class="design-hint">拖动海报调整位置，双指缩放</p>
    <div class="crop-modes format-seg">
      <button type="button">铺满</button><button type="button">完整显示</button><button type="button">恢复原图位置</button>
    </div>
    <div class="wall-sliders">${['z', 'x', 'y'].map((k, i) => `<label>${['缩放', '左右', '上下'][i]}<input type="range" data-axis="${k}" min="${i ? 0 : 1}" max="${i ? 100 : 3}" step="${i ? 1 : 0.01}"><output></output></label>`).join('')}</div>
    </div>
    <input type="file" accept="image/*" id="tileUpload" hidden style="display:none">
    <div class="tile-media">
      <button type="button" class="tile-add">${ic('ImagePlus', 18)}${initial ? '相册换图' : '添加海报'}</button>
      <div class="wall-roll" aria-label="选择海报">${choices.map((k, i) => `<button type="button" aria-label="${k === wallOriginal(s) ? '原海报' : '备选海报 ' + (i + 1)}"><img src="${mediaURL(k)}" alt="">${k === wallOriginal(s) ? '<span>原图</span>' : ''}</button>`).join('')}</div>
    </div>
    <p class="design-hint tile-feedback">只更新海报墙，保留收藏里的原图和名称</p>
    <div class="controls wall-buttons"><button type="button" class="plain">取消</button><button type="button" class="primary" disabled>保存修改</button></div>`,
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
      notice.textContent = '图片无法读取，请选择 25 MB 内的 JPG、PNG 或 WebP'
      return
    }
    upload = { key, file }
    notice.textContent = '保存后仅在海报墙使用这张图片'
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
      notice.textContent = '只更新海报墙，保留收藏里的原图和名称'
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
        $('.wall-stage + p').textContent = '拖动海报调整位置，双指缩放'
      }
    }
    next.onerror = () => {
      if (local) URL.revokeObjectURL(local)
      if (canvas.isConnected && modal.open && next === img)
        $('.wall-stage + p').textContent = '图片读取失败，请更换海报'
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
        `aria-label="编辑 ${esc(label)}" style="left:${100 * x}%;top:${100 * y}%;width:${100 * w}%;height:${100 * h}%"`,
      ),
    )
    .join('')
  if (!view.format && style.content !== 'none') {
    const last = result.regions.at(-1)
    hits.innerHTML += btn(
      'formatDesign',
      '',
      'wall-hit',
      'aria-label="更换底栏" style="inset:' + 100 * (last.y + last.h) + '% 4% 0"',
    )
  }
  const grid = currentWallGrid(shareList(), style)
  const zoom = $('#sizeHint')
  zoom.innerHTML =
    (grid.overflow ? '不限 ' : view.format ? '导出 ' : '') +
    result.width +
    ' × ' +
    result.height +
    ic('Maximize2', 14) +
    '放大编辑'
  zoom.disabled = false
}
function zoomWall(scroll = 0) {
  const original = $('.wall-paper')
  if (!original || !shareURL) return
  const paper = original.cloneNode(true)
  paper.querySelector('img').removeAttribute('id')
  const footer = paper.querySelector('[data-a=formatDesign]')
  if (footer) footer.onclick = () => modal.close()
  sheet('点海报编辑', '')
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
      if (!Object.hasOwn(singleStyles, v)) return
      if (v !== 'type' && !singleImage(s)) return singlePicker(s, v)
    } else if (!Object.hasOwn(styles, v)) return
    if (v === view.layout) return
    view.layout = v
    render()
    return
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
    if (await save('保存年度回顾')) toast('已保存至「我的 · 年度回顾」')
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
    if (layout === 'wall') mountWall(el, result, style)
    else
      $('#sizeHint').textContent = (view.format ? '导出 ' : '') + width + ' × ' + height + ' · 轻点放大'
    if (returnZoom !== undefined && !modal.open) zoomWall(returnZoom)
    if (view.format) return
    $('#download').href = shareURL
    $('#download').textContent = '直接下载 JPG'
    $('[data-a="export"]').disabled = false
  } catch (e) {
    if (!el.isConnected || token !== shareToken) return
    if (e.message === 'poster unavailable' && shareList().length === 1) {
      toast('海报读取失败，可以换图重试')
      delete view.format
      view.layout = 'type'
      render()
      return
    }
    $('#sizeHint').textContent = '请减少场次后重试'
    toast('图片生成失败，请减少场次或更换模板')
    console.error(e)
  }
}
