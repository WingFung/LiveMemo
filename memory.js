'use strict'

// Keep ordinary web links so the OS can use its own link handling and browser fallback.
function playlistURL(value) {
  if (typeof value !== 'string') return null
  const text = value.trim()
  if (!/^https?:\/\/[^/\s]/i.test(text) || /[\s\\\u0000-\u001f]/.test(text)) return null
  try {
    const url = new URL(text)
    return url.hostname && !url.username && !url.password ? url : null
  } catch {
    return null
  }
}
function playlistFromPaste(text) {
  const matches = text.match(/https?:\/\/[^\s<>"“”「」《》【】（）。，、]+/gi)
  if (matches?.length !== 1) return ''
  const link = matches[0].replace(/[.,;!！；]+$/, '')
  return playlistURL(link) ? link : ''
}
function musicPlatform(url) {
  const providers = [
    ['music.apple.com', 'Apple Music'],
    ['spotify.com', 'Spotify'],
    ['spotify.link', 'Spotify'],
    ['music.youtube.com', 'YouTube Music'],
    ['youtube.com', 'YouTube'],
    ['youtu.be', 'YouTube'],
    ['y.qq.com', 'QQ 音乐'],
    ['music.163.com', '网易云音乐'],
    ['163cn.tv', '网易云音乐'],
  ]
  return (
    providers.find(([host]) => url.hostname === host || url.hostname.endsWith('.' + host))?.[1] ||
    url.hostname
  )
}
// In earlier versions setlist could be either a pasted URL or a handwritten list.
function playlistData(s) {
  const old = playlistURL(s.setlist)
  const url = playlistURL(s.playlist) || old
  return { url, text: old ? '' : s.setlist || '' }
}
function playlistLink(url) {
  return `<a class="row playlist" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${ic('Music2', 19)}<span class="grow">${LiveMemoI18n.t("memory.openPlaylist")}</span><small>${esc(musicPlatform(url))}</small>${ic('ChevronRight', 16)}</a>`
}
function oldSongs(text) {
  return text
    ? `<details><summary>${LiveMemoI18n.t("memory.oldSongs")}</summary><p class="lines">${esc(text)}</p></details>`
    : ''
}
function memorySummary(s) {
  const { url, text } = playlistData(s)
  const action = 'memory:' + s.id
  if (!s.seat && !s.rating && !s.note && !s.memories?.length && !url && !text)
    return btn(
      action,
      ic('NotebookPen', 21) +
        '<span class="grow"><b>' + LiveMemoI18n.t('memory.start') + '</b><small>' + LiveMemoI18n.t('memory.startHint') + '</small></span>' +
        ic('ChevronRight', 17),
      'memory-start',
    )
  return `<section class="memory-summary">
    <div class="between section"><h2>${LiveMemoI18n.t("memory.title")}</h2>${btn(action, ic('Pencil', 15) + ' ' + LiveMemoI18n.t('memory.edit'), 'edit-memory')}</div>
    ${s.seat || s.rating ? `<p class="between"><span>${s.seat ? LiveMemoI18n.t('memory.seat') + ' · ' + esc(s.seat) : ''}</span><span class="red">${'★'.repeat(s.rating || 0)}</span></p>` : ''}
    ${s.note ? '<p class="lines">' + esc(s.note) + '</p>' : ''}
    ${s.memories?.length ? gallery(s) : ''}
    ${url ? playlistLink(url) : ''}${oldSongs(text)}
  </section>`
}
function memoryEditor(s) {
  const { url, text } = playlistData(s)
  return (
    saveHeader(LiveMemoI18n.t('memory.title'), 'memoryEditor', LiveMemoI18n.t('memory.saveShort')) +
    `
  <form id="memoryEditor">
    <div class="mini memory-show">${cover(s)}
      <div class="grow"><b>${esc(s.artist)}</b>
      ${sub(s) ? '<small class="clip">' + esc(sub(s)) + '</small>' : ''}
      <small class="red">${yearOf(s)}.${esc(when(s))} · ${esc(s.city)}</small></div>
    </div>
    ${field(LiveMemoI18n.t('memory.seat'), 'seat', s.seat, 'maxlength="100" placeholder="' + esc(LiveMemoI18n.t('memory.seatPlaceholder')) + '"')}
    <div class="rating" role="group" aria-label="${LiveMemoI18n.t('memory.rating')}">
      <span>${LiveMemoI18n.t("memory.rating")}</span>
      <input type="hidden" name="rating" value="${s.rating || 0}">
      ${[1, 2, 3, 4, 5].map((n) => `<button type="button" aria-label="${LiveMemoI18n.t('memory.star', {count: n})}" data-stars="${n}">${ic('Star', 26)}</button>`).join('')}
      <small aria-live="polite"></small>
    </div>
    <label>${LiveMemoI18n.t("memory.note")}<textarea name="note" rows="4" placeholder="${LiveMemoI18n.t('memory.notePlaceholder')}">${esc(s.note)}</textarea></label>
    <label>${LiveMemoI18n.t("memory.playlist")}<input type="url" inputmode="url" name="playlist" placeholder="${LiveMemoI18n.t('memory.playlistPlaceholder')}" autocapitalize="none" spellcheck="false" value="${esc(url?.href)}" aria-describedby="playlistHint"></label>
    <div id="playlistHint"></div>
    ${oldSongs(text)}
    <div id="memories">${gallery(s, true)}</div>
    <input id="photos" type="file" hidden multiple accept="image/*" style="display:none">
    ${btn('photos', ic('ImagePlus', 18) + ' ' + LiveMemoI18n.t('memory.addPhotos'), 'plain')}
    <button class="primary">${LiveMemoI18n.t("memory.save")}</button>
  </form>`
  )
}
function setupMemory(form) {
  form.record = { ...find(view.id) }
  const { rating, playlist } = form.elements
  const stars = form.querySelectorAll('[data-stars]')
  function rate(n) {
    rating.value = n
    for (const star of stars) {
      star.classList.toggle('lit', +star.dataset.stars <= n)
      star.setAttribute('aria-pressed', +star.dataset.stars === n)
    }
    form.querySelector('.rating small').textContent = n ? LiveMemoI18n.t('memory.star', {count: n}) : LiveMemoI18n.t('memory.unrated')
  }
  for (const star of stars)
    star.onclick = () => rate(rating.value === star.dataset.stars ? 0 : +star.dataset.stars)
  rate(+rating.value)
  function preview() {
    const url = playlistURL(playlist.value)
    const error = playlist.value && !url ? LiveMemoI18n.t('memory.invalidUrl') : ''
    playlist.setCustomValidity(error)
    $('#playlistHint').innerHTML = url
      ? playlistLink(url)
      : error
        ? '<span class="link-error">' + error + '</span>'
        : LiveMemoI18n.t('memory.playlistHint')
  }
  playlist.addEventListener('paste', (e) => {
    const text = e.clipboardData?.getData('text/plain')
    if (!text || playlistURL(text)) return
    const link = playlistFromPaste(text)
    if (!link) return
    e.preventDefault()
    playlist.value = link
    preview()
  })
  playlist.addEventListener('input', preview)
  preview()
}
async function saveMemory(form) {
  const current = find(view.id)
  if (!current || current.id !== form.record.id) return
  const v = Object.fromEntries(new FormData(form))
  const url = playlistURL(v.playlist)
  if (v.playlist && !url) return toast(LiveMemoI18n.t('memory.checkPlaylist'))
  const saved = {
    ...current,
    seat: v.seat.trim(),
    rating: +v.rating,
    note: v.note,
    playlist: url?.href || '',
    setlist: playlistData(current).text,
    memories: form.record.memories || [],
  }
  db.items[db.items.indexOf(current)] = saved
  if (await save('现场回忆 · ' + current.artist)) {
    toast(LiveMemoI18n.t('memory.saved'), true)
    back()
  }
}
