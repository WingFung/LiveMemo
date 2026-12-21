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
  vinyl: ['黑胶', '唱片封面与曲目单，适合纪念一场演出'],
  tickets: ['票根', '每场一张票，连演的每一天单独留念'],
  sunset: ['落日', '只展示艺人阵容和次数，音乐节按想看的艺人统计'],
  journal: ['年表', '按时间排列，保留演出名和音乐节阵容'],
  wall: ['海报墙', '缺少海报时，自动绘制专属封面'],
}
function recommend(shows) {
  const groups = cards(shows)
  if (shows.length === 1) return 'vinyl'
  if (groups.length >= 3 && groups.filter((s) => db.covers[s.id] || s.art).length >= groups.length / 2)
    return 'wall'
  if (shows.length <= 4) return 'tickets'
  if (shows.length <= 12 && counts(shows).length >= 4) return 'sunset'
  return 'journal'
}
function share() {
  const shows = shareList(),
    best = recommend(shows)
  const layout = view.layout || best
  const scope = view.ids ? '自选' : view.past ? '已参加' : '含已购票'
  const head = topbar('制作分享图')
  const range = btn(
    'chooseShows',
    ic('Tickets', 17) + scope + ' · ' + shows.length + ' 场' + ic('ChevronDown', 15),
    'range-btn',
  )
  if (!shows.length)
    return head + range + '<p class="notice">当前没有可展示的演出。点上方按钮重新选择场次。</p>'
  const tools = [
    ...(layout === 'wall' ? [['covers', 'Image', '封面']] : []),
    ...(layout === 'sunset' ? [] : [['labels', 'Pencil', '短名称']]),
    ['name', 'UserRoundPen', '署名'],
    ['sharePrefs', 'Settings2', '设置'],
  ]
  return (
    head +
    `<div class="studio">
    <div class="between">${range}<small id="sizeHint" aria-live="polite">正在排版…</small></div>
    ${btn('preview', '<img id="print" alt="轻点放大分享图">', 'proof')}
    <div class="template-strip" role="group" aria-label="选择模板">${Object.entries(styles)
      .map(([key, [name]]) =>
        btn(
          'layout:' + key,
          `<i class="sample ${key}" aria-hidden="true"></i>${name}`,
          key === layout ? 'chosen' : '',
          'aria-pressed="' + (key === layout) + '"',
        ),
      )
      .join('')}</div>
    <p class="style-tip">${best === layout ? '<b>推荐</b>' : ''}${styles[layout][1]}</p>
    <div class="edit-bar">${tools.map(([a, k, t]) => btn(a, ic(k, 16) + t)).join('')}</div>
    ${btn('export', ic('Share2', 18) + '导出高清图片', 'primary', 'disabled')}
    <a id="download" class="center small" download="LiveMemo-${db.year}.jpg"></a>
    ${!view.ids ? row('archiveYear', 'Bookmark', '存入年度回顾', db.recaps[db.year] ? '更新' : '') : ''}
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
        ...(view.layout === 'sunset' || (!view.layout && recommend(shareList()) === 'sunset')
          ? []
          : [['showVenue', '显示场馆']]),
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
  if (a === 'layout' && Object.hasOwn(styles, v)) {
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
    const layout = view.layout || recommend(shows)
    const result = await renderPoster(shows, layout, () => token !== shareToken || !el.isConnected)
    if (!result) return
    const { blob, width, height } = result
    if (token !== shareToken || !el.isConnected) return
    shareBlob = blob
    shareURL = URL.createObjectURL(blob)
    el.src = shareURL
    $('#sizeHint').textContent = width + ' × ' + height + ' · 轻点放大'
    $('#download').href = shareURL
    $('#download').textContent = '直接下载 JPG'
    $('[data-a="export"]').disabled = false
  } catch (e) {
    if (!el.isConnected) return
    $('#sizeHint').textContent = '请减少场次后重试'
    toast('图片生成失败，请减少场次或更换模板')
    console.error(e)
  }
}
