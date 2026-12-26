'use strict'

// Prepare this once per editor, including private names only from this device.
function concertSuggestions(items) {
  const { key, rows, artistOf, cities, venueAt } = concertIndex(items)
  const resolve = (map, value) => map.get(key(value)) || value.trim()
  const cityOf = (value) => resolve(cities, value)
  const used = { artist: new Set(), city: new Set(), venue: new Set() }
  for (const s of items) {
    for (const name of s.picks || [s.artist]) if (name) used.artist.add(artistOf(name))
    if (s.city) used.city.add(cityOf(s.city))
    if (s.venue) used.venue.add(venueAt(cityOf(s.city || ''), s.venue))
  }
  const catalog = {}
  for (const [kind, entries] of Object.entries(rows)) {
    const records = new Map()
    for (const row of entries) {
      const city = kind === 'venue' ? row[0] : ''
      const [name, ...aliases] = city ? row.slice(1) : row
      const id = JSON.stringify([city, name])
      if (records.has(id)) continue
      const terms = [name, ...aliases].map(key)
      records.set(id, { name, city, aliases, terms, prior: used[kind].has(name) })
    }
    catalog[kind] = [...records.values()]
  }
  function search(kind, value, location = '') {
    const q = key(value),
      current = cityOf(location)
    if (!q && !(kind === 'venue' && current)) return []
    const hits = []
    const preferred = kind === 'artist' && artistOf(value)
    for (const { name, city, aliases, terms, prior } of catalog[kind]) {
      const local = !!city && city === current
      if (!q && !local) continue
      let rank = 3,
        alias = ''
      for (const [i, term] of terms.entries()) {
        const score = term === q ? 0 : term.startsWith(q) ? 1 : term.includes(q) ? 2 : 3
        if (score < rank) {
          rank = score
          alias = i ? aliases[i - 1] : ''
        }
      }
      if (rank < 3) {
        const score = rank * 4 + (local || name === preferred ? 0 : 2) + (prior ? 0 : 1)
        hits.push({ name, city, alias, score })
      }
    }
    return hits.sort((a, b) => a.score - b.score).slice(0, q ? 8 : 20)
  }
  return { search, cityOf }
}

// Complete only the artist under the caret in a festival lineup.
function artistToken(value, caret) {
  return lineupTokens(value).find(({ end }) => end >= caret)
}

function attachSuggestions(form, items) {
  const { search, cityOf } = concertSuggestions(items)
  const fields = form.elements,
    city = fields.city
  const hint = document.createElement('small')
  hint.className = 'city-hint'
  hint.setAttribute('role', 'status')
  city.before(hint)
  fields.venue.addEventListener('input', () => {
    hint.textContent = ''
  })
  let autoCity = false
  function manualCity() {
    hint.textContent = ''
    autoCity = false
  }
  city.addEventListener('input', manualCity)
  function setVenue(option) {
    const fill = () => {
      fields.venue.value = option.name
      autoCity = autoCity || !city.value.trim() || cityOf(city.value) !== option.city
      city.value = option.city
      hint.textContent = autoCity ? LiveMemoI18n.t('suggest.auto') : ''
    }
    if (!autoCity && city.value.trim() && cityOf(city.value) !== option.city) {
      sheet(
        LiveMemoI18n.t('suggest.change'),
        '<p class="notice">' +
          esc(LiveMemoI18n.t('suggest.place', { venue: option.name, city: option.city, current: city.value.trim() })) +
          '</p><button type="button" class="primary" id="useVenue">' +
          esc(LiveMemoI18n.t('suggest.use', { city: option.city })) +
          '</button>' +
          btn('close', LiveMemoI18n.t('suggest.back'), 'plain'),
      )
      modal.querySelector('#useVenue').onclick = () => {
        modal.close()
        fill()
      }
    } else fill()
  }
  for (const name of ['artist', 'picks', 'city', 'venue']) {
    const input = fields[name],
      multi = name === 'picks'
    const kind = multi ? 'artist' : name
    const list = document.createElement('div')
    list.className = 'suggestions'
    list.hidden = true
    list.id = 'options-' + name
    list.setAttribute('role', 'listbox')
    list.setAttribute('aria-label', LiveMemoI18n.t('suggest.' + kind))
    const label = input.closest('label')
    const wrap = document.createElement('div')
    wrap.className = 'completion'
    label.replaceWith(wrap)
    wrap.append(label, list)
    input.autocomplete = 'off'
    input.spellcheck = false
    input.setAttribute('role', 'combobox')
    input.setAttribute('aria-autocomplete', 'list')
    input.setAttribute('aria-controls', list.id)
    input.setAttribute('aria-expanded', 'false')
    let options = [],
      active = -1,
      token
    const viewport = window.visualViewport
    function position() {
      const rect = input.getBoundingClientRect()
      const top = viewport?.offsetTop || 0
      const headerBottom = document.querySelector('.save-head')?.getBoundingClientRect().bottom || 0
      const above = rect.top - Math.max(top, headerBottom) - 12
      const below = top + (viewport?.height || innerHeight) - rect.bottom - 12
      const up = below < Math.min(208, list.scrollHeight) && above > below
      list.classList.toggle('above', up)
      list.style.maxHeight = Math.max(60, Math.min(246, up ? above : below)) + 'px'
    }
    function close() {
      list.hidden = true
      input.setAttribute('aria-expanded', 'false')
      input.removeAttribute('aria-activedescendant')
      viewport?.removeEventListener('resize', position)
      viewport?.removeEventListener('scroll', position)
      active = -1
    }
    function show() {
      if (document.activeElement !== input || (name === 'artist' && fields.type.value === '音乐节'))
        return close()
      token = multi ? artistToken(input.value, input.selectionStart) : null
      options = search(kind, token?.query ?? input.value, city.value)
      if (!options.length) return close()
      active = -1
      input.removeAttribute('aria-activedescendant')
      list.innerHTML = options
        .map(
          ({ name, city, alias }, i) =>
            '<div role="option" aria-selected="false" id="' +
            list.id +
            '-' +
            i +
            '" data-option="' +
            i +
            '">' +
            ic(kind === 'artist' ? 'Music2' : 'MapPin', 17) +
            '<span>' +
            esc(name) +
            '</span>' +
            (city || alias ? '<small>' + esc(city || alias) + '</small>' : '') +
            '</div>',
        )
        .join('')
      list.hidden = false
      list.scrollTop = 0
      input.setAttribute('aria-expanded', 'true')
      position()
      viewport?.addEventListener('resize', position)
      viewport?.addEventListener('scroll', position)
    }
    function choose(i) {
      const option = options[i]
      close()
      if (multi) input.setRangeText(option.name, token.start, token.end, 'end')
      else {
        input.blur()
        if (kind === 'venue') setVenue(option)
        else {
          input.value = option.name
          if (kind === 'city') manualCity()
        }
      }
    }
    list.addEventListener('mousedown', (e) => e.preventDefault())
    list.addEventListener('click', (e) => {
      const row = e.target.closest('[data-option]')
      if (row) choose(+row.dataset.option)
    })
    input.addEventListener('focus', show)
    input.addEventListener('click', show)
    input.addEventListener('blur', close)
    input.addEventListener('input', (e) => (e.isComposing ? close() : show()))
    input.addEventListener('compositionend', show)
    input.addEventListener('keydown', (e) => {
      if (e.isComposing || e.keyCode === 229) return
      if (e.key === 'Escape' && !list.hidden) {
        e.preventDefault()
        close()
      }
      if (e.key === 'Enter' && active >= 0) {
        e.preventDefault()
        choose(active)
      }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      if (list.hidden) show()
      if (list.hidden) return
      e.preventDefault()
      if (active >= 0) list.children[active].setAttribute('aria-selected', 'false')
      active =
        active < 0
          ? e.key === 'ArrowDown'
            ? 0
            : options.length - 1
          : (active + (e.key === 'ArrowDown' ? 1 : -1) + options.length) % options.length
      const row = list.children[active]
      row.setAttribute('aria-selected', 'true')
      input.setAttribute('aria-activedescendant', row.id)
      row.scrollIntoView({ block: 'nearest' })
    })
  }
}
