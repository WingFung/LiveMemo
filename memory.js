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
  return `<a class="row playlist" href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${ic('Music2', 19)}<span class="grow">打开现场歌单</span><small>${esc(musicPlatform(url))}</small>${ic('ChevronRight', 16)}</a>`
}
function oldSongs(text) {
  return text
    ? `<details><summary>旧版歌单文字</summary><p class="lines">${esc(text)}</p></details>`
    : ''
}
function memorySummary(s) {
  const { url, text } = playlistData(s)
  const action = 'memory:' + s.id
  if (!s.seat && !s.rating && !s.note && !s.memories?.length && !url && !text)
    return btn(
      action,
      ic('NotebookPen', 21) +
        '<span class="grow"><b>记录现场回忆</b><small>座位、评分、感想、歌单与照片</small></span>' +
        ic('ChevronRight', 17),
      'memory-start',
    )
  return `<section class="memory-summary">
    <div class="between section"><h2>现场回忆</h2>${btn(action, ic('Pencil', 15) + ' 编辑回忆', 'edit-memory')}</div>
    ${s.seat || s.rating ? `<p class="between"><span>${s.seat ? '座位 · ' + esc(s.seat) : ''}</span><span class="red">${'★'.repeat(s.rating || 0)}</span></p>` : ''}
    ${s.note ? '<p class="lines">' + esc(s.note) + '</p>' : ''}
    ${s.memories?.length ? gallery(s) : ''}
    ${url ? playlistLink(url) : ''}${oldSongs(text)}
  </section>`
}
function memoryEditor(s) {
  const { url, text } = playlistData(s)
  return (
    saveHeader('现场回忆', 'memoryEditor') +
    `
  <form id="memoryEditor">
    <div class="mini memory-show">${cover(s)}
      <div class="grow"><b>${esc(s.artist)}</b>
      ${sub(s) ? '<small class="clip">' + esc(sub(s)) + '</small>' : ''}
      <small class="red">${yearOf(s)}.${esc(when(s))} · ${esc(s.city)}</small></div>
    </div>
    ${field('座位', 'seat', s.seat, 'maxlength="100" placeholder="区域、排数或座位号"')}
    <div class="rating" role="group" aria-label="评分">
      <span>评分</span>
      <input type="hidden" name="rating" value="${s.rating || 0}">
      ${[1, 2, 3, 4, 5].map((n) => `<button type="button" aria-label="${n} 星" data-stars="${n}">${ic('Star', 26)}</button>`).join('')}
      <small aria-live="polite"></small>
    </div>
    <label>感想<textarea name="note" rows="4" placeholder="最想记住的一个瞬间…">${esc(s.note)}</textarea></label>
    <label>现场歌单<input type="url" inputmode="url" name="playlist" placeholder="粘贴歌单分享链接" autocapitalize="none" spellcheck="false" value="${esc(url?.href)}" aria-describedby="playlistHint"></label>
    <div id="playlistHint"></div>
    ${oldSongs(text)}
    <div id="memories">${gallery(s, true)}</div>
    <input id="photos" type="file" hidden multiple accept="image/*" style="display:none">
    ${btn('photos', ic('ImagePlus', 18) + '添加照片或票根', 'plain')}
    <button class="primary">保存回忆</button>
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
    form.querySelector('.rating small').textContent = n ? n + ' 星' : '未评分'
  }
  for (const star of stars)
    star.onclick = () => rate(rating.value === star.dataset.stars ? 0 : +star.dataset.stars)
  rate(+rating.value)
  function preview() {
    const url = playlistURL(playlist.value)
    const error = playlist.value && !url ? '请填写以 https:// 或 http:// 开头的完整网址' : ''
    playlist.setCustomValidity(error)
    $('#playlistHint').innerHTML = url
      ? playlistLink(url)
      : error
        ? '<span class="link-error">' + error + '</span>'
        : '从音乐平台复制歌单链接，保存后可从演出详情打开。'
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
  if (v.playlist && !url) return toast('请检查歌单链接')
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
    toast('已保存现场回忆', true)
    back()
  }
}
