'use strict'
const stamp = (n) => (n ? new Date(n).toLocaleString(LiveMemoI18n.getLocale(), { hour12: false }) : LiveMemoI18n.t('backup.notGenerated'))
const fmtSize = (n) => (n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB')
const download = (blob, name) => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 120000)
}
let incoming = null,
  working = false
function discardIncoming() {
  if (incoming?.urls) for (let url of incoming.urls.values()) URL.revokeObjectURL(url)
  incoming = null
}
function previewConflict(x, i) {
  const ref = x.art
  if (!ref) return ''
  if (!i) return '<img src="' + artSrc(ref, true) + '" alt="">'
  if (!incoming.urls.has(ref)) incoming.urls.set(ref, URL.createObjectURL(incoming.files.get(ref)))
  return '<img src="' + incoming.urls.get(ref) + '" alt="">'
}
function backupHint() {
  const due =
    !ledger.lastExport ||
    ledger.changes >= 5 ||
    (ledger.changes && Date.now() - ledger.lastExport > db.reminder * 86400000)
  return btn(
    'backup',
    ic('FileArchive', 25) +
      `<span class="grow"><b>${due ? LiveMemoI18n.t('backup.recommend') : LiveMemoI18n.t('backup.title')}</b><small>${ledger.lastExport ? LiveMemoI18n.t('backup.changes', {count: ledger.changes}) : LiveMemoI18n.t('backup.localOnly')}</small></span>` +
      ic('ChevronRight', 17),
    'hint',
  )
}

function backupCount(key, count) { return LiveMemoI18n.t(count === 1 ? key + 'One' : key, { count }) }
function backup() {
  const years = unique(db.items.map(yearOf)).length, images = referenced(db).size
  return (
    topbar(LiveMemoI18n.t('backup.title')) +
    `<section class="stats backup"><small>LIVEMEMO　/　ARCHIVE</small><h1>${backupCount('backup.shows', db.items.length)}</h1><p>${backupCount('backup.years', years)} · ${backupCount('backup.files', images)}</p>${btn('pack', ic('FileArchive') + ' ' + LiveMemoI18n.t('backup.create'), 'primary')}</section>
<div class="notice">${LiveMemoI18n.t('backup.lastExport')}　${stamp(ledger.lastExport)}<br>${LiveMemoI18n.t('backup.lastChecked')}　${stamp(ledger.lastChecked)}<br>${backupCount('backup.changes', ledger.changes)} ${LiveMemoI18n.t('backup.warning')}</div>
${row('read', 'ArchiveRestore', LiveMemoI18n.t('backup.read'))}${row('timeline', 'History', LiveMemoI18n.t('backup.history'), backupCount('backup.items', ledger.history.length))}${row('trash', 'Trash2', LiveMemoI18n.t('backup.trash'), backupCount('backup.shows', db.trash.length))}
<h2>${LiveMemoI18n.t('backup.otherExports')}</h2>
${row('book', 'BookOpen', LiveMemoI18n.t('backup.book'), 'HTML')}${row('csv', 'FileText', LiveMemoI18n.t('backup.csv'), 'CSV')}${row('json', 'FileDown', LiveMemoI18n.t('backup.json'), 'JSON')}${row('images', 'Images', LiveMemoI18n.t('backup.images'), 'ZIP')}
${row('interval', 'CalendarDays', LiveMemoI18n.t('backup.reminder'), backupCount('backup.everyDays', db.reminder))}
<p class="notice">${LiveMemoI18n.t('backup.notice')}</p>`
  )
}
// Keep stored history in its original form, even when a locale is loaded.
function historyReason(reason) {
  if (!reason || typeof LiveMemoI18n === 'undefined') return reason
  const actions = {
    添加: 'add', 修改: 'edit', 删除: 'delete', 现场回忆: 'memory',
    修改用户名: 'username', 修改应用主题色: 'theme', 从备份恢复: 'backup',
    回退历史版本: 'rollback', 恢复演出: 'restoreShow', 移出回收站: 'removeShow',
    修改单场分享设置: 'singleShare', 添加演出海报: 'poster', 修改分享风格: 'shareStyle',
    修改分享排版: 'shareLayout', 修改分享设置: 'shareSettings', 编辑海报墙: 'posterWall',
    保存年度回顾: 'recap',
  }
  const alias = /^修改(海报墙|票根|年表)短名称$/.exec(reason)
  if (alias) {
    const layout = { 海报墙: 'wall', 票根: 'tickets', 年表: 'journal' }[alias[1]]
    return LiveMemoI18n.t('alias.history', { name: LiveMemoI18n.t('share.layout.' + layout + '.name') })
  }
  const status = reason.match(/^批量修改 (\d+) 场演出状态$/)
  if (status) return LiveMemoI18n.t('history.reason.status', { count: status[1] })
  const batch = reason.match(/^批量导入 (\d+) 场$/)
  const named = reason.match(/^(添加|修改|删除|现场回忆) · (.*)$/)
  const action = named ? named[1] : reason
  if (!batch && !Object.hasOwn(actions, action)) return reason
  const key = 'history.reason.' + (batch ? 'import' : actions[action])
  const label = LiveMemoI18n.t(key, { name: named?.[2], count: batch?.[1] })
  return label === key ? reason : label
}
function timeline() {
  return (
    topbar(LiveMemoI18n.t('history.title')) +
    '<p class="notice">' + LiveMemoI18n.t('history.notice') + '</p>' +
    (ledger.history
      .map((h, i) =>
        btn(
          'point:' + i,
          ic('History') +
            `<div class="grow">${LiveMemoI18n.t('history.before', {reason: esc(historyReason(h.reason))})}<br><small>${stamp(h.at)} · ${backupCount('backup.shows', h.data.items.length)}</small></div>` +
            ic('ChevronRight', 16),
          'row',
        ),
      )
      .join('') || '<p class="empty">' + LiveMemoI18n.t('history.empty') + '</p>')
  )
}
function trash() {
  return (
    topbar(LiveMemoI18n.t('trash.title')) +
    '<p class="notice">' + LiveMemoI18n.t('trash.notice') + '</p>' +
    (db.trash
      .map((s) =>
        mini(
          s,
          'trashed:' + s.id,
          when(s) +
            ' · ' + backupCount('trash.daysLeft', Math.max(0, Math.ceil(30 - (Date.now() - s.deleted) / 86400000))),
        ),
      )
      .join('') || '<p class="empty">' + LiveMemoI18n.t('trash.empty') + '</p>')
  )
}
function csv() {
  const rows = [
    [
      LiveMemoI18n.t('backup.date'),
      LiveMemoI18n.t('edit.slot'),
      LiveMemoI18n.t('backup.performer'),
      LiveMemoI18n.t('backup.show'),
      LiveMemoI18n.t('edit.city'),
      LiveMemoI18n.t('edit.venue'),
      LiveMemoI18n.t('edit.status'),
      LiveMemoI18n.t('backup.lineup'),
      LiveMemoI18n.t('memory.seat'),
      LiveMemoI18n.t('memory.rating'),
      LiveMemoI18n.t('backup.url'),
      LiveMemoI18n.t('memory.oldSongs'),
      LiveMemoI18n.t('memory.note'),
    ],
    ...db.items.map((s) => [
      s.start,
      slotLabel(s.slot),
      s.artist,
      s.title,
      s.city,
      s.venue,
      filterLabel('status', statusOf(s)),
      s.picks?.join('、'),
      s.seat,
      s.rating,
      playlistData(s).url?.href,
      playlistData(s).text,
      s.note,
    ]),
  ]
  return (
    '\ufeff' +
    rows
      .map((r) =>
        r
          .map(
            (x) =>
              '"' +
              String(x ?? '')
                .replace(/^\s*[=+\-@]/, (v) => "'" + v)
                .replace(/"/g, '""') +
              '"',
          )
          .join(','),
      )
      .join('\r\n')
  )
}
async function blobFor(k) {
  if (storedMedia.has(k)) return storedMedia.get(k)
  throw Error(LiveMemoI18n.t('backup.localMissingMedia'))
}
const encode = (b) =>
  new Promise((ok, no) => {
    const f = new FileReader()
    f.onload = () => ok(f.result)
    f.onerror = no
    f.readAsDataURL(b)
  })
function bookPlaylist(s) {
  const { url, text } = playlistData(s)
  return (
    (url
      ? `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">${LiveMemoI18n.t('memory.playlist')} · ${esc(musicPlatform(url))}</a>`
      : '') + (text ? '<div>' + esc(text) + '</div>' : '')
  )
}
async function book(state) {
  const blobs = {},
    names = unique([
      ...state.items.flatMap((s) => [s.art, ...(s.memories || [])]),
      ...Object.values(state.recaps),
    ]).filter(Boolean)
  for (const k of names) blobs[k] = await encode(await blobFor(k))
  const content = unique(state.items.map(yearOf))
    .reverse()
    .map((y) => {
      const a = state.items.filter((s) => yearOf(s) === y),
        pairs = counts(a)
      return `<h2>${y}　/　${backupCount('backup.shows', a.length)} · ${LiveMemoI18n.t(counts(a, false).length === 1 ? 'home.cityOne' : 'home.cityMany', { count: counts(a, false).length })}</h2><p>${esc(
        pairs
          .slice(0, 3)
          .map(([n, c]) => n + ' × ' + c)
          .join('　'),
      )}</p>
 ${state.recaps[y] ? '<details><summary>' + LiveMemoI18n.t('album.image') + '</summary><img src="' + blobs[state.recaps[y]] + '"></details>' : ''}
 <main>${cards(a)
   .map(
     (s) =>
       `<section>${s.art ? '<img src="' + blobs[s.art] + '">' : ''}<h3>${esc(s.artist)}</h3>${esc(sub(s))}<p>${esc(when(s))} · ${esc(s.city)}</p><details><summary>${LiveMemoI18n.t('detail.title')}</summary>${esc(s.title)}<br>${esc(s.venue)}${s.members.map((x) => `<p>${esc(when(x))}　${esc(filterLabel('status', statusOf(x)))}　${esc(x.seat)} ${'★'.repeat(+x.rating || 0)}</p><div>${esc(x.note)}</div>${bookPlaylist(x)}${(x.memories || []).map((k) => '<img src="' + blobs[k] + '">').join('')}`).join('')}</details></section>`,
   )
   .join('')}</main>`
    })
    .join('')
  return `<!doctype html><html lang="${LiveMemoI18n.getLocale()}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LiveMemo · ${esc(profileName(state))}</title><style>body{margin:5%;font:15px/1.6 system-ui;background:#12141a;color:#fff8ed;overflow-wrap:anywhere}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(42%,220px),1fr));gap:24px 14px}img{width:100%;border-radius:8px}section>img{aspect-ratio:.88;object-fit:cover}summary,p,a{color:#ffb199;cursor:pointer}h3{margin:6px 0}div{white-space:pre-wrap}</style><h1>LiveMemo　/　${esc(profileName(state))}</h1>${content}</html>`
}
async function pack(state, onlyImages) {
  const zip = new JSZip(),
    manifest = { format: 'LiveMemo', version: 1, created: Date.now(), files: [] }
  if (!onlyImages) {
    verifyState(state)
    zip.file('data/collection.json', JSON.stringify(state))
  }
  let total = 0
  for (const k of referenced(state)) {
    const b = await blobFor(k),
      ext = b.type.split('/')[1]
    total += b.size
    if (!onlyImages && total > 295 * 1024 ** 2)
      throw Error(LiveMemoI18n.t('backup.exportSizeLimit'))
    const path = 'media/' + k + '.' + ext
    zip.file(path, await b.arrayBuffer())
    manifest.files.push({ id: k, path, type: b.type, bytes: b.size })
  }
  if (!onlyImages) {
    zip.file('manifest.json', JSON.stringify(manifest, null, 2))
    zip.file('README.txt', 'LiveMemo 1.0 / ' + LiveMemoI18n.t('backup.readme'))
  }
  return zip.generateAsync({ type: 'blob', compression: 'STORE', mimeType: 'application/zip' })
}
const validKey = (k) =>
  typeof k === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(k) && !(k in Object.prototype)
function verifyState(state) {
  const check = (v) => {
    if (!v) throw backupValidationError('backup.invalidData')
  }
  const str = (v) => typeof v === 'string'
  check(
    state &&
      Array.isArray(state.items) &&
      Array.isArray(state.trash) &&
      str(state.name) &&
      Number.isInteger(state.year) &&
      state.year >= 1900 &&
      state.year <= 2199,
  )
  check([1, 7, 14, 30].includes(state.reminder) && typeof state.dense === 'boolean')
  for (const bag of [state.labels, state.covers, state.recaps, state.options])
    check(bag && Object.getPrototypeOf(bag) === Object.prototype && Object.keys(bag).every(validKey))
  check(
    Object.values(state.labels).every(str) && Object.keys(state.recaps).every((y) => /^\d{4}$/.test(y)),
  )
  check(!state.options.title || str(state.options.title))
  const seen = new Set()
  for (const s of [...state.items, ...state.trash]) {
    check(validKey(s.id) && !seen.has(s.id) && (!s.gid || validKey(s.gid)))
    seen.add(s.id)
    check(s.startTime === undefined || s.startTime === '' || (str(s.startTime) && /^([01]\d|2[0-3]):[0-5]\d$/.test(s.startTime)))
    check(s.timezone === undefined || str(s.timezone))
    check(s.venuePlace === undefined || (venueHost.validPlace(s.venuePlace) && str(s.venuePlace.location)))
    check(s.playlist === undefined || s.playlist === '' || !!playlistURL(s.playlist))
    check([s.note, s.setlist, s.seat, s.label].every((v) => v === undefined || str(v)))
    check(
      [s.artist, s.title, s.short, s.venue, s.city, s.start, s.slot, s.art].every(str) &&
        s.artist &&
        s.city &&
        !s.photo,
    )
    check(
      /^(19|20|21)\d\d-\d\d-\d\d$/.test(s.start) &&
        new Date(s.start).toISOString().slice(0, 10) === s.start &&
        s.end === s.start,
    )
    check(
      statuses.includes(s.status) &&
        /^#[a-f0-9]{6}$/i.test(s.tint),
    )
    check(!s.url || (str(s.url) && /^https?:\/\//i.test(s.url)))
    check(s.picks === null || (Array.isArray(s.picks) && s.picks.every(str)))
    check(!s.art || validKey(s.art))
    if (s.shareLabels !== undefined) {
      check(
        s.shareLabels &&
          Object.getPrototypeOf(s.shareLabels) === Object.prototype &&
          Object.entries(s.shareLabels).every(([k, v]) => Object.hasOwn(styles, k) && str(v)),
      )
    }
    if (s.wallCrop !== undefined) {
      const frame = s.wallCrop
      check(
        frame &&
          validKey(frame.ref) &&
          typeof frame.fit === 'boolean' &&
          [frame.x, frame.y].every((n) => Number.isFinite(n) && n >= 0 && n <= 100) &&
          Number.isFinite(frame.z) &&
          frame.z >= 1 &&
          frame.z <= 3,
      )
    }
    check(!s.rating || (Number.isInteger(s.rating) && s.rating >= 0 && s.rating <= 5))
    check(
      !s.crop ||
        ([s.crop.x, s.crop.y, s.crop.z].every(Number.isFinite) && s.crop.z >= 1 && s.crop.z <= 3),
    )
    for (const v of [s.memories, s.gallery])
      check(v === undefined || (Array.isArray(v) && v.every(validKey)))
  }
  check(state.trash.every((s) => Number.isFinite(s.deleted)))
  check([...referenced(state)].every(validKey))
}
function backupValidationError(key) {
  const err = Error(LiveMemoI18n.t(key))
  err.backupValidation = true
  return err
}
async function unpack(file) {
  if (file.size > 300 * 1024 ** 2) throw backupValidationError('backup.sizeLimit')
  const zip = await JSZip.loadAsync(file)
  const entries = Object.values(zip.files)
  if (
    entries.length > 10000 ||
    entries.reduce((n, f) => n + (f._data?.uncompressedSize || 0), 0) > 350 * 1024 ** 2
  )
    throw backupValidationError('backup.tooLarge')
  // Validate archive checksums before decoding metadata and images.
  await JSZip.loadAsync(file, { checkCRC32: true })
  const read = async (p) => JSON.parse(await zip.file(p).async('text'))
  const m = await read('manifest.json')
  if (m.format !== 'LiveMemo' || m.version !== 1 || !Number.isFinite(m.created))
    throw backupValidationError('backup.unsupported')
  const state = await read('data/collection.json')
  verifyState(state)
  const files = new Map()
  for (const f of m.files) {
    if (
      !validKey(f.id) ||
      !/^image\/(jpeg|png|webp|avif|gif)$/.test(f.type) ||
      f.path !== 'media/' + f.id + '.' + f.type.slice(6) ||
      files.has(f.id)
    )
      throw backupValidationError('backup.mediaIndex')
    const blob = new Blob([await zip.file(f.path).async('arraybuffer')], { type: f.type })
    if (blob.size !== f.bytes) throw backupValidationError('backup.mediaSize')
    const img = await createImageBitmap(blob)
    img.close()
    files.set(f.id, blob)
  }
  if ([...referenced(state)].some((k) => !files.has(k))) throw backupValidationError('backup.missingMedia')
  return {
    state,
    files,
    urls: new Map(),
    manifest: m,
    mode: !db.items.length && !db.trash.length && !ledger.history.length ? 'full' : 'merge',
    selected: new Set(state.items.map((s) => s.id)),
    useBackup: new Set(),
  }
}
async function task(title, fn) {
  if (working) return
  working = true
  sheet(title, '<progress></progress><p class="notice">' + LiveMemoI18n.t('backup.keepOpen') + '</p>')
  try {
    await fn()
  } catch (err) {
    console.error(err)
    sheet(
      LiveMemoI18n.t('backup.failed'),
      '<p>' + esc(err.message || LiveMemoI18n.t('backup.retry')) + '</p>' + btn('close', LiveMemoI18n.t('backup.gotIt'), 'dark'),
    )
  } finally {
    working = false
  }
}
async function loadBackup(file) {
  await task(LiveMemoI18n.t('backup.verifying'), async () => {
    try {
      discardIncoming()
      incoming = await unpack(file)
    } catch (e) {
      throw Error(LiveMemoI18n.t('backup.readFailed') + ' ' + (e && e.backupValidation ? e.message : LiveMemoI18n.t('backup.invalidZip')))

    }
    if (await save('', 0, { lastChecked: Date.now() })) go('restorePage')
  })
}
function conflicts() {
  const { state, selected, mode } = incoming
  return state.items
    .filter((s) => mode !== 'select' || selected.has(s.id))
    .map((s) => {
      const current = find(s.id) || duplicate(s)
      const label = state.labels[s.id],
        cover = state.covers[s.id]
      const same =
        current &&
        JSON.stringify(s) === JSON.stringify(current) &&
        db.labels[current.id] === label &&
        db.covers[current.id] === cover
      return { s, current, same }
    })
}
function restorePage() {
  const { state, files, manifest, mode, selected, useBackup } = incoming
  const pairs = conflicts(),
    diff = pairs.filter((p) => p.current && !p.same),
    added = pairs.filter((p) => !p.current).length
  return (
    topbar(LiveMemoI18n.t('restore.title')) +
    `<div class="panel"><b class="red">${ic('CircleCheck', 18)}　${LiveMemoI18n.t('restore.verified')}</b><h2>${esc(profileName(state))} · ${LiveMemoI18n.t(state.items.length === 1 ? 'restore.showOne' : 'restore.shows', { count: state.items.length })}</h2><small>${stamp(manifest.created)} · ${LiveMemoI18n.t(files.size === 1 ? 'restore.imageOne' : 'restore.images', { count: files.size })}</small></div>
 ${venueMaps.fillButton(state)}<div class="switch seg">${['merge', 'select', 'full'].map((m, i) => btn('mode:' + m, ['restore.merge', 'restore.select', 'restore.full'].map(k => LiveMemoI18n.t(k))[i], m === mode ? 'on' : '')).join('')}</div>
 ${
   mode === 'full'
      ? '<p class="notice">' + LiveMemoI18n.t('restore.fullNotice') + '</p>'
     : `<p class="notice">${LiveMemoI18n.t('restore.mergeNotice', { added, same: pairs.length - diff.length - added, conflict: diff.length })}</p>
 ${mode === 'select' ? btn('selectAll', selected.size ? LiveMemoI18n.t('restore.deselectAll') : LiveMemoI18n.t('restore.selectAll'), 'pill') + state.items.map((s) => btn('select:' + s.id, ic(selected.has(s.id) ? 'Check' : 'Plus', 17) + esc(s.start + ' · ' + s.artist + ' ' + slotLabel(s.slot)), 'row')).join('') : ''}
 ${diff.length ? '<h2>' + LiveMemoI18n.t('restore.conflicts') + '</h2>' : ''}
 ${diff.map(({ s, current }) => `<section class="panel"><b>${esc(s.start + ' ' + s.artist)}</b><div class="pair">${[current, s].map((x, i) => btn('resolve:' + i + ':' + s.id, `<b>${i ? LiveMemoI18n.t('restore.useBackup') : LiveMemoI18n.t('restore.keepLocal')}</b>${previewConflict(x, i)}<br><small>${esc([x.title, x.city, x.venue, slotLabel(x.slot), filterLabel('status', x.status), x.note, x.seat, x.setlist, x.rating && LiveMemoI18n.t('restore.stars', { count: x.rating }), x.memories?.length && LiveMemoI18n.t(x.memories.length === 1 ? 'restore.photoOne' : 'restore.photos', { count: x.memories.length })].filter(Boolean).join(' · '))}</small>`, 'version ' + (Number(useBackup.has(s.id)) === i ? 'chosen' : ''))).join('')}</div></section>`).join('')}`
 }
 ${btn('applyRestore', mode === 'full' ? LiveMemoI18n.t('restore.replace') : LiveMemoI18n.t('restore.confirm'), 'primary', mode === 'select' && !selected.size ? 'disabled' : '')}${btn('back', LiveMemoI18n.t('restore.verifyOnly'), 'plain')}`
  )
}
async function doRestore() {
  const { state, files, mode, useBackup } = incoming
  if (mode === 'full') revertTo(state)
  else {
    for (const { s, current, same } of conflicts()) {
      if (same || (current && !useBackup.has(s.id))) continue
      const id = current?.id || s.id
      db.trash = db.trash.filter((t) => t.id !== id)
      if (current) db.items.splice(db.items.indexOf(current), 1)
      db.items.push({ ...s, id })
      for (const k of ['labels', 'covers'])
        if (state[k][s.id]) db[k][id] = state[k][s.id]
        else delete db[k][id]
    }
    sort()
  }
  for (const [k, b] of files) if (!storedMedia.has(k)) storedMedia.set(k, b)
  if (await save('从备份恢复')) {
    discardIncoming()
    filters = {}
    go('home', {}, true)
    toast(LiveMemoI18n.t('restore.done'))
  }
}

async function dataAction(a, v) {
  switch (a) {
    case 'interval':
      sheet(
        LiveMemoI18n.t('backup.interval'),
        [1, 7, 14, 30]
          .map((n) =>
            row('remind:' + n, 'CalendarDays', backupCount('backup.everyDays', n), n === db.reminder ? LiveMemoI18n.t('backup.chosen') : ''),
          )
          .join(''),
      )
      break
    case 'remind':
      db.reminder = +v
      await save()
      modal.close()
      render()
      break
    case 'pack':
    case 'images':
    case 'book':
      await task(LiveMemoI18n.t('backup.generating'), async () => {
        const state = structuredClone(db),
          revision = ledger.revision
        const blob =
          a === 'book'
            ? new Blob([await book(state)], { type: 'text/html;charset=utf-8' })
            : await pack(state, a === 'images')
        const name = 'LiveMemo-' + a + '-' + today() + (a === 'book' ? '.html' : '.zip')
        render()
        sheet(
          LiveMemoI18n.t('backup.fileReady'),
          '<p class="notice">' +
            name +
            '　·　' +
            fmtSize(blob.size) +
            '</p><button class="primary" id="getFile">' + LiveMemoI18n.t('backup.saveDevice') + '</button><p class="notice">' + LiveMemoI18n.t('backup.fileNotice') + '</p>',
        )
        $('#getFile').onclick = async () => {
          download(blob, name)
          if (a === 'pack' && ledger.revision === revision) {
            await save('', 0, { lastExport: Date.now(), changes: 0 })
            render()
          }
          $('#getFile').textContent = LiveMemoI18n.t('backup.saveAgain')
        }
      })
      break
    case 'csv':
      download(new Blob([csv()], { type: 'text/csv;charset=utf-8' }), 'LiveMemo.csv')
      break
    case 'json':
      download(new Blob([JSON.stringify(db, null, 2)], { type: 'application/json' }), 'LiveMemo.json')
      break
    case 'read':
      $('#backupFile').click()
      break
    case 'mode':
      incoming.mode = v
      render()
      break
    case 'resolve': {
      const [choice, id] = v.split(':')
      incoming.useBackup[choice === '1' ? 'add' : 'delete'](id)
      view.y = scrollY
      render()
      break
    }
    case 'select':
      incoming.selected[incoming.selected.has(v) ? 'delete' : 'add'](v)
      view.y = scrollY
      render()
      break
    case 'selectAll':
      incoming.selected = new Set(incoming.selected.size ? [] : incoming.state.items.map((s) => s.id))
      render()
      break
    case 'fillPlaces':
      confirmBox(venueMaps.t('fill'),venueMaps.t('explain',{n:venueMaps.patches(incoming.state.items).size}),'applyPlaces')
      break
    case 'applyPlaces':
      await venueMaps.fill()
      break
    case 'applyRestore':
      confirmBox(
        LiveMemoI18n.t('restore.confirm'),
        incoming.mode === 'full' ? LiveMemoI18n.t('restore.confirmFull') : LiveMemoI18n.t('restore.confirmMerge'),
        'doRestore',
      )
      break
    case 'doRestore':
      await doRestore()
      break
    case 'point':
      confirmBox(
        LiveMemoI18n.t('history.restoreTitle'),
        LiveMemoI18n.t('history.restoreNotice', { time: stamp(ledger.history[v].at) }),
        'rollback:' + v,
      )
      break
    case 'rollback':
      revertTo(ledger.history[v].data)
      if (await save('回退历史版本')) {
        go('home', {}, true)
        toast(LiveMemoI18n.t('history.restored'))
      }
      break
    case 'trashed':
      sheet(
        LiveMemoI18n.t('trash.deleted'),
        btn('undo:' + v, LiveMemoI18n.t('trash.restore'), 'dark') + btn('purge:' + v, LiveMemoI18n.t('trash.remove'), 'plain red'),
      )
      break
    case 'purge':
      confirmBox(LiveMemoI18n.t('trash.remove'), LiveMemoI18n.t('trash.removeNotice'), 'forgetRecord:' + v)
      break
    case 'forgetRecord':
    case 'undo': {
      const s = db.trash.find((s) => s.id === v)
      if (a === 'undo') {
        if (duplicate(s) || find(v)) return sheet(LiveMemoI18n.t('trash.duplicate'), btn('close', LiveMemoI18n.t('trash.keep'), 'dark'))
        delete s.deleted
        db.items.push(s)
        sort()
      }
      db.trash = db.trash.filter((t) => t.id !== v)
      if (a !== 'undo') {
        delete db.covers[v]
        delete db.labels[v]
      }
      modal.close()
      if (await save(a === 'undo' ? '恢复演出' : '移出回收站')) render()
      break
    }
    default:
      return false
  }
  return true
}
