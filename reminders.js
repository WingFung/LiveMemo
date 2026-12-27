'use strict'

// Work with individual dates across the whole collection, including other years.
function dueTickets(day) {
  return db.items.filter(s => s.start <= day && statusOf(s) === '已购票')
}

function ticketOrder(a, b) {
  return b.start.localeCompare(a.start) || byDate(a, b)
}

function ticketOptions() {
  return statuses.filter(v => v !== '已购票').map(v =>
    `<option value="${v}">${esc(filterLabel('status', v))}</option>`).join('')
}

function reminderLink(tickets) {
  if (!tickets.length) return ''
  return btn('reminders', ic('Stub', 20) +
    `<b class="grow">${LiveMemoI18n.t('tickets.title')}</b><b>${tickets.length}</b>` +
    ic('ChevronRight', 17), 'reminder-link')
}

function reminderTicket(s) {
  const weekday = LiveMemoI18n.t('detail.weekdays').split('|')[new Date(s.start).getUTCDay()]
  const subtitle = s.picks ? s.picks.join(' / ') : s.title || s.short
  const poster = src(s)
  const art = poster
    ? `<span class="cover"><img loading="lazy" ${cropStyle(s)} src="${poster}" alt=""></span>`
    : '<span class="waves" aria-hidden="true"></span>'
  const info = (key, value) => `<span class="flex">${ic(key, 17)}<span>${esc(value)}</span></span>`
  const change = LiveMemoI18n.t('tickets.change')
  return `<article class="reminder-ticket">
    ${btn('detail:' + s.id, `<span class="ticket-top">${art}
      <span class="grow"><small>${ic('Stub', 16)} ${LiveMemoI18n.t('status.ticket')}</small>
      <strong>${esc(s.artist)}</strong>${esc(subtitle)}</span>${ic('ChevronRight', 18)}</span>
      <span class="ticket-info">
        ${info('CalendarDays', [dateText(s.start), weekday, slotLabel(s.slot)].filter(Boolean).join(' · '))}
        ${info('MapPin', [s.city, s.venue].filter(Boolean).join(' · '))}
        ${s.seat ? info('Tickets', LiveMemoI18n.t('memory.seat') + ' · ' + s.seat) : ''}
      </span>`, 'ticket-detail')}
    <div class="ticket-actions">
      ${btn('detail:' + s.id, LiveMemoI18n.t('detail.title'), 'plain')}
      <div><select data-ticket="${esc(s.id)}" aria-label="${esc(change + ' · ' + s.artist + ' · ' + when(s))}">
        <option disabled selected value="">${change}</option>
        ${ticketOptions()}
      </select>${ic('ChevronDown', 16)}</div>
    </div>
  </article>`
}

// Keep only the current day's acknowledgements on this device, outside backup history.
const seenTicketKey = 'livememo.seenTickets'
let seenTickets = new Set()
let reminderPending = false

function showReminders(automatic = false) {
  const day = today()
  const tickets = dueTickets(day)
  if (automatic) {
    const link = $('#reminderLink')
    if (link) link.innerHTML = reminderLink(tickets)
  }
  if (!tickets.length) {
    if (modal.open && modal.classList.contains('reminder-dialog')) modal.close()
    return
  }
  const keys = tickets.map(s => day + '/' + s.start + '/' + s.id)
  if (automatic && keys.every(key => seenTickets.has(key))) return

  const first = tickets.sort(ticketOrder)[0]
  const isToday = first.start === day
  const title = LiveMemoI18n.t(isToday ? 'tickets.today' : 'tickets.title')
  const more = tickets.length > 1 ? btn('todo:status',
    ic('Tickets', 18) + `<b class="grow">${LiveMemoI18n.t('tickets.all', { count: tickets.length })}</b>` +
    LiveMemoI18n.t('tickets.batch') + ic('ChevronRight', 16), 'ticket-more') : ''
  modal.className = 'reminder-dialog'
  modal.setAttribute('aria-labelledby', 'reminderTitle')
  modal.innerHTML = `<header><h2 id="reminderTitle" tabindex="-1" autofocus>${title}</h2>
    ${icon('close', 'X', LiveMemoI18n.t('common.close'))}</header>
    ${isToday ? '' : `<h3>${LiveMemoI18n.t('tickets.past')}</h3>`}
    ${reminderTicket(first)}${more}`
  if (!modal.open || automatic) modal.scrollTop = 0
  if (!modal.open) {
    modal.showModal()
    modal.addEventListener('close', () => modal.removeAttribute('aria-labelledby'), { once: true })
  }
  seenTickets = new Set([...seenTickets].filter(key => key.startsWith(day + '/')))
  for (const key of keys) seenTickets.add(key)
  try {
    localStorage.setItem(seenTicketKey, JSON.stringify([...seenTickets]))
  } catch { /* The session still remembers these tickets. */ }
}

function checkReminders() {
  if (!reminderPending || document.hidden || busy || working) return
  if (modal.open && !modal.classList.contains('reminder-dialog')) return
  // Wait until the user has left any drafts, imports or poster editors.
  if (!['home', 'calendar', 'recap', 'me', 'detail', 'collection'].includes(view.page)) return
  reminderPending = false
  if (view.page === 'me') {
    const count = app.querySelector('[data-a=todo] small')
    if (count) count.textContent = meCount('me.showCount', reviewCount())
  }
  // Keep counts and the current selection up to date across midnight.
  if (view.todo && $('#reviewTabs')?.dataset.day !== today()) {
    view.y = scrollY
    render()
  }
  if (view.todo && view.reviewTab === 'status') return
  showReminders(true)
}

function initReminders() {
  try {
    const saved = JSON.parse(localStorage.getItem(seenTicketKey))
    if (Array.isArray(saved)) seenTickets = new Set(saved.filter(key => typeof key === 'string'))
  } catch { /* Use the in-memory set if local storage is unavailable. */ }
  const onOpen = () => {
    if (document.hidden) return
    reminderPending = true
    checkReminders()
  }
  document.addEventListener('visibilitychange', onOpen)
  window.addEventListener('pageshow', onOpen)
  modal.addEventListener('close', checkReminders)
  onOpen()
}

// Keep the existing venue review scoped to the selected year. A show can need both checks.
function reviewCount() {
  return new Set([...collection({ todo: true }), ...dueTickets(today())]).size
}

function reviewCollection() {
  const day = today()
  const tickets = dueTickets(day).sort(ticketOrder)
  const venues = collection({ todo: true })
  const tab = (key, label, count) => {
    const active = view.reviewTab === key
    return btn('reviewTab:' + key, `${label} · ${count}`, active ? 'on' : '', `aria-pressed="${active}"`)
  }
  const tabs = `<div id="reviewTabs" data-day="${day}" class="switch seg">
    ${tab('status', LiveMemoI18n.t('tickets.status'), tickets.length)}
    ${tab('venue', LiveMemoI18n.t('tickets.venue'), venues.length)}
  </div>`
  return topbar(LiveMemoI18n.t('me.review')) + tabs +
    (view.reviewTab === 'venue' ? `<h2>${db.year}</h2>` + list(venues) : ticketList(tickets, day))
}

function ticketList(tickets, day) {
  const selected = new Set(view.ticketIds)
  view.ticketIds = tickets.filter(s => selected.has(s.id)).map(s => s.id)
  if (!tickets.length) return `<p class="empty" id="ticketReview">${LiveMemoI18n.t('tickets.empty')}</p>`
  const current = tickets.filter(s => s.start === day)
  const past = tickets.slice(current.length)
  const group = (label, shows) => shows.length ? `<h3>${label} · ${shows.length}</h3>` +
    shows.map(s => {
      const info = [dateText(s.start), slotLabel(s.slot), s.city].filter(Boolean).join(' · ')
      return `<div class="ticket-row"><label>
        <input type="checkbox" class="ticket-pick" value="${esc(s.id)}" data-date="${s.start}"
          aria-label="${esc(s.artist + ' · ' + info)}" ${selected.has(s.id) ? 'checked' : ''}>
        </label>${mini(s, 'detail:' + s.id, info)}</div>`
    }).join('') : ''
  return `<section id="ticketReview" data-day="${day}">
    <div class="flex wrap ticket-tools">
      ${btn('pickTickets:all', LiveMemoI18n.t('restore.selectAll'), 'pill')}
      ${current.length && past.length ? btn('pickTickets:past', LiveMemoI18n.t('tickets.pastOnly'), 'pill') : ''}
      ${btn('pickTickets:clear', LiveMemoI18n.t('share.clearSelection'), 'pill')}
    </div>
    ${group(LiveMemoI18n.t('tickets.today'), current)}
    ${group(LiveMemoI18n.t('tickets.previous'), past)}
    <div class="review-footer between">
      <b aria-live="polite">${LiveMemoI18n.t('paste.selected', { count: view.ticketIds.length })}</b>
      ${btn('batchStatus', LiveMemoI18n.t('tickets.change'), 'primary', view.ticketIds.length ? '' : 'disabled')}
    </div>
  </section>`
}

function syncTicketSelection(mode) {
  const section = $('#ticketReview')
  const inputs = [...section.querySelectorAll('.ticket-pick')]
  if (mode) {
    for (const input of inputs)
      input.checked = mode === 'all' || (mode === 'past' && input.dataset.date < section.dataset.day)
  }
  view.ticketIds = inputs.filter(input => input.checked).map(input => input.value)
  section.querySelector('.review-footer b').textContent = LiveMemoI18n.t('paste.selected', { count: view.ticketIds.length })
  section.querySelector('[data-a=batchStatus]').disabled = !view.ticketIds.length
}

function batchStatusSheet() {
  const count = view.ticketIds.length
  sheet(LiveMemoI18n.t('tickets.change'),
    `<label>${LiveMemoI18n.t('paste.selected', { count })}<select id="ticketStatus">${ticketOptions()}</select></label>` +
    btn('applyStatus', LiveMemoI18n.t('common.confirm'), 'primary') +
    btn('close', LiveMemoI18n.t('common.cancel'), 'plain'))
}

async function updateTickets(ids, status) {
  if (busy || working || !ids.length || !statuses.includes(status) || status === '已购票') return
  const selected = new Set(ids)
  const shows = dueTickets(today()).filter(s => selected.has(s.id))
  if (shows.length !== selected.size) {
    modal.close()
    render()
    return
  }
  for (const s of shows) s.status = status
  const reason = shows.length === 1 ? '修改 · ' + shows[0].artist : '批量修改 ' + shows.length + ' 场演出状态'
  if (!(await save(reason, shows.length))) return
  modal.close()
  view.y = scrollY
  render()
  toast(LiveMemoI18n.t('edit.saved'), true)
}
