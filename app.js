'use strict'
document.querySelector('#opening').textContent = LiveMemoI18n.t('app.open')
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
  Globe: '<circle cx="12" cy="12" r="10"/><ellipse cx="12" cy="12" rx="4.4" ry="10"/><path d="M2 12h20"/>',
  PosterStub:
    '<path d="M2 5h20v4a3 3 0 0 0 0 6v4H2v-4a3 3 0 0 0 0-6ZM15 5v14"/>',
  TextOnly: '<path d="M4 8V4h16v4M12 4v16M8 20h8"/>',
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
  `<header class="top${sticky ? ' save-head' : ''}">${icon('back', 'ChevronLeft', LiveMemoI18n.t('common.back'))}<b>${t}</b><div>${right}</div></header>`
function saveHeader(title, form, label = LiveMemoI18n.t('common.save')) {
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
// Only built-in session labels are translated. Custom slots remain verbatim.
const slotLabel = (slot) => slot === '日场' ? LiveMemoI18n.t('slot.day') :
  slot === '夜场' ? LiveMemoI18n.t('slot.night') : slot
const profileName = (state = db) => state.name === '我' ? LiveMemoI18n.t('me.avatar') : state.name
const dateRange = (s) =>
  md(s.start) +
  (s.end === s.start ? '' : '–' + (month(s.end) === month(s.start) ? s.end.slice(-2) : md(s.end)))
const when = (s) => dateRange(s) + (s.slot ? '（' + slotLabel(s.slot) + '）' : '')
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
  return `<div class="cover" style="background:${s.tint || '#2a3145'}">${s.art ? `<img loading="lazy" ${cropStyle(s)} src="${src(s)}" alt="">` : ic('Tickets', 33)}</div>`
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
  arr.map((s) => mini(s, act ? act + ':' + s.id : undefined)).join('') || '<p class="empty">' + LiveMemoI18n.t('common.emptyShows') + '</p>'
function nav(tab) {
  return (
    '<nav><div>' +
    [
      ['home', 'Tickets', LiveMemoI18n.t("nav.home")],
      ['calendar', 'CalendarDays', LiveMemoI18n.t("nav.calendar")],
      ['add', 'Plus', LiveMemoI18n.t("nav.add")],
      ['recap', 'ChartNoAxesColumn', LiveMemoI18n.t("nav.recap")],
      ['me', 'UserRound', LiveMemoI18n.t("nav.me")],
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
  pendingOrder,
  pendingGrouping,
  draft,
  review = [],
  pasteText = '',
  shareURL = '',
  shareToken = 0
history.scrollRestoration = 'manual'
// start() sets the initial history entry once the collection year is known.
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
function languageSheet() {
  const current = LiveMemoI18n.getLocale()
  sheet(
    LiveMemoI18n.t('settings.language'),
    `<div class="language-list">${Object.entries(LiveMemoI18n.languages)
      .map(([code, name]) =>
        btn(
          'language:' + code,
          name + (code === current ? ic('Check', 18) : ''),
          '',
          `lang="${code}" aria-pressed="${code === current}"`,
        ),
      )
      .join('')}</div>`,
  )
}
function themeSheet() {
  const current = currentTheme()
  sheet(
    LiveMemoI18n.t('theme.title'),
    `<div class="theme-grid">${Object.entries(themes)
      .map(([key, [name, hue, , on]]) =>
        btn(
          'theme:' + key,
          `<i style="background:${hue};color:${on}">${key === current ? ic('Check', 21) : ''}</i>${LiveMemoI18n.t('theme.' + key)}`,
          '',
          `aria-pressed="${key === current}"`,
        ),
      )
      .join('')}</div>
    <p class="notice">${LiveMemoI18n.t('theme.notice')}</p>`,
  )
}
function render() {
  document.title = 'LiveMemo · ' + LiveMemoI18n.t('app.title')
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
    copy: () => topbar(LiveMemoI18n.t('add.copy')) + list(db.items, 'clone'),
    collection: () => view.todo ? reviewCollection() : topbar(view.next ? LiveMemoI18n.t('me.upcoming') : esc(view.title)) + list(collection(view)),
  }[p]()
  app.innerHTML =
    `<main class="${p === 'home' ? 'wide' : p === 'detail' ? 'detail' : ''}">${body}</main>` +
    (full ? nav(p) : '')
  if (p === 'memory' || p === 'edit') toast('')
  if (p === 'memory') setupMemory($('#memoryEditor'))
  if (p === 'edit') attachSuggestions($('#editor'), db.items)
  if (p === 'home') updateIndicator()
  const target = p === 'home' && view.jumpYear && view.y == null && $('#shows-' + view.jumpYear)
  if (target) target.scrollIntoView()
  else window.scrollTo(0, view.y || 0)
  currentYearSection = p === 'home' ? $('.year-section') : null
  currentYearSection?.classList.add('current-year')
  syncHomeYear()
  if (p === 'share' && shareList().length) prepareShare()
  else {
    shareToken++
    if (shareURL) URL.revokeObjectURL(shareURL)
    shareURL = ''
    shareBlob = null
  }
  if (p === 'storage') refreshStorage()
  if (p === 'me') refreshStorage()
  checkReminders()
}
function sheet(t, html) {
  modal.className = ''
  modal.innerHTML = `<header><h2 style="margin:0">${t}</h2>${icon('close', 'X', LiveMemoI18n.t('common.close'))}</header>` + html
  modal.showModal()
}
function editSignature() {
  sheet(
    LiveMemoI18n.t('history.reason.username'),
    `<form id="signature"><input aria-label="${LiveMemoI18n.t('profile.name')}" required maxlength="18" enterkeyhint="done" value="${esc(profileName())}"><p class="notice">${LiveMemoI18n.t('profile.hint')}</p><button class="primary">${LiveMemoI18n.t('profile.save')}</button></form>`,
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
  modal.innerHTML = icon('close', 'X', LiveMemoI18n.t('common.close')) + `<img src="${url}" alt="${LiveMemoI18n.t('common.enlarge')}">`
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
  return db.items.filter(
    (s) =>
      (!f.city || s.city === f.city) &&
      (!f.artist || people(s).includes(f.artist)) &&
      (!f.type || f.type === (s.picks ? '音乐节' : '演唱会')) &&
      (!f.status || f.status === statusOf(s)) &&
      (!f.q || match(s, f.q)),
  )
}
function filterLabel(k, v) {
  const keys = { type: { '演唱会': 'type.concert', '音乐节': 'type.festival' }, status: { '已参加': 'status.attended', '已购票': 'status.ticket', '想去': 'status.wish', '未参加': 'status.missed', '已取消': 'status.cancelled', '已延期': 'status.postponed' } }
  const key = keys[k]?.[v]
  return key ? LiveMemoI18n.t(key) : v
}
function welcome() {
  return `<header><div class="brand"><span class="brand-mark" aria-hidden="true"></span>LiveMemo</div>
    <button class="yearpick" data-a="years" aria-label="${LiveMemoI18n.t('home.selectYear')}"><i>${db.year}</i>${ic('ChevronDown', 16)}</button></header>
    <div class="welcome">
      <section class="stats">
        <small>MY LIVE TOUR　 /　 ${db.year}</small>
        <h1>${LiveMemoI18n.t('welcome.title')}</h1>
        <p>${LiveMemoI18n.t('welcome.intro1')}<br>${LiveMemoI18n.t('welcome.intro2')}</p>
        <div aria-hidden="true" class="waves"></div>
      </section>
      ${btn('manual', ic('Plus') + ' ' + LiveMemoI18n.t('welcome.add'), 'primary')}
      ${row('paste', 'ClipboardPaste', LiveMemoI18n.t('welcome.paste'), LiveMemoI18n.t('welcome.bulk'))}
      ${row('read', 'ArchiveRestore', LiveMemoI18n.t('welcome.restore'), 'ZIP')}
      <p class="notice">${LiveMemoI18n.t('welcome.notice')}</p>
    </div>`
}
const homeOrder = () => db.options.homeOrder === 'asc' ? 'asc' : 'desc'
const homeGrouping = () => db.options.homeGrouping === 'separate' ? 'separate' : 'merged'
const homeCards = (items) => cards(items, homeGrouping())
function home() {
  if (!db.items.length && !db.trash.length && !Object.keys(db.recaps).length) return welcome()
  const tags = Object.entries(filters).filter(([, v]) => v).map(([k, v]) => filterLabel(k, v))
  const groups = new Map()
  for (const show of filtered(filters)) {
    const year = yearOf(show)
    if (!groups.has(year)) groups.set(year, [])
    groups.get(year).push(show)
  }
  // Keep a year explicitly chosen for new entries, even before its first show.
  if (!tags.length && view.jumpYear && !groups.has(view.jumpYear)) groups.set(view.jumpYear, [])
  if (!groups.size) groups.set(db.year, [])
  const ascending = homeOrder() === 'asc'
  const grid = (columns, glyph, key) => {
    const active = db.dense === (columns === 4)
    const label = esc(LiveMemoI18n.t(key))
    return btn('grid:' + columns, ic(glyph, 18), active ? 'on' : '',
      `aria-label="${label}" title="${label}" aria-pressed="${active}"`)
  }
  const filterLabelText = LiveMemoI18n.t('filter.title')
  return `<header class="home-head"><div class="brand"><span class="brand-mark" aria-hidden="true"></span>LiveMemo</div>
    <div class="end">
      <div class="switch" role="group" aria-label="${LiveMemoI18n.t('home.view')}">
        ${grid(2, 'LayoutGrid', 'home.twoColumns')}${grid(4, 'Grid3X3', 'home.compact')}
      </div>
      ${icon('search', 'Search', LiveMemoI18n.t('home.search'))}
      ${btn('filter', ic('SlidersHorizontal', 22), 'icon', `aria-haspopup="dialog" aria-label="${filterLabelText}" title="${filterLabelText}"`)}
    </div></header>
    <div id="reminderLink">${reminderLink(dueTickets(today()))}</div>
    ${tags.length ? `<div class="flex wrap filters">${btn('clear', esc(tags.join(' · ')) + ' ' + ic('X', 16), 'pill on')}</div>` : ''}
    ${[...groups].sort(([a], [b]) => ascending ? a - b : b - a).map(([year, shows]) => homeYear(year, shows, ascending)).join('')}`
}
function homeYear(year, arr, ascending) {
  const shows = homeCards(arr)
  if (!ascending) shows.reverse()
  const artistCount = unique(arr.flatMap(people)).length
  const showsLabel = LiveMemoI18n.t(arr.length === 1 ? 'home.showOne' : 'home.showMany', { count: arr.length })
  const artistsLabel = LiveMemoI18n.t(artistCount === 1 ? 'home.artistOne' : 'home.artistMany', { count: artistCount })
  const makeShare = btn(
    'share',
    ic('Share2', 16) + `<span>${LiveMemoI18n.t('home.share')}</span>`,
    'home-share',
    `aria-label="${esc(LiveMemoI18n.t('home.share'))} · ${year}" ${arr.some(inTour) ? '' : 'disabled'}`,
  )
  return `<section class="year-section" id="shows-${year}" data-year="${year}" aria-label="${year}">
    <div class="hero">
      <button data-a="years" class="yearpick" aria-label="${LiveMemoI18n.t('home.selectYear')} · ${year}"><i class="year">${year}</i>${ic('ChevronDown', 16)}</button>
      <small class="home-counts"><span>${showsLabel}</span> <span>${artistsLabel}</span></small>
      ${makeShare}
    </div>
    <div class="wall ${db.dense ? 'dense' : ''}">${shows.map(homeCard).join('')}</div>
    ${arr.length ? '' : `<p class="empty">${Object.values(filters).some(Boolean) ? LiveMemoI18n.t('home.empty') : LiveMemoI18n.t('recap.empty', { year })}</p>`}
  </section>`
}
function homeCard(s) {
  const name = s.artist
  return btn(
    'detail:' + s.id,
    cover(s) +
      (db.dense
        ? `<small><span class="grid-date">${esc(dateRange(s))}</span>${esc(s.city)}${s.slot ? ' ' + esc(slotLabel(s.slot)) : ''}</small>`
        : `<strong class="clip">${esc(name)}</strong><span class="subtitle clip">${esc(sub(s)) || '&nbsp;'}</span><div class="caption between"><span class="red">${esc(when(s))}</span>${esc(s.city)}</div>${statusOf(s) !== '已参加' ? '<span class="flag">' + esc(filterLabel('status', statusOf(s))) + '</span>' : ''}`),
    'card',
    `aria-label="${esc(name + ' ' + sub(s) + ' ' + when(s) + ' ' + s.city)}"`,
  )
}
// Hand off the primary action when the incoming header occupies most of the sticky row.
// Track the section in the DOM only. Scrolling does not change the saved collection year.
let currentYearSection
function syncHomeYear() {
  if (!currentYearSection) return
  let section = currentYearSection
  const header = section.querySelector('.hero')
  const middle = parseFloat(getComputedStyle(header).top) + header.offsetHeight / 2
  while (section.nextElementSibling?.matches('.year-section') && section.getBoundingClientRect().bottom <= middle)
    section = section.nextElementSibling
  while (section.previousElementSibling?.matches('.year-section') && section.getBoundingClientRect().top > middle)
    section = section.previousElementSibling
  if (section === currentYearSection) return
  currentYearSection.classList.remove('current-year')
  section.classList.add('current-year')
  currentYearSection = section
}
window.addEventListener('scroll', syncHomeYear, { passive: true })
window.addEventListener('resize', syncHomeYear)
function visibleYear() {
  syncHomeYear()
  return currentYearSection ? +currentYearSection.dataset.year : db.year
}
function filterSheet() {
  let groups = {
    type: [LiveMemoI18n.t('filter.type'), ['演唱会', '音乐节']],
    status: [LiveMemoI18n.t('filter.status'), statuses],
    city: [LiveMemoI18n.t('filter.city'), unique(db.items.map((s) => s.city))],
    artist: [LiveMemoI18n.t('filter.artist'), unique(db.items.flatMap(people))],
  }
  const choice = (action, label, value, options) => {
    const buttons = options.map(([option, key]) =>
      btn(action + ':' + option, LiveMemoI18n.t(key), value === option ? 'on' : '', `aria-pressed="${value === option}"`),
    )
    return `<h3 id="home-${action}">${LiveMemoI18n.t(label)}</h3>
      <div class="switch seg" role="group" aria-labelledby="home-${action}">${buttons.join('')}</div>`
  }
  let y = modal.open ? modal.scrollTop : 0
  sheet(
    LiveMemoI18n.t('filter.title'),
    choice('order', 'filter.dateOrder', pendingOrder ?? homeOrder(), [
      ['desc', 'filter.newest'], ['asc', 'filter.oldest'],
    ]) +
    choice('grouping', 'filter.grouping', pendingGrouping ?? homeGrouping(), [
      ['merged', 'filter.mergeRuns'], ['separate', 'filter.separateShows'],
    ]) +
    Object.entries(groups)
      .map(
        ([k, [title, opts]]) =>
          `<h3>${title}</h3><div class="flex wrap filters">${opts.map((v) => btn('pick:' + k + ':' + v, esc(filterLabel(k, v)), 'pill ' + (pending[k] === v ? 'on' : ''))).join('')}</div>`,
      )
      .join('') +
      `<div class="flex controls">${btn('clear', LiveMemoI18n.t('filter.clear'), 'plain')}${btn('apply', LiveMemoI18n.t('filter.apply', { count: filtered(pending).length }), 'primary')}</div>`,
  )
  modal.scrollTop = y
}
function showDays(s) {
  const sameYear = db.items.filter((x) => x.artist === s.artist && yearOf(x) === yearOf(s))
  return cards(sameYear).find((c) => c.members.some((m) => m.id === s.id))?.members || [s]
}
function dayRange(days) {
  return LiveMemoI18n.t('group.range', { start: days[0].start, end: days.at(-1).start, count: days.length })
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
    topbar(s.picks ? LiveMemoI18n.t('detail.festival') : LiveMemoI18n.t('detail.title'), icon('edit:' + s.id, 'Pencil', LiveMemoI18n.t('detail.edit'))) +
    (s.art
      ? btn(
          'zoom:' + s.id,
          `<img src="${src(s)}" alt="${esc(s.artist)}"><span>${LiveMemoI18n.t('detail.viewPoster')}</span>`,
          'poster',
        )
      : '') +
    `<section class="paper"><h1>${esc(s.artist)}</h1><p class="muted">${esc(s.title.startsWith(s.artist + ' ') ? s.title.slice(s.artist.length) : s.title)}</p>${daytab}
 ${btn('city:' + s.city, ic('MapPin', 19) + esc(s.city + '　·　' + (s.venue || LiveMemoI18n.t('detail.venuePending'))), 'row')}
 ${btn('calendar:' + month(d), ic('CalendarDays', 19) + `<span class="grow">${yearOf(s)}.${esc(when(s))}　${LiveMemoI18n.t('detail.weekdays').split('|')[new Date(d).getUTCDay()]}</span><b class="red small">${esc(filterLabel('status', statusOf(s)))}</b>`, 'row')}
 ${s.picks ? '<h2>' + LiveMemoI18n.t('detail.artistsToSee') + '</h2>' + s.picks.map((a) => row('artist:' + a, 'Music2', a)).join('') : others.length > 1 ? row('artist:' + s.artist, 'Tickets', LiveMemoI18n.t('detail.sameArtist', {count: others.length})) : ''}
 ${!s.venue || s.venue.includes('核对') ? row('edit:' + s.id, 'CircleAlert', LiveMemoI18n.t('detail.checkVenue')) : ''}
 ${memorySummary(s)}
 ${s.url ? `<a class="row" href="${esc(s.url)}" target="_blank" rel="noreferrer">${ic('Link2', 18)}${esc(s.label)}</a>` : ''}
 ${inTour(s) ? btn('single:' + s.id, ic('Share2', 18) + LiveMemoI18n.t('detail.share'), 'primary') : ''}
 ${btn('home', ic('LayoutGrid', 18) + LiveMemoI18n.t('detail.back'), 'dark')}</section>`
  )
}
function gallery(s, editing = false) {
  return (
    '<div class="choices">' +
    (s.memories || [])
      .map(
        (k, i) =>
          '<div>' +
          btn('media:' + k, '<img class="thumb" alt="' + LiveMemoI18n.t('photo.alt') + '" src="' + artSrc(k) + '">') +
          (editing ? btn('forget:' + i, LiveMemoI18n.t('photo.remove'), 'red small') : '') +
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

function compactMonth(name) {
  return LiveMemoI18n.getLocale() === 'en' ? name.slice(0, 3) : name
}
function calendar() {
  let m = view.m || month(today()),
    items = yearItems().filter((s) => month(s.start) === m),
    all = days(items)
  const monthName = LiveMemoI18n.t('calendar.monthNames').split('|')[m - 1]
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
    head(LiveMemoI18n.t('calendar.title')) +
    `<section class="panel month"><div class="between"><div class="flex">${btn('months', '<h1>' + compactMonth(monthName) + '</h1>' + ic('ChevronDown', 15), '', `aria-label="${monthName}"`)}<small>${LiveMemoI18n.t(items.length === 1 ? 'calendar.countOne' : 'calendar.count', {count: items.length})}</small></div><div>${icon('month:' + (m === 1 ? 12 : m - 1), 'ChevronLeft', LiveMemoI18n.t('calendar.previous'))}${icon('month:' + (m === 12 ? 1 : m + 1), 'ChevronRight', LiveMemoI18n.t('calendar.next'))}</div></div>
 <div class="cal">${LiveMemoI18n.t('calendar.weekdays').split('|').map((c) => '<small>' + c + '</small>').join('')}${cells}</div><div class="legend"><span class="red">●</span> ${LiveMemoI18n.t('calendar.attended')}　<b>●</b> ${LiveMemoI18n.t('calendar.other')}</div></section><h2>${LiveMemoI18n.t('calendar.thisMonth')}</h2>${items.length ? list(items) : '<p class="notice">' + LiveMemoI18n.t('calendar.empty') + '</p>' + btn('months', LiveMemoI18n.t('calendar.chooseMonth'), 'plain')}`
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
  const lead = tied > 1 ? LiveMemoI18n.t('recap.tied', {count: tied}) : first
  const metrics = [
    [shows.length, LiveMemoI18n.t('recap.shows')],
    [artists.length, LiveMemoI18n.t('recap.artists')],
    [cities.length, LiveMemoI18n.t('recap.cities')],
  ]
  return (
    head(LiveMemoI18n.t('recap.title')) +
    `
    <section class="stats recap-stats">
      <div class="between">
        <small>MY LIVE TOUR　/　${db.year}</small>
        ${shows.some(inTour) ? btn('share', ic('Share2', 15) + LiveMemoI18n.t('recap.share'), 'home-share') : ''}
      </div>
      <div class="metrics">${metrics.map(([n, label]) => `<div><strong>${n}</strong>${label}</div>`).join('')}</div>
      ${first ? row('leader', 'Star', LiveMemoI18n.t('recap.leader', {name: lead}), LiveMemoI18n.t(most === 1 ? 'recap.showCountOne' : 'recap.showCount', {count: most})) : ''}
    </section>` +
    (shows.length
      ? `
    <div class="between section"><h2>${LiveMemoI18n.t('recap.monthly')}</h2>${btn('calendar', LiveMemoI18n.t('recap.viewCalendar') + ic('ChevronRight', 15), 'small')}</div>
    <div class="chart">${months.map((v, i) => btn('calendar:' + (i + 1), `<b>${v || ''}</b><span style="height:${Math.max(2, (96 * v) / max)}px;${v ? '' : 'background:#e4e3e0'}"></span><small>${i + 1}</small>`, v === max ? 'peak' : '', `aria-label="${LiveMemoI18n.t(v === 1 ? 'recap.monthCountOne' : 'recap.monthCount', {month: LiveMemoI18n.t('calendar.monthNames').split('|')[i], count: v})}"`)).join('')}</div>
    ${peaks.length === 1 ? `<p class="notice">${LiveMemoI18n.t(max === 1 ? 'recap.peakOne' : 'recap.peak', {month: LiveMemoI18n.t('calendar.monthNames').split('|')[peaks[0] - 1], count: max})}</p>` : ''}
    <section id="ranking">${ranking(artists, cities)}</section>`
      : `<p class="notice center">${LiveMemoI18n.t('recap.empty', {year: db.year})}</p>${btn('add', LiveMemoI18n.t('welcome.add'), 'plain')}`)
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
      <b>${LiveMemoI18n.t(n === 1 ? 'recap.showCountOne' : 'recap.showCount', {count: n})}</b>${ic('ChevronDown', 16)}`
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
      <h2>${LiveMemoI18n.t('rank.title')}</h2>
      <div class="switch" role="group" aria-label="${LiveMemoI18n.t('rank.mode')}">${segment('artist', LiveMemoI18n.t('rank.artist'))}${segment('city', LiveMemoI18n.t('rank.city'))}</div>
    </div>
    <div id="rankRows">${rows || '<p class="notice">' + LiveMemoI18n.t('rank.empty') + '</p>'}</div>
    ${pairs.length > rankLimit ? btn('rankAll', (view.rankAll ? LiveMemoI18n.t('rank.collapse') : LiveMemoI18n.t(city ? 'rank.expandCities' : 'rank.expandArtists', {count: pairs.length})) + ic('ChevronDown', 16), 'rank-more', `aria-expanded="${!!view.rankAll}" aria-controls="rankRows"`) : ''}`
}

function rankShows(name) {
  const city = view.rankBy === 'city'
  return collection(city ? { city: name } : { artist: name })
    .map((s) =>
      mini(s, 'detail:' + s.id, [when(s), city ? '' : s.city, filterLabel('status', statusOf(s))].filter(Boolean).join(' · ')),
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
function meCount(key, count) { return LiveMemoI18n.t(count === 1 ? key + 'One' : key, { count }) }
function me() {
  const displayName = profileName()
  const count = yearItems().length
  return (
    head(LiveMemoI18n.t('me.title')) +
    `<button type="button" data-a="name" class="flex profile" aria-label="${esc(LiveMemoI18n.t('me.editName', { name: displayName }))}"><span class="avatar">${esc([...displayName][0] || LiveMemoI18n.t('me.avatar'))}</span><span class="grow"><strong>${esc(displayName)}</strong><small>${db.year}　 /　 ${meCount('me.showsCount', count)}</small></span>${ic('Pencil', 19)}</button>
 ${backupHint()}<h2>${LiveMemoI18n.t('me.collection')}</h2>${row('all', 'Grid3X3', LiveMemoI18n.t('me.posters'), meCount('me.imageCount', homeCards(yearItems()).length))}${row('manage', 'Tickets', LiveMemoI18n.t('me.allYears'), meCount('me.showCount', db.items.length))}${row('next', 'CalendarCheck', LiveMemoI18n.t('me.upcoming'), meCount('me.showCount', collection({ next: true }).length))}${row('todo', 'CircleAlert', LiveMemoI18n.t('me.review'), meCount('me.showCount', reviewCount()))}${row('album', 'Images', LiveMemoI18n.t('me.recaps'), meCount('me.imageCount', Object.keys(db.recaps).length))}
 <h2>${LiveMemoI18n.t('me.data')}</h2>${row('backup', 'FileArchive', LiveMemoI18n.t('me.backup'))}${row('storage', 'HardDrive', LiveMemoI18n.t('me.storage'), offlineText())}${row('timeline', 'History', LiveMemoI18n.t('me.history'), meCount('me.recordCount', ledger.history.length))}${row('trash', 'Trash2', LiveMemoI18n.t('me.trash'), meCount('me.showCount', db.trash.length))}
 <h2>${LiveMemoI18n.t('me.app')}</h2>${row('languages', 'Globe', LiveMemoI18n.t('settings.language'), LiveMemoI18n.languages[LiveMemoI18n.getLocale()])}${row('themes', 'Palette', LiveMemoI18n.t('me.theme'), LiveMemoI18n.t('theme.' + currentTheme()))}${row('install', 'Smartphone', LiveMemoI18n.t('me.install'), 'LiveMemo ' + CACHE_ID.replace('lm-offline-', ''))}<p class="notice">${LiveMemoI18n.t('me.notice')}</p>`
  )
}
function manage() {
  return (
    topbar(LiveMemoI18n.t('me.allYears')) +
    unique(db.items.map(yearOf))
      .reverse()
      .map((y) => '<h2>' + y + '</h2>' + list(db.items.filter((s) => yearOf(s) === y)))
      .join('')
  )
}
function album() {
  return (
    topbar(LiveMemoI18n.t('recap.title')) +
    (Object.entries(db.recaps)
      .reverse()
      .map(
        ([y, k]) =>
          '<h2>' +
          y +
          '</h2>' +
          btn('media:' + k, '<img alt="' + LiveMemoI18n.t('album.image') + '" src="' + artSrc(k) + '">', 'shareimg') +
          btn('saveyear:' + y, LiveMemoI18n.t('backup.saveDevice'), 'plain'),
      )
      .join('') || '<p class="notice">' + LiveMemoI18n.t('album.empty') + '</p>')
  )
}
function add() {
  return (
    topbar(LiveMemoI18n.t('add.title')) +
    `<h1 class="section">${LiveMemoI18n.t('add.question')}</h1><p class="notice">${LiveMemoI18n.t('add.hint')}</p>` +
    [
      ['paste', 'ClipboardPaste', LiveMemoI18n.t('add.paste'), LiveMemoI18n.t('add.pasteHint')],
      ['manual', 'Pencil', LiveMemoI18n.t('add.manual'), LiveMemoI18n.t('add.manualHint')],
      ['copy', 'Copy', LiveMemoI18n.t('add.copy'), LiveMemoI18n.t('add.copyHint')],
    ]
      .map(([a, k, t, d]) =>
        btn(
          a,
          `<span>${ic(k, 23)}</span><div class="grow"><h3>${t}</h3><small>${d}</small></div>${ic('ChevronRight', 18)}`,
          'panel action',
        ),
      )
      .join('') +
    '<p class="notice">' + LiveMemoI18n.t('add.year', { year: db.year }) + '</p>'
  )
}

const field = (label, k, v = '', attr = '') =>
  `<label>${label}<input name="${k}" value="${esc(v)}" ${attr}></label>`

// Store ISO dates in the form. The visible field never depends on the device's date control.
function dateText(value) {
  if (!value) return LiveMemoI18n.t('date.placeholder')
  const [year, month, day] = value.split('-')
  switch (LiveMemoI18n.getLocale()) {
    case 'en': return [month, day, year].join('/')
    case 'ko': return [year, month, day].join('. ')
    default: return [year, month, day].join('/')
  }
}
function dateField(key, value, disabled = false) {
  return `<div class="date-field">
    <label for="pick-${key}" id="label-${key}">${LiveMemoI18n.t('edit.' + key)}</label>
    <input type="hidden" name="${key}" value="${esc(value)}">
    <button type="button" class="date-control" id="pick-${key}" data-a="pickDate:${key}"
      aria-haspopup="dialog" aria-labelledby="label-${key} value-${key}" ${disabled ? 'disabled' : ''}>
      <span id="value-${key}">${esc(dateText(value))}</span>${ic('CalendarDays', 17)}
    </button></div>`
}
function datePicker(key) {
  const form = $('#editor')
  const { start, end } = form.elements
  const input = form.elements[key]
  const isEnd = key === 'end'
  const min = isEnd ? start.value : '1900-01-01'
  let max = '2199-12-31'
  if (isEnd) {
    const limit = new Date(Date.parse(min) + 365 * 86400000).toISOString().slice(0, 10)
    if (limit < max) max = limit
  }
  const now = today()
  const initial = input.value || (isEnd ? start.value : now)
  const months = LiveMemoI18n.t('calendar.monthNames').split('|')
  const weekdays = LiveMemoI18n.t('calendar.weekdays').split('|')
  const option = (v, label) => `<option value="${v}">${label}</option>`
  const minMonth = min.slice(0, 7), maxMonth = max.slice(0, 7)
  const first = +min.slice(0, 4), last = +max.slice(0, 4)
  const years = Array.from({ length: last - first + 1 }, (_, i) => option(first + i, first + i))
  sheet(LiveMemoI18n.t('edit.' + key), `<div class="date-picker">
    <div class="date-nav">
      <button type="button" class="icon" aria-label="${LiveMemoI18n.t('calendar.previous')}">${ic('ChevronLeft')}</button>
      <select aria-label="${LiveMemoI18n.t('home.selectYear')}">${years.join('')}</select>
      <select aria-label="${LiveMemoI18n.t('calendar.chooseMonth')}">${months.map((m, i) => option(i + 1, m)).join('')}</select>
      <button type="button" class="icon" aria-label="${LiveMemoI18n.t('calendar.next')}">${ic('ChevronRight')}</button>
    </div>
    <div class="cal" aria-live="polite"></div>
    <div class="between">
      <button type="button" class="pill" data-date="">${LiveMemoI18n.t('filter.clear')}</button>
      <button type="button" class="pill" data-date="${now}" ${now < min || now > max ? 'disabled' : ''}>${LiveMemoI18n.t('date.today')}</button>
    </div></div>`)
  const picker = $('.date-picker')
  const [year, month] = picker.querySelectorAll('select')
  const [prev, next] = picker.querySelectorAll('.date-nav button')
  const calendar = picker.querySelector('.cal')
  const formatter = new Intl.DateTimeFormat(LiveMemoI18n.getLocale(), { dateStyle: 'full', timeZone: 'UTC' })
  function draw(y, m) {
    const date = new Date(Date.UTC(y, m - 1, 1))
    const cursor = date.toISOString().slice(0, 7)
    const ym = cursor < minMonth ? minMonth : cursor > maxMonth ? maxMonth : cursor
    year.value = ym.slice(0, 4)
    month.value = String(+ym.slice(5))
    prev.disabled = ym === minMonth
    next.disabled = ym === maxMonth
    for (const item of month.options) {
      const prefix = year.value + '-' + pad(item.value)
      item.disabled = prefix < minMonth || prefix > maxMonth
    }
    const offset = (new Date(ym + '-01').getUTCDay() + 6) % 7
    const days = new Date(Date.UTC(+year.value, +month.value, 0)).getUTCDate()
    let html = weekdays.map(day => `<small>${day}</small>`).join('')
    for (let day = 1; day <= days; day++) {
      const iso = ym + '-' + pad(day)
      html += `<button type="button" data-date="${iso}" aria-label="${formatter.format(new Date(iso))}"
        aria-pressed="${iso === input.value}" ${iso === now ? 'aria-current="date"' : ''}
        ${day === 1 ? 'style="grid-column:' + (offset + 1) + '"' : ''}
        ${iso < min || iso > max ? 'disabled' : ''}>${day}</button>`
    }
    calendar.innerHTML = html
  }
  year.onchange = month.onchange = () => draw(+year.value, +month.value)
  prev.onclick = () => draw(+year.value, +month.value - 1)
  next.onclick = () => draw(+year.value, +month.value + 1)
  picker.onclick = event => {
    const button = event.target.closest('[data-date]')
    if (!button || button.disabled) return
    const value = button.dataset.date
    if (value !== input.value) {
      input.value = value
      $('#value-' + key).textContent = dateText(value)
      if (!isEnd) {
        if (end) $('#pick-end').disabled = !value
        if (value && !find(draft.id) && (!draft.status || view.index != null))
          form.elements.status.value = value <= now ? '已参加' : '已购票'
      }
    }
    modal.close()
    $('#pick-' + key).focus({ preventScroll: true })
  }
  draw(+initial.slice(0, 4), +initial.slice(5, 7))
}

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
// Keep native constraints and focus behavior, but localize their messages.
document.addEventListener('invalid', (event) => {
  const input = event.target
  if (input.form?.id !== 'editor' || typeof input.setCustomValidity !== 'function') return
  input.setCustomValidity(LiveMemoI18n.t(input.validity.valueMissing ? 'validation.required' : 'validation.invalid'))
}, true)
for (const type of ['input', 'change']) document.addEventListener(type, (event) => {
  const input = event.target
  if (input.form?.id === 'editor' && input.validity?.customError) input.setCustomValidity('')
}, true)
function edit() {
  let s = draft,
    exists = find(s.id),
    festival = !!s.picks
  const source = view.index != null ? review[view.index] : null
  const locationFields =
    field(LiveMemoI18n.t('edit.city'), 'city', s.city, 'required maxlength="40" placeholder="' + esc(LiveMemoI18n.t('edit.cityHint')) + '"') +
    field(LiveMemoI18n.t('edit.venue'), 'venue', s.venue, 'placeholder="' + esc(LiveMemoI18n.t('edit.venueHint')) + '"')
  return (
    saveHeader(
      source ? LiveMemoI18n.t('edit.review') : exists ? LiveMemoI18n.t('edit.edit') : LiveMemoI18n.t('edit.add'),
      'editor',
      source ? LiveMemoI18n.t('edit.confirm') : LiveMemoI18n.t('edit.save'),
    ) +
    `<form id="editor">
 ${source ? `<div class="review-source"><b>${esc(source.issues?.map(key => LiveMemoI18n.t(key)).join(' · ') || LiveMemoI18n.t('edit.original'))}</b>${esc(source.line)}</div>${locationFields}<details><summary>${LiveMemoI18n.t('edit.poster')}</summary>` : ''}
 <div class="flex"><div id="current" style="width:116px">${cover(s)}</div><div class="grow">${btn('photo', ic('ImagePlus', 18) + ' ' + LiveMemoI18n.t('edit.changePoster'), 'pill')}<input hidden style="display:none" type="file" accept="image/*" id="upload"><p class="notice" id="photoInfo">${LiveMemoI18n.t('edit.cropHint')}</p></div></div>
 <div id="cropTools">${cropTools()}</div>${source ? '</details>' : ''}<label>${LiveMemoI18n.t('edit.type')}<select name="type"><option value="演唱会">${LiveMemoI18n.t('type.concert')}</option><option value="音乐节" ${festival ? 'selected' : ''}>${LiveMemoI18n.t('type.festival')}</option></select></label>
 <label><span id="who">${festival ? LiveMemoI18n.t('edit.festivalName') : LiveMemoI18n.t('edit.artist')}</span><input required name="artist" placeholder="${festival ? LiveMemoI18n.t('edit.festivalHint') : LiveMemoI18n.t('edit.artistHint')}" maxlength="100" value="${esc(s.artist)}"></label>
 <div id="concert" ${festival ? 'hidden' : ''}>${field(LiveMemoI18n.t('edit.title'), 'title', s.title, 'maxlength="200"')}${field(LiveMemoI18n.t('edit.short'), 'short', s.short, 'maxlength="70"')}</div>
 <div id="festival" ${festival ? '' : 'hidden'}>${field(LiveMemoI18n.t('edit.picks'), 'picks', s.picks?.join('、'))}</div>
 <div class="pair">${dateField('start', s.start)}${exists ? '' : dateField('end', s.start && s.end > s.start ? s.end : '', !s.start)}</div>
 <div class="pair show-status"><label>${LiveMemoI18n.t('edit.status')}<select name="status">${statuses.map((t) => `<option value="${esc(t)}" ${t === (s.start ? statusOf(s) : '已购票') ? 'selected' : ''}>${esc(filterLabel('status', t))}</option>`).join('')}</select></label><label>${LiveMemoI18n.t('edit.slot')}<input name="slot" value="${esc(slotLabel(s.slot) || '')}" placeholder="${LiveMemoI18n.t('edit.slotHint')}"></label>
 </div>
 ${source ? '' : locationFields}
 <button class="primary">${view.index != null ? LiveMemoI18n.t('edit.confirmRecord') : LiveMemoI18n.t('edit.saveShow')}</button></form>${exists ? btn('delete', LiveMemoI18n.t('edit.delete'), 'plain red') : ''}`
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
    slot: v.slot.trim() === slotLabel(draft.slot) ? draft.slot : v.slot.trim(),
    picks: fest
      ? unique(lineupTokens(v.picks).map(({ query }) => query).filter(Boolean))
      : null,
    status: v.status,
  }
  if (!s.artist || !s.city) return toast(LiveMemoI18n.t('edit.required'))
  if (!s.start) {
    $('#pick-start').focus()
    return toast(LiveMemoI18n.t('date.required'))
  }
  const duration = Date.parse(s.end) - Date.parse(s.start)
  if (duration < 0) {
    $('#pick-end').focus()
    return toast(LiveMemoI18n.t('date.order'))
  }
  if (s.start < '1900-01-01' || s.end > '2199-12-31' ||
      !Number.isFinite(duration) || duration > 365 * 86400000)
    return toast(LiveMemoI18n.t('edit.dateLimit'))
  let parts = separate(s)
  if (!scope && parts.length > 7)
    return confirmBox(LiveMemoI18n.t('edit.confirmAdd'), LiveMemoI18n.t('edit.confirmMany', {count: parts.length}), 'confirmAddMany')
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
        return sheet(LiveMemoI18n.t('group.save'),
          '<p class="notice">' + esc(dayRange(siblings)) + '<br>' + LiveMemoI18n.t('group.hint') + '</p>' +
          btn('saveDay', LiveMemoI18n.t('group.day', { date: esc(existing.start) }), 'plain') +
          btn('saveGroup', LiveMemoI18n.t('group.all'), 'primary') + btn('close', LiveMemoI18n.t('common.cancel'), 'plain'))
      if (scope === 'saveGroup') {
        const patch = Object.fromEntries(changed.map((key) => [key, s[key]]))
        parts = siblings.map((m) => m.id === existing.id ? s : { ...m, ...patch })
      }
    }
  }
  const updates = new Map(parts.map((m) => [m.id, m]))
  const proposed = existing ? db.items.map((m) => updates.get(m.id) || m) : db.items.concat(parts)
  const conflict = parts.map((m) => duplicate(m, proposed)).find(Boolean)
  if (conflict) return sheet(LiveMemoI18n.t('edit.duplicate'), mini(conflict) + btn('close', LiveMemoI18n.t('edit.continue'), 'plain'))
  db.items = proposed
  sort()
  filters = {}
  db.year = yearOf(s)
  if (!(await save((existing ? '修改' : '添加') + ' · ' + s.artist, parts.length))) return
  toast(LiveMemoI18n.t('edit.saved'), true)
  if (existing && view.year === db.year) back()
  else go('detail', { id: s.id }, true)
}
function cropTools() {
  const c = draft.crop || { x: 50, y: 50, z: 1 }
  if (!draft.art) return ''
  return (
    '<details><summary>' + LiveMemoI18n.t('crop.title') + '</summary>' +
    ['x', 'y', 'z']
      .map(
        (k, i) =>
          `<label>${[LiveMemoI18n.t('crop.horizontal'), LiveMemoI18n.t('crop.vertical'), LiveMemoI18n.t('crop.zoom')][i]}<input class="crop" data-k="${k}" type="range" min="${i === 2 ? 1 : 0}" max="${i === 2 ? 3 : 100}" step="${i === 2 ? 0.05 : 1}" value="${c[k]}"></label>`,
      )
      .join('') +
    btn('fit', c.fit ? LiveMemoI18n.t('crop.fill') : LiveMemoI18n.t('crop.full'), 'pill') +
    btn('uncrop', LiveMemoI18n.t('crop.reset'), 'pill') +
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
    return toast(LiveMemoI18n.t('crop.fileLimit'))
  try {
    const bitmap = await createImageBitmap(file)
    bitmap.close()
    return uid()
  } catch {
    toast(LiveMemoI18n.t('crop.readError'))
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
    topbar(LiveMemoI18n.t('paste.title')) +
    `<section class="paste-sheet">
      <div class="between"><b>${LiveMemoI18n.t('paste.line')}</b>${btn('example', LiveMemoI18n.t('paste.example'), 'small')}</div>
      <textarea id="text" rows="9" aria-label="${LiveMemoI18n.t('paste.list')}" spellcheck="false" placeholder="${LiveMemoI18n.t('paste.format')}&#10;&#10;${esc(LiveMemoI18n.t('paste.sample'))}">${esc(pasteText)}</textarea>
      <div class="between paste-meta"><span>${ic('ShieldCheck', 15)} ${LiveMemoI18n.t('paste.local')}</span><span id="lineCount">${lineCount(pasteText)}</span></div>
      ${btn('parse', ic('ClipboardPaste', 19) + LiveMemoI18n.t('paste.read'), 'primary')}
      <ul><li>${LiveMemoI18n.t('paste.dates', { year: db.year })}</li><li>${LiveMemoI18n.t('paste.sessions')}</li><li>${LiveMemoI18n.t('paste.places')}</li></ul>
    </section>`
  )
}
const textLines = (value) => value.split(/\r\n?|\n/).filter((line) => line.trim())
const lineCount = (value) => LiveMemoI18n.t('paste.lines', { count: textLines(value).length })
const issueKeys = {
  '缺日期': 'issue.date',
  '请核对多个日期': 'issue.many',
  '日期有误': 'issue.invalid',
  '城市与场馆不符': 'issue.location',
  '请核对场次': 'issue.slot',
  '请核对艺人和演出名': 'issue.name',
  '缺艺人': 'issue.artist',
  '缺城市': 'issue.city',
  '请核对书名号': 'issue.quotes',
  '请核对字段长度': 'issue.length',
}
function readList(value) {
  const read = concertReader(db.year, db.items)
  return textLines(value).flatMap((line) => {
    const { s, issues } = read(line)
    const data = { ...blank(), ...s }
    if (issues.length) return [{ line, issues: issues.map(issue => issueKeys[issue] || issue), partial: data }]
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
        LiveMemoI18n.t('paste.pending', { count: missing }) + ic('ChevronRight', 14),
        'pending-link',
      )
    : ''
  const list = review
    .map(({ s, dup, skip, issues, partial }, i) => {
      const record = s || partial
      const date = record.start
        ? record.start.replaceAll('-', '.') +
          (record.end && record.end !== record.start ? ' – ' + record.end.replaceAll('-', '.') : '') +
          (record.slot ? ' · ' + slotLabel(record.slot) : '')
        : LiveMemoI18n.t('paste.date')
      const place = [record.city, record.venue].filter(Boolean).join(' · ')
      const info = record.picks ? [LiveMemoI18n.t('type.festival'), ...record.picks].join(' · ') : record.title
      const pending = !s
      const toggle = dup
        ? ic('Copy', 17)
        : pending
          ? ic('CircleAlert', 19)
          : btn(
              'include:' + i,
              ic(skip ? 'Plus' : 'Check', 17),
              'review-check',
              `aria-label="${LiveMemoI18n.t('paste.choose', { count: i + 1 })}" aria-pressed="${!skip}"`,
            )
      const detail = `<span class="grow"><small>${esc(date)}</small><b>${esc(record.artist || LiveMemoI18n.t('paste.artist'))}</b>${info ? '<span>' + esc(info) + '</span>' : ''}<span>${esc(place || LiveMemoI18n.t('paste.city'))}</span>${pending ? '<em>' + esc(issues.map(key => LiveMemoI18n.t(key)).join(' · ')) + ' · ' + LiveMemoI18n.t('paste.complete') + '</em>' : dup ? '<em>' + LiveMemoI18n.t('paste.skip') + '</em>' : ''}</span>${ic('ChevronRight', 16)}`
      return `<div class="review-row ${pending ? 'pending' : dup || skip ? 'muted' : ''}">${toggle}${btn('inspect:' + i, detail, 'review-info')}</div>`
    })
    .join('')
  return (
    topbar(LiveMemoI18n.t('paste.confirm')) +
    `<div class="review-summary"><b>${LiveMemoI18n.t('paste.selected', { count: valid.length })}</b><small>${dups ? LiveMemoI18n.t('paste.dup', { count: dups }) : ''}${missingButton || (!dups ? LiveMemoI18n.t('paste.edit') : '')}</small></div>
    ${missing ? '<p class="review-note">' + LiveMemoI18n.t('paste.note') + '</p>' : ''}
    ${list}<div class="review-footer">${valid.length ? btn('import', LiveMemoI18n.t('paste.import', { count: valid.length }), 'primary') : btn('back', LiveMemoI18n.t('paste.back'), 'plain')}</div>`
  )
}

function confirmBox(t, msg, act) {
  sheet(t, `<p class="notice">${msg}</p>` + btn(act, LiveMemoI18n.t('common.confirm'), 'primary') + btn('close', LiveMemoI18n.t('common.cancel'), 'plain'))
}
function posterActions(action) {
  return `<div class="pair poster-actions">
    ${btn(action, ic('ImagePlus', 18) + LiveMemoI18n.t('poster.pick'), 'primary')}
    <button type="button" class="plain" aria-expanded="false" aria-controls="posterSearch">${ic('Search', 18)}${LiveMemoI18n.t('poster.web')}</button>
  </div>
  <section id="posterSearch" hidden>
    <label>${LiveMemoI18n.t('poster.key')}<input type="search" autocomplete="off" placeholder="${LiveMemoI18n.t('poster.query')}"></label>
    <div class="poster-sites"></div>
    <div class="poster-prompt">
      <div><b>${LiveMemoI18n.t('poster.ai')}</b><button type="button" aria-live="polite"></button></div>
      <p></p>
    </div>
    <p class="notice">${LiveMemoI18n.t('poster.help')}</p>
  </section>`
}
function setupPosterSearch(artist, title) {
  const toggle = modal.querySelector('[aria-controls="posterSearch"]')
  const panel = $('#posterSearch')
  const input = panel.querySelector('input')
  const prompt = panel.querySelector('.poster-prompt p')
  const copy = panel.querySelector('.poster-prompt button')
  const sites = [
    [LiveMemoI18n.t('poster.bing'), 'https://www.bing.com/images/search?q='],
    [LiveMemoI18n.t('poster.google'), 'https://www.google.com/search?udm=2&q='],
    [LiveMemoI18n.t('poster.x'), 'https://x.com/search?f=image&q='],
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
      if (prompt.textContent === text) copy.innerHTML = ic('Check', 16) + LiveMemoI18n.t('poster.copied')
    } catch {
      if (!prompt.isConnected || prompt.textContent !== text) return
      window.getSelection()?.selectAllChildren(prompt)
      copy.textContent = LiveMemoI18n.t('poster.hold')
    }
  }
  const sync = () => {
    const q = input.value.trim()
    copy.disabled = !q
    copy.innerHTML = ic('Copy', 16) + LiveMemoI18n.t('poster.copy')
    prompt.textContent = q
      ? LiveMemoI18n.t('poster.prompt', { q })
      : LiveMemoI18n.t('poster.empty')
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
    LiveMemoI18n.t('edit.changePoster'),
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
  if (el.classList.contains('crop')) {
    draft.crop = { x: 50, y: 50, z: 1, ...draft.crop, [el.dataset.k]: +el.value }
    paintCrop()
  }
  if (el.name === 'type') {
    let fest = el.value === '音乐节'
    $('#festival').hidden = !fest
    $('#concert').hidden = fest
    $('#who').textContent = fest ? LiveMemoI18n.t('edit.festivalName') : LiveMemoI18n.t('edit.artist')
    el.form.elements.artist.placeholder = fest ? LiveMemoI18n.t('edit.festivalHint') : LiveMemoI18n.t('edit.artistHint')
  }
})
document.addEventListener('change', async (e) => {
  if (e.target.matches('[data-ticket]')) return updateTickets([e.target.dataset.ticket], e.target.value)
  if (e.target.matches('.ticket-pick')) syncTicketSelection()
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
    if (!username) return toast(LiveMemoI18n.t('profile.required'))
    if (username === profileName()) return modal.close()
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
  if (view.page !== 'home' || !filtered(filters).some(s => yearOf(s) === y)) filters = {}
  if (await save()) {
    const page = ['home', 'recap', 'calendar', 'me'].includes(view.page) ? view.page : 'home'
    const props = page === 'recap' ? { rankBy: view.rankBy } : {}
    if (page === 'home') props.jumpYear = y
    go(page, props, true)
  }
}
function yearSheet(current = db.year) {
  let opts = unique([
    ...db.items.map(yearOf),
    current,
    new Date().getFullYear(),
    current + 1,
    current - 1,
  ]).sort((a, b) => b - a)
  sheet(
    LiveMemoI18n.t('home.selectYear'),
    '<div class="choices">' +
      opts.map((y) => btn('year:' + y, y, 'pill ' + (y === current ? 'on' : ''))).join('') +
      '</div><form id="yearForm"><label>' + LiveMemoI18n.t('year.other') + '<input name="y" required type="number" min="1900" max="2199" placeholder="2027"></label><button class="dark">' + LiveMemoI18n.t('year.change') + '</button></form>',
  )
}
document.addEventListener('click', async (e) => {
  let el = e.target.closest('[data-a]')
  if (!el || busy || working) return
  let [a, ...args] = el.dataset.a.split(':'),
    v = args.join(':'),
    s = find(v)
  const section = el.closest('.year-section')
  switch (a) {
    case 'close':
      modal.close()
      break
    case 'back':
      back()
      break
    case 'home':
      filters = {}
      go('home', view.page === 'detail' ? { jumpYear: db.year } : {})
      break
    case 'grid':
      if (db.dense === (v === '4')) return
      db.dense = v === '4'
      if (!(await save())) return
      go('home', { jumpYear: view.jumpYear, y: scrollY }, true)
      break
    case 'all':
      filters = {}
      db.dense = true
      await save()
      go('home', { jumpYear: db.year })
      break
    case 'search':
      sheet(
        LiveMemoI18n.t('search.title'),
        '<input id="query" type="search" placeholder="' + LiveMemoI18n.t('search.hint') + '"><div id="results">' +
          list(db.items) +
          '</div>',
      )
      $('#query').focus()
      break
    case 'filter':
      pending = { ...filters }
      pendingOrder = homeOrder()
      pendingGrouping = homeGrouping()
      filterSheet()
      break
    case 'order':
    case 'grouping':
      if (a === 'order') pendingOrder = v
      else pendingGrouping = v
      for (const button of el.parentElement.children) {
        button.classList.toggle('on', button === el)
        button.setAttribute('aria-pressed', button === el)
      }
      break
    case 'pick': {
      let k = args.shift(),
        val = args.join(':')
      pending[k] = pending[k] === val ? '' : val
      filterSheet()
      break
    }
    case 'clear':
      filters = {}
      go('home', {}, true)
      break
    case 'apply':
      if (pendingOrder !== homeOrder() || pendingGrouping !== homeGrouping()) {
        db.options.homeOrder = pendingOrder
        db.options.homeGrouping = pendingGrouping
        if (!(await save())) return
      }
      filters = pending
      go('home', {}, true)
      break
    case 'reminders':
      showReminders()
      break
    case 'todo':
      go('collection', { todo: true, reviewTab: v || (dueTickets(today()).length ? 'status' : 'venue') })
      break
    case 'reviewTab':
      go('collection', { todo: true, reviewTab: v, ticketIds: view.ticketIds }, true)
      break
    case 'pickTickets':
      syncTicketSelection(v)
      break
    case 'batchStatus':
      batchStatusSheet()
      break
    case 'applyStatus':
      await updateTickets(view.ticketIds, $('#ticketStatus').value)
      break
    case 'detail':
      db.year = yearOf(s)
      go('detail', { id: v })
      break
    case 'switchday':
      go('detail', { id: v }, true)
      break
    case 'pickDate':
      datePicker(v)
      break
    case 'years':
      yearSheet(section ? +section.dataset.year : db.year)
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
      go('collection', {
        title: v,
        [a]: v || true,
      })
      break
    case 'month':
    case 'calendar':
      go('calendar', { year: visibleYear(), m: +v || month(today()) }, a === 'month')
      break
    case 'months':
      sheet(
        LiveMemoI18n.t('calendar.chooseMonth'),
        '<div class="choices">' +
          LiveMemoI18n.t('calendar.monthNames').split('|').map((name, i) =>
            btn('month:' + (i + 1), compactMonth(name), 'pill', `aria-label="${name}"`),
          ).join('') +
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
    case 'recap':
    case 'paste':
      go(a, { year: new Date().getFullYear() })
      break
    case 'me':
    case 'copy':
      go(a)
      break
    case 'labels':
      if (view.page === 'share')
        go('labels', { layout: currentLayout(shareList()), ids: shareList().map((s) => s.id), wallGrouping: view.wallGrouping })
      break
    case 'single':
      go('share', { ids: [v] })
      break
    case 'share':
      openYearShare(section ? +section.dataset.year : db.year, section ? filters : {})
      break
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
        sheet(LiveMemoI18n.t('group.delete'),
          '<p class="notice">' + esc(record.artist + ' · ' + record.city) + '<br>' +
          esc(dayRange(days)) + '<br>' + LiveMemoI18n.t('group.trash') + '</p>' +
          btn('remove', LiveMemoI18n.t('group.remove', { date: esc(record.start) }), 'plain') +
          btn('removeGroup', LiveMemoI18n.t('group.removeAll', { count: days.length }), 'plain red') +
          btn('close', LiveMemoI18n.t('common.cancel'), 'plain'))
      else confirmBox(LiveMemoI18n.t('edit.deleteTitle'), LiveMemoI18n.t('edit.deleteNotice'), 'remove')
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
        return toast(LiveMemoI18n.t('paste.clear'))
      }
      pasteText = LiveMemoI18n.t('paste.sample')
      $('#text').value = pasteText
      $('#lineCount').textContent = lineCount(pasteText)
      break
    case 'parse':
      pasteText = $('#text').value
      review = readList(pasteText)
      if (review.length) go('verify')
      else toast(LiveMemoI18n.t('paste.empty'))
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
        toast(LiveMemoI18n.t('paste.done', { count: items.length }))
        filters = {}
        pasteText = review
          .filter((e) => !e.s)
          .map((e) => e.line)
          .join('\n')
        if (pasteText) {
          review = review.filter((e) => !e.s)
          go('verify', {}, true)
        } else go('home', { jumpYear: db.year }, true)
      }
      break
    }
    case 'languages':
      languageSheet()
      break
    case 'language':
      modal.close()
      if (LiveMemoI18n.setLocale(v)) {
        view.y = scrollY
        toast('')
        render()
        $('[data-a="languages"]').focus({ preventScroll: true })
      }
      break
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
