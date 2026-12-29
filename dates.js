'use strict'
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

function hasGaps(members) {
  return members?.length > 1 &&
    Date.parse(members.at(-1).start) - Date.parse(members[0].start) !== (members.length - 1) * 86400000
}

// Collapse only consecutive dates. Never imply that a gap is a show day.
function compactDates(values, includeYear = false) {
  const runs = []
  for (const value of values) {
    const run = runs.at(-1)
    if (run && Date.parse(value) - Date.parse(run.end) === 86400000) run.end = value
    else runs.push({ start: value, end: value })
  }
  const crossYear = values[0]?.slice(0, 4) !== values.at(-1)?.slice(0, 4)
  const separator = LiveMemoI18n.getLocale().startsWith('zh') ? '、' : ', '
  return runs.map(({ start, end }, i) => {
    const first = crossYear ? dateText(start) : includeYear && !i ? start.replaceAll('-', '.') : md(start)
    if (start === end) return first
    const last = start.slice(0, 4) !== end.slice(0, 4) ? dateText(end) :
      month(start) === month(end) ? end.slice(-2) : md(end)
    return first + '–' + last
  }).join(separator)
}

function dateSummary(values) {
  if (values.length < 2) return dateText(values[0])
  return compactDates(values, true) + ' · ' + meCount('me.showCount', values.length)
}

function dateField(s) {
  const values = (view.index != null && s.selectedDates) || (s.start ? dates({ start: s.start, end: s.end || s.start }) : [])
  return `<div class="date-field">
    <label for="pick-start" id="label-start">${LiveMemoI18n.t('dates.title')}</label>
    <input type="hidden" name="end" value="${esc(values.at(-1) || '')}">
    <input type="hidden" name="start" value="${esc(values[0] || '')}">
    <button type="button" class="date-control" id="pick-start" data-a="pickDate"
      aria-haspopup="dialog" aria-labelledby="label-start value-start">
      <span id="value-start">${esc(dateSummary(values))}</span>${ic('CalendarDays', 17)}
    </button></div>`
}

function datePicker(record = null) {
  const form = $('#editor')
  const siblings = record ? showDays(record) : []
  const single = !record && !!find(draft.id)
  const now = today()
  const initial = record?.start || form.elements.start.value || now
  const chosen = new Set(record ? siblings.map(s => s.start) :
    form.selectedDates || (view.index != null && draft.selectedDates) || (form.elements.start.value ?
      dates({ start: form.elements.start.value, end: form.elements.end.value }) : []))
  let individual = !!record || chosen.size > 1
  let anchor = ''
  const months = LiveMemoI18n.t('calendar.monthNames').split('|')
  const weekdays = LiveMemoI18n.t('calendar.weekdays').split('|')
  const option = (v, label) => `<option value="${v}">${label}</option>`
  const years = Array.from({ length: 300 }, (_, i) => option(1900 + i, 1900 + i))
  sheet(LiveMemoI18n.t(record ? 'dates.adjust' : 'dates.title'), `<div class="date-picker">
    ${single ? '' : `<div class="switch seg date-mode">
      <button type="button">${LiveMemoI18n.t('dates.range')}</button>
      <button type="button">${LiveMemoI18n.t('dates.manual')}</button>
    </div>`}
    <div class="date-nav">
      <button type="button" class="icon" aria-label="${LiveMemoI18n.t('calendar.previous')}">${ic('ChevronLeft')}</button>
      <select aria-label="${LiveMemoI18n.t('home.selectYear')}">${years.join('')}</select>
      <select aria-label="${LiveMemoI18n.t('calendar.chooseMonth')}">${months.map((m, i) => option(i + 1, m)).join('')}</select>
      <button type="button" class="icon" aria-label="${LiveMemoI18n.t('calendar.next')}">${ic('ChevronRight')}</button>
    </div>
    <div class="cal" aria-live="polite"></div>
    <div class="date-summary${single ? '' : ' multiple'}">
      <div class="between">
        <b aria-live="polite"></b>
        <div class="flex">
          <button type="button" class="pill" data-reset>${LiveMemoI18n.t('filter.clear')}</button>
          <button type="button" class="pill" data-today>${LiveMemoI18n.t('date.today')}</button>
        </div>
      </div>
      <div class="date-chips"></div>
      <p class="small" role="status"></p>
    </div>
    <button type="button" class="primary" id="applyDates"></button>
  </div>`)
  const picker = $('.date-picker')
  const [year, month] = picker.querySelectorAll('select')
  const [prev, next] = picker.querySelectorAll('.date-nav button')
  const modes = picker.querySelectorAll('.date-mode button')
  const calendar = picker.querySelector('.cal')
  const chips = picker.querySelector('.date-chips')
  const apply = $('#applyDates')
  const formatter = new Intl.DateTimeFormat(LiveMemoI18n.getLocale(), { dateStyle: 'full', timeZone: 'UTC' })
  const ordered = () => [...chosen].sort()
  const span = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 86400000
  function update() {
    const values = ordered()
    const count = values.length
    const limit = count && span(values[0], values.at(-1)) > 365
    modes.forEach((button, i) => {
      button.classList.toggle('on', !!i === individual)
      button.setAttribute('aria-pressed', !!i === individual)
    })
    for (const button of calendar.querySelectorAll('button')) {
      const value = button.dataset.date
      button.setAttribute('aria-pressed', chosen.has(value))
      button.disabled = !chosen.has(value) && (anchor ? span(anchor, value) > 365 :
        individual && count && (span(values[0], value) > 365 || span(values.at(-1), value) > 365))
    }
    picker.querySelector('.date-summary b').textContent = LiveMemoI18n.t('paste.selected', { count })
    const cross = values[0]?.slice(0, 4) !== values.at(-1)?.slice(0, 4)
    chips.innerHTML = single ? '' : values.map(d =>
      `<button type="button" data-remove="${d}" aria-label="${LiveMemoI18n.t('dates.remove', { date: dateText(d) })}">${cross ? dateText(d) : md(d)}${ic('X', 13)}</button>`).join('')
    picker.querySelector('p').textContent = limit ? LiveMemoI18n.t('edit.dateLimit') : single ? '' :
      LiveMemoI18n.t(individual ? 'dates.toggleHint' : anchor ? 'dates.endHint' : 'dates.startHint')
    apply.disabled = !count || limit
    apply.textContent = LiveMemoI18n.t(record ? 'dates.review' : 'common.confirm')
  }
  function draw(y, m) {
    const ym = new Date(Date.UTC(y, m - 1, 1)).toISOString().slice(0, 7)
    year.value = ym.slice(0, 4)
    month.value = String(+ym.slice(5))
    prev.disabled = ym === '1900-01'
    next.disabled = ym === '2199-12'
    const offset = (new Date(ym + '-01').getUTCDay() + 6) % 7
    const length = new Date(Date.UTC(+year.value, +month.value, 0)).getUTCDate()
    let html = weekdays.map(day => `<small>${day}</small>`).join('')
    for (let day = 1; day <= length; day++) {
      const iso = ym + '-' + pad(day)
      html += `<button type="button" data-date="${iso}" aria-label="${formatter.format(new Date(iso))}"
        ${iso === now ? 'aria-current="date"' : ''}
        ${day === 1 ? 'style="grid-column:' + (offset + 1) + '"' : ''}>${day}</button>`
    }
    calendar.innerHTML = html
    update()
  }
  year.onchange = month.onchange = () => draw(+year.value, +month.value)
  prev.onclick = () => draw(+year.value, +month.value - 1)
  next.onclick = () => draw(+year.value, +month.value + 1)
  modes.forEach((button, i) => button.onclick = () => {
    if (!!i === individual) return
    individual = !!i
    anchor = ''
    update()
  })
  function pick(value) {
    if (single) {
      chosen.clear()
      chosen.add(value)
    } else if (individual) {
      if (chosen.has(value)) chosen.delete(value)
      else chosen.add(value)
    } else if (!anchor) {
      chosen.clear()
      chosen.add(value)
      anchor = value
    } else {
      const [start, end] = [anchor, value].sort()
      for (const d of dates({ start, end })) chosen.add(d)
      anchor = ''
      individual = true
    }
    update()
  }
  calendar.onclick = event => {
    const button = event.target.closest('[data-date]')
    if (button && !button.disabled) pick(button.dataset.date)
  }
  chips.onclick = event => {
    const button = event.target.closest('[data-remove]')
    if (!button) return
    chosen.delete(button.dataset.remove)
    anchor = ''
    update()
  }
  picker.querySelector('[data-reset]').onclick = () => {
    chosen.clear()
    anchor = ''
    update()
  }
  picker.querySelector('[data-today]').onclick = () => {
    draw(+now.slice(0, 4), +now.slice(5, 7))
    const button = calendar.querySelector('[aria-current]')
    if (!chosen.has(now) && !button.disabled) pick(now)
  }
  apply.onclick = () => {
    const values = ordered()
    if (record) return reviewDates(record, siblings, values)
    const start = form.elements.start
    // A run in progress needs a separate default for each day unless the user chose a status.
    const status = form.elements.status
    const automatic = status.querySelector('[value=""]')
    const mixed = values[0] <= now && values.at(-1) > now
    if (!mixed) automatic?.remove()
    if (!single && (!draft.status || view.index != null) && !form.dataset.statusSet) {
      if (mixed && !automatic) status.add(new Option(LiveMemoI18n.t('dates.auto'), ''), 0)
      status.value = mixed ? '' : values[0] <= now ? '已参加' : '已购票'
    }
    form.selectedDates = values
    start.value = values[0]
    form.elements.end.value = values.at(-1)
    $('#value-start').textContent = dateSummary(values)
    modal.close()
    $('#pick-start').focus({ preventScroll: true })
  }
  draw(+initial.slice(0, 4), +initial.slice(5, 7))
}

// Existing days keep their ids and all personal data. Only share the event details with new days.
function reviewDates(record, siblings, values) {
  const old = new Set(siblings.map(s => s.start))
  const added = values.filter(d => !old.has(d))
  const removed = siblings.filter(s => !values.includes(s.start))
  if (!added.length && !removed.length) return modal.close()
  const display = (key, list) => list.length ?
    `<h3>${LiveMemoI18n.t(key, { count: list.length })}</h3><p>${list.map(dateText).join(' · ')}</p>` : ''
  sheet(LiveMemoI18n.t('dates.adjust'),
    `<div class="date-changes">${display('dates.add', added)}${display('dates.drop', removed.map(s => s.start))}</div>` +
    (removed.length ? `<p class="notice">${LiveMemoI18n.t('dates.trash')}</p>` : '') +
    `<button type="button" class="primary" id="saveDates">${LiveMemoI18n.t('common.save')}</button>` +
    btn('close', LiveMemoI18n.t('common.cancel'), 'plain'))
  $('#saveDates').onclick = async () => {
    if (busy || working) return
    const gid = record.gid || record.id
    const retained = siblings.filter(s => values.includes(s.start)).map(s => ({ ...s, gid }))
    const { artist, title, short, city, venue, slot, art, crop, tint } = record
    const extra = added.map(start => ({
      ...blank(), gid, artist, title, short, city, venue, slot, art, crop, tint,
      start, end: start, picks: record.picks ? [] : null, status: statusOf({ start }),
    }))
    const proposed = db.items.filter(s => !siblings.includes(s)).concat(retained, extra)
    const conflict = extra.map(s => duplicate(s, proposed)).find(Boolean)
    if (conflict) return sheet(LiveMemoI18n.t('edit.duplicate'), mini(conflict))
    const deleted = Date.now()
    db.trash.unshift(...removed.map(s => ({ ...s, deleted })))
    db.items = proposed
    sort()
    const focus = retained.find(s => s.id === record.id) || retained[0] || extra[0]
    db.year = yearOf(focus)
    if (!(await save('修改 · ' + record.artist, added.length + removed.length))) return
    go('detail', { id: focus.id }, true)
    toast(LiveMemoI18n.t('edit.saved'), true)
  }
}
