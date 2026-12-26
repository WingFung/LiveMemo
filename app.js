'use strict'
const $ = (s) => document.querySelector(s),
  app = $('#app'),
  modal = $('#modal')
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const ic = (n, w = 21) =>
  `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[n]}</svg>`
// Compact inline artwork for the template picker and application settings.
Object.assign(icons, {
  PosterWall:
    '<rect x="3" y="2.5" width="7.2" height="10.8" rx="1.6"/><rect x="13.8" y="10.7" width="7.2" height="10.8" rx="1.6"/><rect x="3" y="16.6" width="7.2" height="4.9" rx="1.3" fill="currentColor" fill-opacity=".16"/><rect x="13.8" y="2.5" width="7.2" height="4.9" rx="1.3" fill="currentColor" fill-opacity=".16"/>',
  Stub: '<g transform="rotate(-12 12 12)"><path d="M4 5h16a1.5 1.5 0 0 1 1.5 1.5v3a2.5 2.5 0 0 0 0 5v3A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-3a2.5 2.5 0 0 0 0-5v-3A1.5 1.5 0 0 1 4 5Z"/><path d="M15.5 5.5V7m0 4v2m0 4v1.5M8 10h4m-4 4h2"/></g>',
  Timeline:
    '<path d="M6 7.5v9M12 5h9M12 12h6M12 19h9"/><circle cx="6" cy="5" r="2.4"/><circle cx="6" cy="19" r="2.4"/>',
  Palette:
    '<path d="M12 2a10 10 0 0 0 0 20h1a2 2 0 0 0 1.4-3.4 2.1 2.1 0 0 1 1.5-3.6H18c2.4 0 4-1.6 4-4 0-5-4.7-9-10-9Z"/><path stroke-width="3" d="M7 13h0m1.5-5h0M13 6.5h0m4.5 3h0"/>',
})
const btn = (a, t, c = '', attrs = '') =>
  `<button type="button" data-a="${esc(a)}" class="${c}" ${attrs}>${t}</button>`
const icon = (a, k, t) => btn(a, ic(k, 22), 'icon', `aria-label="${t}"`)
const row = (a, k, t, sub = '') =>
  btn(
    a,
    ic(k, 19) + `<span class="grow">${esc(t)}</span><small>${esc(sub)}</small>` + ic('ChevronRight', 17),
    'row',
  )
const head = (t) =>
  `<header><h1>${t}</h1><button class="yearpick" data-a="years"><i>${db.year}</i>${ic('ChevronDown', 16)}</button></header>`
const topbar = (t, right = '', sticky = false) =>
  `<header class="top${sticky ? ' save-head' : ''}">${icon('back', 'ChevronLeft', '返回')}<b>${t}</b><div>${right}</div></header>`
function saveHeader(title, form, label = '保存') {
  return topbar(title, `<button type="submit" form="${form}" class="save-top">${label}</button>`, true)
}
let toastTimer
function toast(t, saved = false) {
  clearTimeout(toastTimer)
  $('#toast').classList.toggle('saved', saved)
  $('#toast').textContent = t
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), saved ? 1500 : 3600)
}
const pad = (n) => String(n).padStart(2, '0'),
  md = (d) => d.slice(5).replace('-', '.'),
  month = (d) => +d.slice(5, 7)
function dates(s) {
  let out = []
  for (let d = Date.parse(s.start); d <= Date.parse(s.end); d += 86400000)
    out.push(new Date(d).toISOString().slice(0, 10))
  return out
}
const when = (s) =>
  md(s.start) +
  (s.end === s.start ? '' : '–' + (month(s.end) === month(s.start) ? s.end.slice(-2) : md(s.end))) +
  (s.slot ? '（' + s.slot + '）' : '')
const days = (list) => [...new Set(list.flatMap(dates))].sort()
const people = (s) => s.picks || [s.artist],
  unique = (a) => [...new Set(a)],
  find = (id) => db.items.find((s) => s.id === id)
const sub = (s) => (s.picks ? s.picks.join(' / ') || s.title : s.short || s.title)

const artSrc = mediaURL
const src = (s) => mediaURL(s.art)
function cropStyle(s) {
  const c = s.crop
  return c
    ? 'style="object-fit:' +
        (c.fit ? 'contain' : 'cover') +
        ';object-position:' +
        c.x +
        '% ' +
        c.y +
        '%;transform:scale(' +
        c.z +
        ');transform-origin:' +
        c.x +
        '% ' +
        c.y +
        '%"'
    : ''
}
function cover(s) {
  return `<div class="cover" style="background:${s.tint || '#2a3145'}">${s.art ? `<img ${cropStyle(s)} src="${src(s)}" alt="">` : ic('Tickets', 33)}</div>`
}
function mini(
  s,
  action = 'detail:' + s.id,
  info = s.start.slice(0, 4) + ' · ' + when(s) + '  ·  ' + s.city,
) {
  return btn(
    action,
    cover(s) +
      `<div class="grow"><b>${esc(s.artist)}</b><small class="clip">${esc(sub(s))}</small><small class="red">${esc(info)}</small></div>` +
      ic('ChevronRight', 17),
    'mini',
  )
}
const list = (arr, act) =>
  arr.map((s) => mini(s, act ? act + ':' + s.id : undefined)).join('') || '<p class="empty">暂无演出</p>'
function nav(tab) {
  return (
    '<nav><div>' +
    [
      ['home', 'Tickets', '现场'],
      ['calendar', 'CalendarDays', '日历'],
      ['add', 'Plus', '添加演出'],
      ['recap', 'ChartNoAxesColumn', '回顾'],
      ['me', 'UserRound', '我的'],
    ]
      .map(([a, k, t]) =>
        btn(
          a,
          a === 'add' ? '<b>' + ic(k, 27) + '</b>' : ic(k, 23) + t,
          a === tab ? 'active' : '',
          `aria-label="${t}"`,
        ),
      )
      .join('') +
    '</div></nav>'
  )
}
let view = { page: 'home' },
  filters = {},
  pending = {},
  draft,
  review = [],
  pasteText = '',
  shareURL = '',
  shareToken = 0
history.scrollRestoration = 'manual'
history.replaceState(view, '')
function go(page, props = {}, replace = false) {
  modal.close()
  if (!replace) history.replaceState({ ...view, year: view.year || db.year, y: scrollY }, '')
  view = { page, year: db.year, ...props }
  history[replace ? 'replaceState' : 'pushState'](view, '')
  render()
}
modal.onclose = () => {
  if (!modal.open) modal.replaceChildren()
}
const back = () => history.back()
onpopstate = (e) => {
  modal.close()
  view = e.state || { page: 'home' }
  render()
}
const themes = {
  pine: ['青松', '#49bf90', '#126747', '#102d24'],
  orange: ['橙色', '#e74622', '#b32d12', '#250c04'],
  blue: ['海蓝', '#3772d6', '#2258aa', '#ffffff'],
  violet: ['藤紫', '#795cca', '#6142a6', '#ffffff'],
  rose: ['玫瑰', '#c74471', '#a52957', '#ffffff'],
  slate: ['石墨', '#474f60', '#393f50', '#ffffff'],
}
function currentTheme() {
  const key = db.options.theme
  return typeof key === 'string' && Object.hasOwn(themes, key) ? key : 'pine'
}
function applyTheme() {
  const [, accent, ink, on] = themes[currentTheme()]
  const css = document.documentElement.style
  css.setProperty('--theme', accent)
  css.setProperty('--theme-ink', ink)
  css.setProperty('--on-theme', on)
}
function themeSheet() {
  const current = currentTheme()
  sheet(
    '主题色',
    `<div class="theme-grid">${Object.entries(themes)
      .map(([key, [name, hue, , on]]) =>
        btn(
          'theme:' + key,
          `<i style="background:${hue};color:${on}">${key === current ? ic('Check', 21) : ''}</i>${name}`,
          '',
          `aria-pressed="${key === current}"`,
        ),
      )
      .join('')}</div>
    <p class="notice">默认使用青松。主题色仅用于应用界面，分享图配色由各模板的风格决定。</p>`,
  )
}
function render() {
  applyTheme()
  if (view.year) db.year = view.year
  if (view.page !== 'restorePage' && incoming && !working) discardIncoming()
  let p = view.page,
    s = find(view.id)

  if (p === 'rank') p = 'recap' // History entries from the old standalone ranking page.
  if (p === 'restorePage' && !incoming) p = 'backup'
  if (p === 'edit' && view.index != null && (!review[view.index] || !draft)) p = 'paste'
  if ((p === 'share' && !db.items.length) || (p === 'edit' && view.id && draft?.id !== view.id))
    p = 'home'
  if ((['detail', 'memory'].includes(p) && !s) || (p === 'edit' && !draft)) p = 'home'
  let full = ['home', 'add', 'me', 'calendar', 'recap'].includes(p)
  document.body.style.background = p === 'detail' ? s.tint || '#202636' : ''
  $('meta[name=theme-color]').content = document.body.style.background || '#f8f8f6'
  let body = {
    home,
    manage,
    backup,
    storage,
    timeline,
    trash,
    restorePage,
    album,
    detail: () => detail(s),
    memory: () => memoryEditor(s),
    calendar,
    recap,
    me,
    add,
    edit,
    paste,
    verify,
    share,
    labels,
    copy: () => topbar('复制已有记录') + list(db.items, 'clone'),
    collection: () => topbar(esc(view.title)) + list(collection(view)),
  }[p]()
  app.innerHTML =
    `<main class="${p === 'home' ? 'wide' : p === 'detail' ? 'detail' : ''}">${body}</main>` +
    (full ? nav(p) : '')
  if (p === 'memory' || p === 'edit') toast('')
  if (p === 'memory') setupMemory($('#memoryEditor'))
  if (p === 'edit') attachSuggestions($('#editor'), db.items)
  window.scrollTo(0, view.y || 0)
  if (p === 'share' && shareList().length) prepareShare()
  else {
    shareToken++
    if (shareURL) URL.revokeObjectURL(shareURL)
    shareURL = ''
    shareBlob = null
  }
  if (p === 'storage') refreshStorage()
  if (p === 'home') updateIndicator()
  if (p === 'me') refreshStorage()
}
function sheet(t, html) {
  modal.className = ''
  modal.innerHTML = `<header><h2 style="margin:0">${t}</h2>${icon('close', 'X', '关闭')}</header>` + html
  modal.showModal()
}
function editSignature() {
  sheet(
    '修改用户名',
    `<form id="signature"><input aria-label="用户名" required maxlength="18" enterkeyhint="done" value="${esc(db.name)}"><p class="notice">新分享图将使用此署名，已导出的图片不变。</p><button class="primary">保存用户名</button></form>`,
  )
  modal.classList.add('signature-dialog')
  const form = $('#signature')
  const viewport = window.visualViewport || window
  // The keyboard can shrink and pan the visible area without resizing the page.
  const fit = () => {
    if (!form.isConnected) return
    const height = viewport.height || window.innerHeight
    modal.style.setProperty('--signature-height', height + 'px')
    modal.style.setProperty('--signature-top', (viewport.offsetTop || 0) + 'px')
    form.classList.toggle('compact', height < 300)
  }
  fit()
  viewport.addEventListener('resize', fit)
  viewport.addEventListener('scroll', fit)
  modal.addEventListener('close', () => {
    viewport.removeEventListener('resize', fit)
    viewport.removeEventListener('scroll', fit)
    modal.classList.remove('signature-dialog')
    modal.style.removeProperty('--signature-height')
    modal.style.removeProperty('--signature-top')
  }, { once: true })
  const input = form.querySelector('input')
  input.focus({ preventScroll: true })
  input.select()
}
function light(url) {
  modal.className = 'light'
  modal.innerHTML = icon('close', 'X', '关闭') + `<img src="${url}" alt="放大查看">`
  modal.showModal()
}
modal.onclick = (e) => {
  if (e.target === modal) {
    let b = modal.getBoundingClientRect()
    if (e.clientY < b.top || e.clientX < b.left || e.clientX > b.right) modal.close()
  }
}
function match(s, q) {
  return [s.artist, s.title, s.city, s.venue, sub(s), when(s)]
    .join(' ')
    .toLowerCase()
    .includes(q.trim().toLowerCase())
}
function filtered(f) {
  return yearItems().filter(
    (s) =>
      (!f.city || s.city === f.city) &&
      (!f.artist || people(s).includes(f.artist)) &&
      (!f.type || f.type === (s.picks ? '音乐节' : '演唱会')) &&
      (!f.status || f.status === statusOf(s)) &&
      (!f.q || match(s, f.q)),
  )
}
function welcome() {
  return `<header><div class="brand"><span class="brand-mark" aria-hidden="true"></span>LiveMemo</div>
    <button class="yearpick" data-a="years" aria-label="选择年份"><i>${db.year}</i>${ic('ChevronDown', 16)}</button></header>
    <div class="welcome">
      <section class="stats">
        <small>MY LIVE TOUR　 /　 ${db.year}</small>
        <h1>收藏你的第一场现场</h1>
        <p>从一张海报、一份清单开始，<br>把这一年的现场做成分享图。</p>
        <div aria-hidden="true" class="waves"></div>
      </section>
      ${btn('manual', ic('Plus') + ' 添加演出', 'primary')}
      ${row('paste', 'ClipboardPaste', '粘贴演出清单', '批量导入')}
      ${row('read', 'ArchiveRestore', '从备份恢复', 'ZIP')}
      <p class="notice">记录和图片只保存在当前浏览器中。安装到主屏幕后，请在打开的应用里导入数据，并定期导出备份。</p>
    </div>`
}
function home() {
  if (!db.items.length && !db.trash.length && !Object.keys(db.recaps).length) return welcome()
  let arr = filtered(filters),
    dense = db.dense,
    tags = Object.values(filters).filter(Boolean)
  const makeShare = btn(
    'share',
    ic('Share2', 16) + '制作分享图',
    'home-share',
    arr.some(inTour) ? '' : 'disabled',
  )
  return `<header class="home-head"><div class="brand"><span class="brand-mark" aria-hidden="true"></span>LiveMemo</div><div class="end">${makeShare}${icon('search', 'Search', '搜索')}${icon('filter', 'SlidersHorizontal', '筛选')}</div></header>
 <div class="hero"><button data-a="years" class="yearpick" aria-label="选择年份"><i class="year">${db.year}</i>${ic('ChevronDown', 16)}</button><small>${arr.length} 场演出 &nbsp;·&nbsp; ${unique(arr.map((s) => s.city)).length} 座城市</small><div class="switch">${btn('grid:2', ic('LayoutGrid', 18), dense ? '' : 'on', 'aria-label="双列海报"')}${btn('grid:4', ic('Grid3X3', 18), dense ? 'on' : '', 'aria-label="紧凑总览"')}</div></div>
 ${tags.length ? `<div class="flex wrap filters">${btn('clear', esc(tags.join(' · ')) + ' ' + ic('X', 16), 'pill on')}</div>` : ''}
 <div class="wall ${dense ? 'dense' : ''}">${cards(arr)
   .map((s) => {
     let name = s.artist
     return btn(
       'detail:' + s.id,
       cover(s) +
         (dense
           ? `<small>${md(s.start)} ${esc(s.city)}</small>`
           : `<strong class="${name.length > 10 ? 'long' : ''}">${esc(name)}</strong><span class="subtitle clip">${esc(sub(s)) || '&nbsp;'}</span><div class="caption between"><span class="red">${esc(when(s))}</span>${esc(s.city)}</div>${statusOf(s) !== '已参加' ? '<span class="flag">' + statusOf(s) + '</span>' : ''}`),
       'card',
       `aria-label="${esc(name + ' ' + sub(s) + ' ' + when(s) + ' ' + s.city)}"`,
     )
   })
   .join('')}</div>${!arr.length ? '<p class="empty">没有符合条件的现场</p>' : ''}`
}
function filterSheet() {
  let groups = {
    type: ['演出类型', ['演唱会', '音乐节']],
    status: ['行程', statuses],
    city: ['城市', unique(yearItems().map((s) => s.city))],
    artist: ['艺人', unique(yearItems().flatMap(people))],
  }
  let y = modal.open ? modal.scrollTop : 0
  sheet(
    '筛选现场',
    Object.entries(groups)
      .map(
        ([k, [title, opts]]) =>
          `<h3>${title}</h3><div class="flex wrap filters">${opts.map((v) => btn('pick:' + k + ':' + v, esc(v), 'pill ' + (pending[k] === v ? 'on' : ''))).join('')}</div>`,
      )
      .join('') +
      `<div class="flex controls">${btn('clear', '清除', 'plain')}${btn('apply', '查看 ' + filtered(pending).length + ' 条', 'primary')}</div>`,
  )
  modal.scrollTop = y
}
function showDays(s) {
  const sameYear = db.items.filter((x) => x.artist === s.artist && yearOf(x) === yearOf(s))
  return cards(sameYear).find((c) => c.members.some((m) => m.id === s.id))?.members || [s]
}
function dayRange(days) {
  return days[0].start + ' 至 ' + days.at(-1).start + '，共 ' + days.length + ' 场'
}
function detail(s) {
  const others = yearItems().filter((x) => people(x).includes(s.artist))
  const siblings = showDays(s)
  const daytab =
    siblings.length < 2
      ? ''
      : '<div class="daytabs">' +
        siblings
          .map((x, i) =>
            btn(
              'switchday:' + x.id,
              'DAY ' + (i + 1) + '　' + md(x.start),
              x.id === s.id ? 'active' : '',
            ),
          )
          .join('') +
        '</div>'
  const d = s.start
  return (
    topbar(s.picks ? '音乐节' : '演出详情', icon('edit:' + s.id, 'Pencil', '编辑')) +
    (s.art
      ? btn(
          'zoom:' + s.id,
          `<img src="${src(s)}" alt="${esc(s.artist)}"><span>轻点查看完整海报</span>`,
          'poster',
        )
      : '') +
    `<section class="paper"><h1>${esc(s.artist)}</h1><p class="muted">${esc(s.title.startsWith(s.artist + ' ') ? s.title.slice(s.artist.length) : s.title)}</p>${daytab}
 ${btn('city:' + s.city, ic('MapPin', 19) + esc(s.city + '　·　' + (s.venue || '场馆待核对')), 'row')}
 ${btn('calendar:' + month(d), ic('CalendarDays', 19) + `<span class="grow">${yearOf(s)}.${esc(when(s))}　周${'日一二三四五六'[new Date(d).getUTCDay()]}</span><b class="red small">${statusOf(s)}</b>`, 'row')}
 ${s.picks ? '<h2>想看的艺人</h2>' + s.picks.map((a) => row('artist:' + a, 'Music2', a)).join('') : others.length > 1 ? row('artist:' + s.artist, 'Tickets', '同一艺人的 ' + others.length + ' 场演出') : ''}
 ${!s.venue || s.venue.includes('核对') ? row('edit:' + s.id, 'CircleAlert', '核对场馆') : ''}
 ${memorySummary(s)}
 ${s.url ? `<a class="row" href="${esc(s.url)}" target="_blank" rel="noreferrer">${ic('Link2', 18)}${esc(s.label)}</a>` : ''}
 ${inTour(s) ? btn('single:' + s.id, ic('Share2', 18) + '制作单场分享图', 'primary') : ''}
 ${btn('home', ic('LayoutGrid', 18) + '返回海报墙', 'dark')}</section>`
  )
}
function gallery(s, editing = false) {
  return (
    '<div class="choices">' +
    (s.memories || [])
      .map(
        (k, i) =>
          '<div>' +
          btn('media:' + k, '<img class="thumb" alt="照片" src="' + artSrc(k) + '">') +
          (editing ? btn('forget:' + i, '移除', 'red small') : '') +
          '</div>',
      )
      .join('') +
    '</div>'
  )
}
function collection(v) {
  return yearItems().filter(
    (s) =>
      (!v.artist || people(s).includes(v.artist)) &&
      (!v.city || s.city === v.city) &&
      (!v.next || (s.start >= today() && statusOf(s) === '已购票')) &&
      (!v.todo || !s.venue || s.venue.includes('核对')) &&
      (!v.date || dates(s).includes(v.date)),
  )
}

function calendar() {
  let m = view.m || month(today()),
    items = yearItems().filter((s) => month(s.start) === m),
    all = days(items)
  let cells = '<span></span>'.repeat((new Date(db.year, m - 1, 1).getDay() + 6) % 7)
  for (let i = 1; i <= new Date(db.year, m, 0).getDate(); i++) {
    let day = `${db.year}-${pad(m)}-${pad(i)}`
    cells += all.includes(day)
      ? btn(
          'day:' + day,
          i,
          'event ' + (!items.some((s) => s.start === day && statusOf(s) === '已参加') ? 'future' : ''),
        )
      : `<span>${i}</span>`
  }
  return (
    head('演出日历') +
    `<section class="panel month"><div class="between"><div class="flex">${btn('months', '<h1>' + m + ' 月</h1>' + ic('ChevronDown', 15))}<small>${items.length} 场演出</small></div><div>${icon('month:' + (m === 1 ? 12 : m - 1), 'ChevronLeft', '上个月')}${icon('month:' + (m === 12 ? 1 : m + 1), 'ChevronRight', '下个月')}</div></div>
 <div class="cal">${[...'一二三四五六日'].map((c) => '<small>' + c + '</small>').join('')}${cells}</div><div class="legend"><span class="red">●</span> 已参加　<b>●</b> 其他行程</div></section><h2>本月现场</h2>${items.length ? list(items) : '<p class="notice">这个月还没有记录</p>' + btn('months', '选择其他月份', 'plain')}`
  )
}
function counts(arr, artist = true) {
  let map = new Map()
  for (let s of arr)
    for (let a of artist ? unique(people(s)) : [s.city])
      map.set(a, (map.get(a) || 0) + (artist ? dates(s).length : 1))
  return [...map].sort((a, b) => b[1] - a[1])
}
function recap() {
  const shows = yearItems()
  const artists = counts(shows),
    cities = counts(shows, false)
  const months = Array(12).fill(0)
  for (const show of shows) months[month(show.start) - 1]++
  const max = Math.max(...months)
  const peaks = months.flatMap((v, i) => (v === max ? [i + 1] : []))
  const [first, most] = artists[0] || []
  const tied = artists.filter(([, n]) => n === most).length
  const lead = tied > 1 ? tied + ' 组艺人并列' : first
  const metrics = [
    [shows.length, '场演出'],
    [cities.length, '座城市'],
    [artists.length, '组艺人'],
  ]
  return (
    head('年度回顾') +
    `
    <section class="stats recap-stats">
      <div class="between">
        <small>MY LIVE TOUR　/　${db.year}</small>
        ${shows.some(inTour) ? btn('share', ic('Share2', 15) + '制作分享图', 'home-share') : ''}
      </div>
      <div class="metrics">${metrics.map(([n, label]) => `<div><strong>${n}</strong>${label}</div>`).join('')}</div>
      ${first ? row('leader', 'Star', '场次最多　' + lead, most + ' 场') : ''}
    </section>` +
    (shows.length
      ? `
    <div class="between section"><h2>每月演出</h2>${btn('calendar', '查看日历 ' + ic('ChevronRight', 15), 'small')}</div>
    <div class="chart">${months.map((v, i) => btn('calendar:' + (i + 1), `<b>${v || ''}</b><span style="height:${Math.max(2, (96 * v) / max)}px;${v ? '' : 'background:#e4e3e0'}"></span><small>${i + 1}</small>`, v === max ? 'peak' : '', `aria-label="${i + 1} 月，${v} 场演出"`)).join('')}</div>
    ${peaks.length === 1 ? `<p class="notice">${peaks[0]} 月的演出最密集，共有 ${max} 场。</p>` : ''}
    <section id="ranking">${ranking(artists, cities)}</section>`
      : `<p class="notice center">${db.year} 年还没有演出记录。</p>${btn('add', '添加演出', 'plain')}`)
  )
}

const rankLimit = 5
function ranking(artists, cities) {
  const city = view.rankBy === 'city'
  const pairs = city ? cities : artists
  const shown = view.rankAll ? pairs : pairs.slice(0, rankLimit)
  const segment = (key, label) => {
    const active = key === (view.rankBy || 'artist')
    return btn(
      'rankBy:' + key,
      label,
      active ? 'on' : '',
      `aria-pressed="${active}" aria-controls="rankRows"`,
    )
  }
  let place = 0
  const rows = shown
    .map(([name, n], i) => {
      if (!i || n !== pairs[i - 1][1]) place = i + 1
      const open = view.openRanks?.includes(name) || false
      const content = `<span class="rank-position${place === 1 ? ' leading' : ''}">${pad(place)}</span>
      <span class="grow">${esc(name)}<span class="barline"><span style="width:${(100 * n) / pairs[0][1]}%"></span></span></span>
      <b>${n} 场</b>${ic('ChevronDown', 16)}`
      return (
        btn(
          'rankEntry:' + name,
          content,
          'rank-entry',
          `aria-expanded="${open}" aria-controls="rank-${i}"`,
        ) +
        `<div id="rank-${i}" class="rank-shows" ${open ? '' : 'hidden'}>${open ? rankShows(name) : ''}</div>`
      )
    })
    .join('')
  return `<div class="between section">
      <h2>年度排行</h2>
      <div class="switch" role="group" aria-label="排行方式">${segment('artist', '艺人')}${segment('city', '城市')}</div>
    </div>
    <div id="rankRows">${rows || '<p class="notice">还没有记录艺人，可在音乐节详情里补充。</p>'}</div>
    ${pairs.length > rankLimit ? btn('rankAll', (view.rankAll ? '收起' : '展开全部 ' + pairs.length + (city ? ' 座城市' : ' 组艺人')) + ic('ChevronDown', 16), 'rank-more', `aria-expanded="${!!view.rankAll}" aria-controls="rankRows"`) : ''}`
}

function rankShows(name) {
  const city = view.rankBy === 'city'
  return collection(city ? { city: name } : { artist: name })
    .map((s) =>
      mini(s, 'detail:' + s.id, [when(s), city ? '' : s.city, statusOf(s)].filter(Boolean).join(' · ')),
    )
    .join('')
}

function toggleRankEntry(entry, name) {
  const panel = entry.nextElementSibling
  const active = new Set(view.openRanks)
  if (panel.hidden) active.add(name)
  else active.delete(name)
  view.openRanks = [...active]
  panel.hidden = !panel.hidden
  entry.setAttribute('aria-expanded', !panel.hidden)
  panel.innerHTML = panel.hidden ? '' : rankShows(name)
}
function updateRanking(action, value) {
  const section = $('#ranking')
  if (!section) return
  if (action === 'rankAll') {
    view.rankAll = !view.rankAll
  } else {
    if (action === 'rankBy' && value === (view.rankBy || 'artist')) return
    view.rankBy = action === 'leader' ? 'artist' : value
    view.rankAll = false
    view.openRanks = []
  }
  const shows = yearItems(),
    artists = counts(shows)
  if (action === 'leader' && artists.length && artists[0][1] !== artists[1]?.[1])
    view.openRanks = [artists[0][0]]
  section.innerHTML = ranking(artists, counts(shows, false))
  const target = section.querySelector(action === 'rankAll' ? '.rank-more' : '.switch .on')
  target?.focus({ preventScroll: true })
  if (action === 'leader' || (action === 'rankAll' && !view.rankAll))
    section.scrollIntoView({ block: 'start' })
}
function me() {
  const count = yearItems().length
  return (
    head('我的') +
    `<button type="button" data-a="name" class="flex profile" aria-label="修改用户名与分享署名，当前为${esc(db.name)}"><span class="avatar">${esc([...db.name][0] || '我')}</span><span class="grow"><strong>${esc(db.name)}</strong><small>${db.year}　 /　 ${count} 场演出</small></span>${ic('Pencil', 19)}</button>
 ${backupHint()}<h2>我的收藏</h2>${row('all', 'Grid3X3', '海报总览', cards(yearItems()).length + ' 张')}${row('manage', 'Tickets', '所有年份', db.items.length + ' 场')}${row('next', 'CalendarCheck', '即将到来', collection({ next: true }).length + ' 场')}${row('todo', 'CircleAlert', '需要核对', collection({ todo: true }).length + ' 场')}${row('album', 'Images', '保存的年度回顾', Object.keys(db.recaps).length + ' 张')}
 <h2>数据管理</h2>${row('backup', 'FileArchive', '备份与恢复')}${row('storage', 'HardDrive', '离线与存储', offlineText())}${row('timeline', 'History', '历史版本', ledger.history.length + ' 个')}${row('trash', 'Trash2', '回收站', db.trash.length + ' 场')}
 <h2>应用</h2>${row('themes', 'Palette', '主题色', themes[currentTheme()][0])}${row('install', 'Smartphone', '安装与更新', 'LiveMemo 1.14.12')}<p class="notice">收藏只保存在本设备的当前浏览器中。换机或清除数据前，请导出完整备份。</p>`
  )
}
function manage() {
  return (
    topbar('所有年份') +
    unique(db.items.map(yearOf))
      .reverse()
      .map((y) => '<h2>' + y + '</h2>' + list(db.items.filter((s) => yearOf(s) === y)))
      .join('')
  )
}
function album() {
  return (
    topbar('年度回顾') +
    (Object.entries(db.recaps)
      .reverse()
      .map(
        ([y, k]) =>
          '<h2>' +
          y +
          '</h2>' +
          btn('media:' + k, '<img alt="年度分享图" src="' + artSrc(k) + '">', 'shareimg') +
          btn('saveyear:' + y, '保存到设备', 'plain'),
      )
      .join('') || '<p class="notice">在「回顾」中制作分享图后，选择「存入年度回顾」。</p>')
  )
}
function add() {
  return (
    topbar('添加演出') +
    `<h1 class="section">怎样记录这次现场？</h1><p class="notice">已有演出清单？可以一次粘贴多行。</p>` +
    [
      ['paste', 'ClipboardPaste', '粘贴文字', '识别艺人、演出名、地点和日期'],
      ['manual', 'Pencil', '手动填写', '从一场演出开始'],
      ['copy', 'Copy', '复制已有记录', '同一巡演，换个城市或日期'],
    ]
      .map(([a, k, t, d]) =>
        btn(
          a,
          `<span>${ic(k, 23)}</span><div class="grow"><h3>${t}</h3><small>${d}</small></div>${ic('ChevronRight', 18)}`,
          'panel action',
        ),
      )
      .join('') +
    '<p class="notice">当前年份为 ' +
    db.year +
    ' 年。导入时会检查重复场次。</p>'
  )
}

const field = (label, k, v = '', attr = '') =>
  `<label>${label}<input name="${k}" value="${esc(v)}" ${attr}></label>`
const blank = () => ({
  id: 'n' + uid(),
  artist: '',
  title: '',
  city: '',
  venue: '',
  start: '',
  end: '',
  slot: '',
  short: '',
  art: '',
  picks: null,
  tint: '#28334c',
})
function edit() {
  let s = draft,
    exists = find(s.id),
    festival = !!s.picks
  const source = view.index != null ? review[view.index] : null
  const locationFields =
    field('城市', 'city', s.city, 'required maxlength="40" placeholder="输入城市，或先选下方场馆"') +
    field('场馆', 'venue', s.venue, 'placeholder="选择场馆可自动填入城市"')
  let attr = 'type="date" min="1900-01-01" max="2199-12-31"'
  return (
    saveHeader(
      source ? '核对记录' : exists ? '编辑演出' : '添加演出',
      'editor',
      source ? '确认' : '保存',
    ) +
    `<form id="editor">
 ${source ? `<div class="review-source"><b>${esc(source.issues?.join(' · ') || '原文')}</b>${esc(source.line)}</div>${locationFields}<details><summary>海报与取景</summary>` : ''}
 <div class="flex"><div id="current" style="width:116px">${cover(s)}</div><div class="grow">${btn('photo', ic('ImagePlus', 18) + ' 更换海报', 'pill')}<input hidden style="display:none" type="file" accept="image/*" id="upload"><p class="notice" id="photoInfo">双指缩放、拖动调整卡片</p></div></div>
 <div id="cropTools">${cropTools()}</div>${source ? '</details>' : ''}<label>类型<select name="type"><option>演唱会</option><option ${festival ? 'selected' : ''}>音乐节</option></select></label>
 <label><span id="who">${festival ? '音乐节名称' : '艺人'}</span><input required name="artist" placeholder="${festival ? '输入音乐节名称' : '输入艺名或别名'}" maxlength="100" value="${esc(s.artist)}"></label>
 <div id="concert" ${festival ? 'hidden' : ''}>${field('演出名称', 'title', s.title, 'maxlength="200"')}${field('卡片短标题', 'short', s.short, 'maxlength="70"')}</div>
 <div id="festival" ${festival ? '' : 'hidden'}>${field('想看的艺人，用顿号分隔', 'picks', s.picks?.join('、'))}</div>
 <div class="pair">${field('开始日期', 'start', s.start, attr + ' required')}${exists ? '' : field('连演至（选填）', 'end', s.end, attr)}</div>
 <div class="pair show-status"><label>状态<select name="status">${statuses.map((t) => `<option ${t === (s.start ? statusOf(s) : '已购票') ? 'selected' : ''}>${t}</option>`).join('')}</select></label><label>场次<input name="slot" value="${esc(s.slot || '')}" placeholder="不区分"></label>
 </div>
 ${source ? '' : locationFields}
 <button class="primary">${view.index != null ? '确认记录' : '保存演出'}</button></form>${exists ? btn('delete', '删除这条记录', 'plain red') : ''}`
  )
}
function duplicate(s, arr = db.items) {
  return arr.find(
    (x) =>
      x.id !== s.id &&
      x.start === s.start &&
      x.city === s.city &&
      x.artist === s.artist &&
      x.slot === s.slot &&
      x.end === s.end,
  )
}
function sort() {
  db.items.sort(byDate)
}
async function saveEdit(f, scope = '') {
  let v = Object.fromEntries(new FormData(f)),
    fest = v.type === '音乐节'
  let s = {
    ...draft,
    artist: v.artist.trim(),
    title: fest ? '' : v.title.trim(),
    city: v.city.trim(),
    venue: v.venue.trim(),
    short: fest ? '' : v.short.trim(),
    start: v.start,
    end: v.end || v.start,
    slot: v.slot.trim(),
    picks: fest
      ? unique(lineupTokens(v.picks).map(({ query }) => query).filter(Boolean))
      : null,
    status: v.status,
  }
  if (!s.artist || !s.city) return toast('请填写名称和城市')
  if (s.end < s.start || Date.parse(s.end) - Date.parse(s.start) > 365 * 86400000)
    return toast('请检查日期，连续演出最多 366 天')
  let parts = separate(s)
  if (!scope && parts.length > 7)
    return confirmBox('确认添加演出', '将添加 ' + parts.length + ' 场演出，确定继续吗？', 'confirmAddMany')
  if (view.index != null) {
    const { line, skip } = review[view.index]
    review.splice(view.index, 1, ...parts.map((s) => ({ s, line, skip })))
    back()
    return
  }
  const existing = find(s.id)
  if (existing) {
    const siblings = showDays(existing)
    const keys = ['artist', 'title', 'city', 'venue', 'short', 'art', 'crop', 'tint']
    const changed = keys.filter((key) => JSON.stringify(s[key]) !== JSON.stringify(existing[key]))
    if (siblings.length > 1 && changed.length && !!s.picks === !!existing.picks) {
      if (!scope)
        return sheet('保存连演修改',
          '<p class="notice">' + esc(dayRange(siblings)) + '。整组只同步改过的演出信息和海报，日期、场次、状态和想看的艺人仅改当天。</p>' +
          btn('saveDay', '只修改 ' + esc(existing.start), 'plain') +
          btn('saveGroup', '同步到整组', 'primary') + btn('close', '取消', 'plain'))
      if (scope === 'saveGroup') {
        const patch = Object.fromEntries(changed.map((key) => [key, s[key]]))
        parts = siblings.map((m) => m.id === existing.id ? s : { ...m, ...patch })
      }
    }
  }
  const updates = new Map(parts.map((m) => [m.id, m]))
  const proposed = existing ? db.items.map((m) => updates.get(m.id) || m) : db.items.concat(parts)
  const conflict = parts.map((m) => duplicate(m, proposed)).find(Boolean)
  if (conflict) return sheet('已有相同记录', mini(conflict) + btn('close', '继续编辑', 'plain'))
  db.items = proposed
  sort()
  filters = {}
  db.year = yearOf(s)
  if (!(await save((existing ? '修改' : '添加') + ' · ' + s.artist, parts.length))) return
  toast('已保存到本机', true)
  if (existing && view.year === db.year) back()
  else go('detail', { id: s.id }, true)
}
function cropTools() {
  const c = draft.crop || { x: 50, y: 50, z: 1 }
  if (!draft.art) return ''
  return (
    '<details><summary>调整卡片构图</summary>' +
    ['x', 'y', 'z']
      .map(
        (k, i) =>
          `<label>${['左右', '上下', '缩放'][i]}<input class="crop" data-k="${k}" type="range" min="${i === 2 ? 1 : 0}" max="${i === 2 ? 3 : 100}" step="${i === 2 ? 0.05 : 1}" value="${c[k]}"></label>`,
      )
      .join('') +
    btn('fit', c.fit ? '填满画框' : '显示整图', 'pill') +
    btn('uncrop', '重置', 'pill') +
    '</details>'
  )
}
function paintCrop() {
  $('#current').innerHTML = cover(draft)
}
let gesture = null
const clipValue = (v, min, max) => Math.max(min, Math.min(v, max))
function touchSpan(touches) {
  const [a, b] = touches
  return b ? Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) : 0
}
document.addEventListener(
  'touchstart',
  (e) => {
    if (!e.target.closest('#current') || !draft?.art) return
    const c = draft.crop || { x: 50, y: 50, z: 1 }
    gesture = { ...c, left: e.touches[0].clientX, top: e.touches[0].clientY, span: touchSpan(e.touches) }
  },
  { passive: true },
)
document.addEventListener(
  'touchmove',
  (e) => {
    if (!gesture || !e.target.closest('#current')) return
    if (e.cancelable) e.preventDefault()
    const { left, top, span, x, y, z } = gesture
    const dx = e.touches[0].clientX - left,
      dy = e.touches[0].clientY - top
    draft.crop = {
      x: span ? x : clipValue(x - dx, 0, 100),
      y: span ? y : clipValue(y - dy, 0, 100),
      z: span ? clipValue((z * touchSpan(e.touches)) / span, 1, 3) : z,
      fit: !!gesture.fit,
    }
    const img = $('#current img')
    if (img) {
      Object.assign(img.style, {
        objectFit: draft.crop.fit ? 'contain' : 'cover',
        objectPosition: draft.crop.x + '% ' + draft.crop.y + '%',
        transform: 'scale(' + draft.crop.z + ')',
        transformOrigin: draft.crop.x + '% ' + draft.crop.y + '%',
      })
    }
    for (const field of document.querySelectorAll('.crop')) field.value = draft.crop[field.dataset.k]
  },
  { passive: false },
)
for (const event of ['touchend', 'touchcancel'])
  document.addEventListener(event, () => {
    gesture = null
  })
async function readPhoto(file) {
  if (!file) return
  if (
    !['image/png', 'image/jpeg', 'image/webp', 'image/gif', 'image/avif'].includes(file.type) ||
    file.size > 25 * 1024 * 1024
  )
    return toast('请选择 25 MB 以内的 JPG、PNG 或 WebP 图片')
  try {
    const bitmap = await createImageBitmap(file)
    bitmap.close()
    return uid()
  } catch {
    toast('图片无法读取，请换一张重试')
  }
}
async function upload(file, source) {
  const id = await readPhoto(file)
  if (!id || !source.isConnected) return
  storedMedia.set(id, file)
  if (source.id === 'photos') {
    const record = source.form.record
    record.memories = [...(record.memories || []), id]
    $('#memories').innerHTML = gallery(record, true)
  } else setArt(id)
}
function setArt(id) {
  draft.gallery = unique([...(draft.gallery || []), draft.art, id].filter(Boolean))
  draft.art = id
  delete draft.crop
  paintCrop()
  $('#cropTools').innerHTML = cropTools()
}
function paste() {
  return (
    topbar('粘贴演出清单') +
    `<section class="paste-sheet">
      <div class="between"><b>每行一条记录</b>${btn('example', '填入示例', 'small')}</div>
      <textarea id="text" rows="9" aria-label="演出清单" spellcheck="false" placeholder="艺人《演出名》城市 / 场馆 日期&#10;也支持「演出名」或不加书名号&#10;&#10;潮汐乐队《蓝色时刻》杭州 03.08–09&#10;8月16日 晴空合唱团「晚风」成都 夜场">${esc(pasteText)}</textarea>
      <div class="between paste-meta"><span>${ic('ShieldCheck', 15)} 仅在本机识别</span><span id="lineCount">${lineCount(pasteText)}</span></div>
      ${btn('parse', ic('ClipboardPaste', 19) + '识别演出', 'primary')}
      <ul><li>未写年份时按 ${db.year} 年识别。日期可放在行首或行尾，支持 5.2、5/2、5月2日和完整年月日。</li><li>连续演出会按天拆分。可加「日场」「夜场」区分同一天的演出。</li><li>只写场馆时会尝试匹配城市。识别后可以逐条修改，确认后才会导入。</li></ul>
    </section>`
  )
}
const textLines = (value) => value.split(/\r\n?|\n/).filter((line) => line.trim())
const lineCount = (value) => textLines(value).length + ' 行'
function readList(value) {
  const read = concertReader(db.year, db.items)
  return textLines(value).flatMap((line) => {
    const { s, issues } = read(line)
    const data = { ...blank(), ...s }
    if (issues.length) return [{ line, issues, partial: data }]
    return separate(data).map((s) => ({ s, line }))
  })
}
function checkReview() {
  const arr = [...db.items]
  for (const entry of review) {
    if (!entry.s) continue
    entry.dup = !!duplicate(entry.s, arr)
    if (!entry.dup && !entry.skip) arr.push(entry.s)
  }
  return review.filter((e) => e.s && !e.dup && !e.skip)
}
function verify() {
  const valid = checkReview()
  const missing = review.filter((e) => !e.s).length
  const dups = review.filter((e) => e.dup).length
  const missingButton = missing
    ? btn(
        'inspect:' + review.findIndex((e) => !e.s),
        missing + ' 条待补全' + ic('ChevronRight', 14),
        'pending-link',
      )
    : ''
  const list = review
    .map(({ s, dup, skip, issues, partial }, i) => {
      const record = s || partial
      const date = record.start
        ? record.start.replaceAll('-', '.') +
          (record.end && record.end !== record.start ? ' – ' + record.end.replaceAll('-', '.') : '') +
          (record.slot ? ' · ' + record.slot : '')
        : '日期待补'
      const place = [record.city, record.venue].filter(Boolean).join(' · ')
      const info = record.picks ? ['音乐节', ...record.picks].join(' · ') : record.title
      const pending = !s
      const toggle = dup
        ? ic('Copy', 17)
        : pending
          ? ic('CircleAlert', 19)
          : btn(
              'include:' + i,
              ic(skip ? 'Plus' : 'Check', 17),
              'review-check',
              `aria-label="选择第 ${i + 1} 场" aria-pressed="${!skip}"`,
            )
      const detail = `<span class="grow"><small>${esc(date)}</small><b>${esc(record.artist || '艺人待补')}</b>${info ? '<span>' + esc(info) + '</span>' : ''}<span>${esc(place || '城市待补')}</span>${pending ? '<em>' + esc(issues.join(' · ')) + ' · 点按补全</em>' : dup ? '<em>重复，已跳过</em>' : ''}</span>${ic('ChevronRight', 16)}`
      return `<div class="review-row ${pending ? 'pending' : dup || skip ? 'muted' : ''}">${toggle}${btn('inspect:' + i, detail, 'review-info')}</div>`
    })
    .join('')
  return (
    topbar('确认导入') +
    `<div class="review-summary"><b>已选 ${valid.length} 场</b><small>${dups ? dups + ' 场重复' : ''}${missingButton || (!dups ? '点按记录可修改' : '')}</small></div>
    ${missing ? '<p class="review-note">点「待补全」可查看原文。也可以先导入已选场次。</p>' : ''}
    ${list}<div class="review-footer">${valid.length ? btn('import', '确认导入 ' + valid.length + ' 场', 'primary') : btn('back', '返回修改文字', 'plain')}</div>`
  )
}

function confirmBox(t, msg, act) {
  sheet(t, `<p class="notice">${msg}</p>` + btn(act, '确认', 'primary') + btn('close', '取消', 'plain'))
}
function posterActions(action) {
  return `<div class="pair poster-actions">
    ${btn(action, ic('ImagePlus', 18) + '从相册选择', 'primary')}
    <button type="button" class="plain" aria-expanded="false" aria-controls="posterSearch">${ic('Search', 18)}网上搜索</button>
  </div>
  <section id="posterSearch" hidden>
    <label>搜索关键词<input type="search" autocomplete="off" placeholder="输入艺人或演出名称"></label>
    <div class="poster-sites"></div>
    <div class="poster-prompt">
      <div><b>AI 搜索提示词</b><button type="button" aria-live="polite"></button></div>
      <p></p>
    </div>
    <p class="notice">可复制到 AI 应用中搜索。找到海报后，保存到相册再回来选择。</p>
  </section>`
}
function setupPosterSearch(artist, title) {
  const toggle = modal.querySelector('[aria-controls="posterSearch"]')
  const panel = $('#posterSearch')
  const input = panel.querySelector('input')
  const prompt = panel.querySelector('.poster-prompt p')
  const copy = panel.querySelector('.poster-prompt button')
  const sites = [
    ['必应图片', 'https://www.bing.com/images/search?q='],
    ['Google 图片', 'https://www.google.com/search?udm=2&q='],
    ['X 图片', 'https://x.com/search?f=image&q='],
  ]
  const links = sites.map(([label]) => {
    const link = document.createElement('a')
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.textContent = label
    panel.querySelector('.poster-sites').append(link)
    return link
  })
  copy.onclick = async () => {
    const text = prompt.textContent
    try {
      if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text)
      else {
        // Local HTTP previews may not expose the Clipboard API.
        window.getSelection().selectAllChildren(prompt)
        if (!document.execCommand('copy')) throw new Error()
        window.getSelection().removeAllRanges()
      }
      if (prompt.textContent === text) copy.innerHTML = ic('Check', 16) + '已复制'
    } catch {
      if (!prompt.isConnected || prompt.textContent !== text) return
      window.getSelection()?.selectAllChildren(prompt)
      copy.textContent = '请长按下方文字复制'
    }
  }
  const sync = () => {
    const q = input.value.trim()
    copy.disabled = !q
    copy.innerHTML = ic('Copy', 16) + '复制'
    prompt.textContent = q
      ? `请从官网或官方社媒查找「${q}」的高清演出海报，优先竖版。请提供原图链接和出处，不要生成图片。`
      : '输入艺人或演出名称后，这里会显示搜索提示词。'
    links.forEach((link, i) => {
      if (q) link.href = sites[i][1] + encodeURIComponent(q)
      else link.removeAttribute('href')
    })
  }
  input.value = title.startsWith(artist + ' ')
    ? title
    : unique([artist, title].filter(Boolean)).join(' ')
  input.addEventListener('input', sync)
  toggle.onclick = () => {
    panel.hidden = !panel.hidden
    toggle.setAttribute('aria-expanded', !panel.hidden)
    if (panel.hidden) return
    sync()
    if (!input.value.trim()) input.focus()
    panel.scrollIntoView({ block: 'nearest' })
  }
}
function pickImage(s) {
  const fields = $('#editor').elements
  const artist = fields.artist.value.trim()
  const title = fields.type.value === '音乐节' ? '' : fields.title.value.trim()
  let arts = unique([s.art, ...db.items.filter((x) => x.artist === s.artist).map((x) => x.art)]).filter(
    Boolean,
  )
  arts = unique([
    ...arts,
    ...(s.gallery || []),
    ...db.items.filter((x) => x.artist === s.artist).flatMap((x) => x.gallery || []),
  ])
  sheet(
    '更换海报',
    `<div class="choices">${arts.map((a) => btn('setpic:' + a, cover({ ...s, art: a, photo: null }), a === s.art ? 'on' : '', `aria-label="${a}"`)).join('')}</div>` +
      posterActions('upload'),
  )
  setupPosterSearch(artist, title)
}
document.addEventListener('input', (e) => {
  const el = e.target
  if (el.id === 'query') $('#results').innerHTML = list(db.items.filter((s) => match(s, el.value)))
  if (el.id === 'text') {
    pasteText = el.value
    $('#lineCount').textContent = lineCount(pasteText)
  }
  if (el.name === 'start') {
    if (!find(draft.id) && (!draft.status || view.index != null))
      el.form.elements.status.value = el.value <= today() ? '已参加' : '已购票'
    let end = el.form.elements.end
    if (end && (!end.value || end.value < el.value || end.value === draft.start)) end.value = el.value
  }
  if (el.classList.contains('crop')) {
    draft.crop = { x: 50, y: 50, z: 1, ...draft.crop, [el.dataset.k]: +el.value }
    paintCrop()
  }
  if (el.name === 'type') {
    let fest = el.value === '音乐节'
    $('#festival').hidden = !fest
    $('#concert').hidden = fest
    $('#who').textContent = fest ? '音乐节名称' : '艺人'
    el.form.elements.artist.placeholder = fest ? '输入音乐节名称' : '输入艺名或别名'
  }
})
document.addEventListener('change', async (e) => {
  if (e.target.id === 'upload' || e.target.id === 'photos') {
    const f = e.target
    const form = f.form
    if (form.dataset.uploading) return
    form.dataset.uploading = '1'
    const controls = [...form.elements].filter(
      (el) => el.type === 'submit' || el.dataset.a === 'photos' || el.dataset.a === 'photo',
    )
    for (const el of controls) el.disabled = true
    try {
      for (const file of f.files) {
        if (!f.isConnected) break
        await upload(file, f)
      }
    } finally {
      f.value = ''
      delete form.dataset.uploading
      for (const el of controls) el.disabled = false
    }
  }
  if (e.target.id === 'backupFile') {
    const file = e.target.files[0]
    e.target.value = ''
    if (file) await loadBackup(file)
  }
})
document.addEventListener('submit', async (e) => {
  e.preventDefault()
  if (busy || e.target.dataset.uploading) return
  if (e.target.id === 'memoryEditor') await saveMemory(e.target)
  if (e.target.id === 'editor') await saveEdit(e.target)
  if (e.target.id === 'signature') {
    const username = $('#signature input').value.trim()
    if (!username) return toast('请输入用户名')
    db.name = username
    modal.close()
    await save('修改用户名')
    render()
  }
  if (e.target.id === 'labels') await saveLabels(e.target)
  if (e.target.id === 'yearForm') chooseYear(+e.target.elements.y.value)
})
async function chooseYear(y) {
  db.year = y
  filters = {}
  if (await save()) {
    const page = ['home', 'recap', 'calendar', 'me'].includes(view.page) ? view.page : 'home'
    go(page, page === 'recap' ? { rankBy: view.rankBy } : {}, true)
  }
}
function yearSheet() {
  let opts = unique([
    ...db.items.map(yearOf),
    db.year,
    new Date().getFullYear(),
    db.year + 1,
    db.year - 1,
  ]).sort((a, b) => b - a)
  sheet(
    '选择年份',
    '<div class="choices">' +
      opts.map((y) => btn('year:' + y, y, 'pill ' + (y === db.year ? 'on' : ''))).join('') +
      '</div><form id="yearForm"><label>其他年份<input name="y" required type="number" min="1900" max="2199" placeholder="2027"></label><button class="dark">切换年份</button></form>',
  )
}
document.addEventListener('click', async (e) => {
  let el = e.target.closest('[data-a]')
  if (!el || busy || working) return
  let [a, ...args] = el.dataset.a.split(':'),
    v = args.join(':'),
    s = find(v)
  switch (a) {
    case 'close':
      modal.close()
      break
    case 'back':
      back()
      break
    case 'home':
      filters = {}
      go('home')
      break
    case 'grid':
      db.dense = v === '4'
      await save()
      go('home', {}, true)
      break
    case 'all':
      filters = {}
      db.dense = true
      await save()
      go('home')
      break
    case 'search':
      sheet(
        '查找现场',
        '<input id="query" type="search" placeholder="艺人、演出、城市或场馆"><div id="results">' +
          list(db.items) +
          '</div>',
      )
      $('#query').focus()
      break
    case 'filter':
      pending = { ...filters }
      filterSheet()
      break
    case 'pick': {
      let k = args.shift(),
        val = args.join(':')
      pending[k] = pending[k] === val ? '' : val
      filterSheet()
      break
    }
    case 'clear':
    case 'apply':
      filters = a === 'clear' ? {} : pending
      go('home', {}, true)
      break
    case 'detail':
      db.year = yearOf(s)
      go('detail', { id: v })
      break
    case 'switchday':
      go('detail', { id: v }, true)
      break
    case 'years':
      yearSheet()
      break
    case 'year':
      await chooseYear(+v)
      break
    case 'zoom':
      light(src(s))
      break
    case 'artist':
    case 'city':
    case 'next':
    case 'todo':
      go('collection', {
        title: v || (a === 'next' ? '即将到来' : '需要核对'),
        [a]: v || true,
      })
      break
    case 'month':
    case 'calendar':
      go('calendar', { m: +v || month(today()) }, a === 'month')
      break
    case 'months':
      sheet(
        '选择月份',
        '<div class="choices">' +
          Array.from({ length: 12 }, (_, i) => btn('month:' + (i + 1), i + 1 + ' 月', 'pill')).join('') +
          '</div>',
      )
      break
    case 'day': {
      let group = collection({ date: v })
      group.length === 1
        ? go('detail', { id: group[0].id })
        : go('collection', { date: v, title: md(v) })
      break
    }
    case 'rankEntry':
      toggleRankEntry(el, v)
      break
    case 'leader':
    case 'rankBy':
    case 'rankAll':
      updateRanking(a, v)
      break
    case 'add':
    case 'me':
    case 'recap':
    case 'paste':
    case 'copy':
      go(a)
      break
    case 'labels':
      if (view.page === 'share')
        go('labels', { layout: currentLayout(shareList()), ids: shareList().map((s) => s.id) })
      break
    case 'single':
      go('share', { ids: [v] })
      break
    case 'share': {
      if (view.page === 'home' && Object.values(filters).some(Boolean)) {
        const ids = filtered(filters)
          .filter(inTour)
          .map((s) => s.id)
        go('share', { ids })
      } else {
        go('share')
      }
      break
    }
    case 'memory':
      go('memory', { id: v })
      break
    case 'edit':
    case 'manual':
    case 'clone':
      draft =
        a === 'manual'
          ? blank()
          : a === 'clone'
            ? {
                ...s,
                id: uid(),
                gid: null,
                status: '已购票',
                memories: [],
                seat: '',
                rating: 0,
                setlist: '',
                playlist: '',
                note: '',
                url: '',
                venue: '',
                city: '',
                start: '',
                end: '',
              }
            : { ...s }
      if (a === 'clone') {
        delete draft.wallCrop
        delete draft.shareLabels
      }
      go('edit', { id: draft.id })
      break
    case 'photo':
      pickImage(draft)
      break
    case 'upload':
      modal.close()
      $('#upload').click()
      break
    case 'setpic':
      setArt(v)
      modal.close()
      break
    case 'fit':
      draft.crop = { x: 50, y: 50, z: 1, ...draft.crop, fit: !draft.crop?.fit }
      paintCrop()
      $('#cropTools').innerHTML = cropTools()
      $('#cropTools details').open = true
      break
    case 'uncrop':
      delete draft.crop
      paintCrop()
      $('#cropTools').innerHTML = cropTools()
      break
    case 'photos':
      $('#photos').click()
      break
    case 'forget': {
      const record = el.form.record
      record.memories = record.memories.filter((_, i) => i !== +v)
      $('#memories').innerHTML = gallery(record, true)
      break
    }
    case 'media':
      light(artSrc(v))
      break
    case 'saveyear':
      download(storedMedia.get(db.recaps[v]), 'LiveMemo-' + v + '.jpg')
      break
    case 'confirmAddMany':
    case 'saveDay':
    case 'saveGroup':
      modal.close()
      await saveEdit($('#editor'), a)
      break
    case 'delete': {
      const record = find(draft.id)
      if (!record) return
      const days = showDays(record)
      if (days.length > 1)
        sheet('删除连演',
          '<p class="notice">' + esc(record.artist + ' · ' + record.city) + '<br>' +
          esc(dayRange(days)) + '。删除后可在回收站保留 30 天。</p>' +
          btn('remove', '只删除 ' + esc(record.start), 'plain') +
          btn('removeGroup', '删除整组（' + days.length + ' 场）', 'plain red') +
          btn('close', '取消', 'plain'))
      else confirmBox('删除演出', '这场演出将移到回收站，保留 30 天。', 'remove')
      if (days.length > 1) modal.querySelector('[data-a=removeGroup]').ids = days.map((m) => m.id)
      break
    }
    case 'remove':
    case 'removeGroup': {
      const ids = new Set(a === 'removeGroup' ? el.ids : [draft.id])
      const removed = db.items.filter((x) => ids.has(x.id))
      const deleted = Date.now()
      db.trash.unshift(...removed.map((x) => ({ ...x, deleted })))
      db.items = db.items.filter((x) => !ids.has(x.id))
      modal.close()
      if (await save('删除 · ' + draft.artist, removed.length)) go('home', {}, true)
      break
    }
    case 'example':
      if (pasteText.trim()) {
        $('#text').focus()
        return toast('请先清空文字再填入示例')
      }
      pasteText = '潮汐乐队《蓝色时刻》杭州 03.08–09\n8月16日 晴空合唱团「晚风」成都 夜场'
      $('#text').value = pasteText
      $('#lineCount').textContent = lineCount(pasteText)
      break
    case 'parse':
      pasteText = $('#text').value
      review = readList(pasteText)
      if (review.length) go('verify')
      else toast('请先输入演出清单')
      break
    case 'include':
      review[v].skip = !review[v].skip
      view.y = scrollY
      render()
      break
    case 'inspect':
      draft = { ...(review[v].s || review[v].partial) }
      go('edit', { index: +v })
      break
    case 'import': {
      let items = checkReview().map((e) => e.s)
      if (!items.length) break
      db.items.push(...items)
      sort()
      if (!items.some((s) => yearOf(s) === db.year)) db.year = yearOf(items[0])
      if (await save('批量导入 ' + items.length + ' 场', items.length)) {
        toast('已导入 ' + items.length + ' 场演出')
        filters = {}
        pasteText = review
          .filter((e) => !e.s)
          .map((e) => e.line)
          .join('\n')
        if (pasteText) {
          review = review.filter((e) => !e.s)
          go('verify', {}, true)
        } else go('home', {}, true)
      }
      break
    }
    case 'themes':
      themeSheet()
      break
    case 'theme':
      if (Object.hasOwn(themes, v)) {
        modal.close()
        if (v === currentTheme()) break
        db.options.theme = v
        view.y = scrollY
        await save('修改应用主题色')
        render()
      }
      break
    case 'name':
      editSignature()
      break
    case 'reload':
      location.reload()
      break
    case 'backup':
    case 'storage':
    case 'timeline':
    case 'restorePage':
    case 'trash':
    case 'manage':
    case 'album':
      go(a)
      break
    default:
      if (await dataAction(a, v)) break
      if (await offlineAction(a, v)) break
      await shareAction(a, v)
  }
})
let swipe
document.addEventListener(
  'touchstart',
  (e) => {
    swipe = e.touches[0]
  },
  { passive: true },
)
document.addEventListener(
  'touchend',
  (e) => {
    if (view.page !== 'calendar' || modal.open || !swipe || swipe.clientX < 30) return
    let dx = e.changedTouches[0].clientX - swipe.clientX,
      dy = e.changedTouches[0].clientY - swipe.clientY
    if (Math.abs(dx) > 65 && Math.abs(dx) > 2 * Math.abs(dy))
      go('calendar', { m: (((view.m || month(today())) + (dx < 0 ? 0 : 10)) % 12) + 1 }, true)
  },
  { passive: true },
)
