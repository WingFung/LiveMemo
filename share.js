let shareBlob, shareId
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

function labels() {
  return (
    topbar('分享图显示名称') +
    '<p class="notice">只修改分享图上的文字，不影响演出详情。</p><form id="labels">' +
    cards(view.ids ? yearItems().filter((s) => view.ids.includes(s.id)) : yearItems())
      .map((s) =>
        field(esc(when(s) + ' · ' + s.city), s.id, db.labels[s.id] || shareName(s), 'maxlength="55"'),
      )
      .join('') +
    '<button class="primary">保存名称</button></form>'
  )
}
const shareList = () =>
  yearItems().filter((s) =>
    view.ids ? view.ids.includes(s.id) : view.past ? statusOf(s) === '已参加' : inTour(s),
  )
const styles = {
  tickets: ['票根', '每场一张票，连演的每一天单独留念'],
  journal: ['年表', '按时间排列，保留演出名和音乐节阵容'],
  wall: ['海报墙', '缺少海报时，自动绘制专属封面'],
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
    ${btn('localPhoto', ic('ImagePlus', 18) + '从相册选择', 'primary')}
    <p class="notice">${s.art ? '新图会存入这场演出的海报图库。选图仅用于本次分享，原海报保持不变。' : '所选图片会保存为这场演出的海报。'}图片仅保存在本机。</p>`,
  )
  modal.querySelectorAll('[data-a^="localArt:"]').forEach((el, i) => {
    el.onclick = () => use(keys[i])
  })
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
  const groups = cards(shows)
  if (shows.length === 1) return singleImage(shows[0]) ? 'print' : 'type'
  if (groups.length >= 3 && groups.filter((s) => db.covers[s.id] || s.art).length >= groups.length / 2)
    return 'wall'
  if (shows.length <= 4) return 'tickets'
  return 'journal'
}
function currentLayout(shows) {
  const available = shows.length === 1 ? singleStyles : styles
  return Object.hasOwn(available, view.layout) ? view.layout : recommend(shows)
}
function typographyPanel(layout, shows, style) {
  const plan = columnPlan(layout, shows, style)
  const row = (key, name, choices, selected = style[key]) =>
    `<div class="format-row"><span>${name}</span><div class="format-seg" role="group" aria-label="${name}">${choices.map(([v, t]) => btn('formatChoice:' + key + ':' + v, t, '', 'aria-pressed="' + (selected === v) + '"')).join('')}</div></div>`
  const auto = plan.choices.includes(style.columns) ? style.columns : 0
  return `<div class="format-box">
    ${plan.choices.length > 1 ? row('columns', '列数', [[0, '自动'], ...plan.choices.map((v) => [v, v + '列'])], auto) : ''}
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
    ${row('weight', '字重', [
      ['auto', '默认'],
      ['normal', '常规'],
      ['strong', '加粗'],
    ])}
    ${row(
      'palette',
      '字色',
      Object.entries(colorSets).map(([key, [name, fg, spot]]) => [
        key,
        `<i style="background:${spot || '#e74622'}"></i>${name}`,
      ]),
    )}
    <div class="format-actions">${btn('formatReset', '恢复默认', 'small')}${btn('formatCancel', '取消', 'plain')}${btn('formatApply', '保存排版', 'primary')}</div>
  </div>`
}
async function formatAction(a, v) {
  const shows = shareList(),
    layout = currentLayout(shows)
  if (a === 'formatStart') {
    view.format = posterStyle(layout)
    view.y = 0
  } else if (!view.format) return
  else if (a === 'formatChoice') {
    const [key, value] = v.split(':')
    const draft = posterStyle(layout, {
      ...view.format,
      [key]: ['columns', 'size'].includes(key) ? Number(value) : value,
    })
    if (JSON.stringify(draft) === JSON.stringify(view.format)) return
    view.format = draft
    view.y = scrollY
  } else if (a === 'formatReset') {
    view.format = posterStyle(layout, {})
  } else {
    if (a === 'formatApply') {
      db.options.typography = { ...db.options.typography, [layout]: posterStyle(layout, view.format) }
      if (!(await save('修改分享排版'))) return
    }
    delete view.format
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
  const proof = btn('preview', '<img id="print" alt="轻点放大分享图">', 'proof')
  const hint = '<small id="sizeHint" aria-live="polite">正在排版…</small>'
  if (view.format) {
    return `<header class="between studio format-head">${btn('formatCancel', ic('ChevronLeft') + '返回')}<b>${choices[layout][0]} · 排版</b><small>${plan.choices.length > 1 ? plan.cols + ' 列' : '当前模板'}</small></header>
      <div class="studio formatting">${proof}${hint}${typographyPanel(layout, shows, style)}</div>`
  }
  return (
    head +
    `<div class="studio ${one ? 'solo' : ''}">
    <div class="between">${range}${hint}</div>
    ${proof}
    <div class="template-strip" role="group" aria-label="选择模板">${Object.entries(choices)
      .map(([key, [name]]) =>
        btn(
          'layout:' + key,
          `<i class="sample ${key}" aria-hidden="true">${picture && key !== 'type' ? `<img src="${picture}" alt="">` : ''}</i>${name}`,
          key === layout ? 'chosen' : '',
          'aria-pressed="' + (key === layout) + '"',
        ),
      )
      .join('')}</div>
    ${plan.choices.length > 1 ? btn('formatStart', `<span>排版</span><span>${plan.choices.includes(style.columns) ? '' : '自动 · '}${plan.cols} 列　${style.size}% ${ic('ChevronRight', 16)}</span>`, 'layout-link') : ''}
    <p class="style-tip">${best === layout ? '<b>推荐</b>' : ''}${one && !picture ? '点「加海报」即可使用原幅和海报票根' : choices[layout][1]}</p>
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
        ...(view.ids ? [] : [['attended', '仅展示已参加']]),
        ['noCity', '隐藏城市'],
        ['noDate', '隐藏日期'],
        ['showVenue', '显示场馆'],
      ]
        .map(
          ([k, t]) =>
            `<label class="row">${t}<input type="checkbox" name="${k}" ${(k === 'attended' ? view.past : opts[k]) ? 'checked' : ''}></label>`,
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
      attended: view.ids ? opts.attended || false : f.has('attended'),
      showVenue: e.target.elements.showVenue ? f.has('showVenue') : !!opts.showVenue,
    }
    view.past = db.options.attended
    modal.close()
    await save('修改分享设置')
    render()
  }
}
async function shareAction(a, v) {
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
  if (a === 'illustrate') {
    view.illustrated = !view.illustrated
    modal.close()
    render()
    return
  }
  if (a === 'covers')
    sheet(
      '海报墙封面',
      btn('illustrate', view.illustrated ? '使用已有海报' : '全部使用几何封面', 'dark') +
        (view.illustrated
          ? '<p class="notice">仅用于本次分享，原海报会保留。</p>'
          : '<p class="notice">可选用同一艺人的其他海报。没有海报的场次将自动绘制几何封面。</p>' +
            list(cards(shareList()), 'swap')),
    )
  if (a === 'swap') {
    shareId = v
    pickImage(find(v), 'sharepic')
  }
  if (a === 'sharepic') {
    if (v) db.covers[shareId] = v
    else delete db.covers[shareId]
    await save('更换分享图海报')
    modal.close()
    render()
  }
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
  let token = ++shareToken,
    el = $('#print')
  if (shareURL) URL.revokeObjectURL(shareURL)
  shareURL = ''
  shareBlob = null
  try {
    const shows = shareList()
    const layout = currentLayout(shows)
    const result = await renderPoster(
      shows,
      layout,
      () => token !== shareToken || !el.isConnected,
      posterStyle(layout, view.format),
    )
    if (!result) return
    const { blob, width, height } = result
    if (token !== shareToken || !el.isConnected) return
    shareBlob = blob
    shareURL = URL.createObjectURL(blob)
    el.src = shareURL
    $('#sizeHint').textContent = (view.format ? '导出 ' : '') + width + ' × ' + height + ' · 轻点放大'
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
