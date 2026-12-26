'use strict'
const stamp = (n) => (n ? new Date(n).toLocaleString('zh-CN', { hour12: false }) : '尚未生成')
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
      `<span class="grow"><b>${due ? '建议备份收藏' : '备份与恢复'}</b><small>${ledger.lastExport ? '上次导出后有 ' + ledger.changes + ' 项变更' : '尚未生成独立备份，当前仅存于本机'}</small></span>` +
      ic('ChevronRight', 17),
    'hint',
  )
}
function backup() {
  return (
    topbar('备份与恢复') +
    `<section class="stats backup"><small>LIVEMEMO　 /　 ARCHIVE</small><h1>${db.items.length} 场演出</h1><p>${unique(db.items.map(yearOf)).length} 个年份　·　${referenced(db).size} 个图片文件</p>${btn('pack', ic('FileArchive') + ' 生成完整备份', 'primary')}</section>
 <div class="notice">最近生成　${stamp(ledger.lastExport)}<br>最近校验文件　${stamp(ledger.lastChecked)}<br>${ledger.changes} 项更改尚未导出。请将 ZIP 另存到「文件」或云盘，文件包含私人照片与票根，未加密。</div>
 ${row('read', 'ArchiveRestore', '从 ZIP 校验与恢复')}${row('timeline', 'History', '历史版本', ledger.history.length + ' 个')}${row('trash', 'Trash2', '回收站', db.trash.length + ' 场')}
 <h2>另存一份</h2>
 ${row('book', 'BookOpen', '离线收藏册', 'HTML')}${row('csv', 'FileText', '导出演出清单', 'CSV')}${row('json', 'FileDown', '导出结构化数据', 'JSON')}${row('images', 'Images', '海报、照片与回顾', 'ZIP')}
 ${row('interval', 'CalendarDays', '有变更时提醒', '每 ' + db.reminder + ' 天')}
 <p class="notice">完整备份包含全部年份、回收站、已保存的回顾、图片和偏好。历史恢复点只保留在本机。JSON 和 CSV 仅供查阅。</p>`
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
    topbar('历史版本') +
    '<p class="notice">保留最近 30 次修改之前的收藏，可恢复整份记录。恢复前也会自动创建恢复点。</p>' +
    (ledger.history
      .map((h, i) =>
        btn(
          'point:' + i,
          ic('History') +
            `<div class="grow">${esc(historyReason(h.reason))} 前<br><small>${stamp(h.at)} · ${h.data.items.length} 场</small></div>` +
            ic('ChevronRight', 16),
          'row',
        ),
      )
      .join('') || '<p class="empty">还没有修改记录</p>')
  )
}
function trash() {
  return (
    topbar('回收站') +
    '<p class="notice">移除后保留 30 天。历史版本和已导出的备份中仍可能留有副本。</p>' +
    (db.trash
      .map((s) =>
        mini(
          s,
          'trashed:' + s.id,
          when(s) +
            ' · 还有 ' +
            Math.max(0, Math.ceil(30 - (Date.now() - s.deleted) / 86400000)) +
            ' 天',
        ),
      )
      .join('') || '<p class="empty">没有已删除的演出</p>')
  )
}
function csv() {
  const rows = [
    [
      '日期',
      '场次',
      '艺人或音乐节',
      '演出',
      '城市',
      '场馆',
      '状态',
      '音乐节艺人',
      '座位',
      '评分',
      '歌单链接',
      '旧版歌单文字',
      '感想',
    ],
    ...db.items.map((s) => [
      s.start,
      s.slot,
      s.artist,
      s.title,
      s.city,
      s.venue,
      statusOf(s),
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
  throw Error('本机缺少图片，请检查完整备份')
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
      ? `<a href="${esc(url.href)}" target="_blank" rel="noopener noreferrer">现场歌单 · ${esc(musicPlatform(url))}</a>`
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
      return `<h2>${y}　/　${a.length} 场演出 · ${counts(a, false).length} 座城市</h2><p>${esc(
        pairs
          .slice(0, 3)
          .map(([n, c]) => n + ' × ' + c)
          .join('　'),
      )}</p>
 ${state.recaps[y] ? '<details><summary>年度分享图</summary><img src="' + blobs[state.recaps[y]] + '"></details>' : ''}
 <main>${cards(a)
   .map(
     (s) =>
       `<section>${s.art ? '<img src="' + blobs[s.art] + '">' : ''}<h3>${esc(s.artist)}</h3>${esc(sub(s))}<p>${esc(when(s))} · ${esc(s.city)}</p><details><summary>演出详情</summary>${esc(s.title)}<br>${esc(s.venue)}${s.members.map((x) => `<p>${esc(when(x))}　${statusOf(x)}　${esc(x.seat)} ${'★'.repeat(+x.rating || 0)}</p><div>${esc(x.note)}</div>${bookPlaylist(x)}${(x.memories || []).map((k) => '<img src="' + blobs[k] + '">').join('')}`).join('')}</details></section>`,
   )
   .join('')}</main>`
    })
    .join('')
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>LiveMemo · ${esc(state.name)}</title><style>body{margin:5%;font:15px/1.6 system-ui;background:#12141a;color:#fff8ed;overflow-wrap:anywhere}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(42%,220px),1fr));gap:24px 14px}img{width:100%;border-radius:8px}section>img{aspect-ratio:.88;object-fit:cover}summary,p,a{color:#ffb199;cursor:pointer}h3{margin:6px 0}div{white-space:pre-wrap}</style><h1>LiveMemo　/　${esc(state.name)}</h1>${content}</html>`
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
      throw Error('媒体超过单个备份上限，请先单独导出照片，再精简收藏。')
    const path = 'media/' + k + '.' + ext
    zip.file(path, await b.arrayBuffer())
    manifest.files.push({ id: k, path, type: b.type, bytes: b.size })
  }
  if (!onlyImages) {
    zip.file('manifest.json', JSON.stringify(manifest, null, 2))
    zip.file('README.txt', 'LiveMemo 1.0 / 请保留完整 ZIP，在「我的 → 备份与恢复」中选择此文件。')
  }
  return zip.generateAsync({ type: 'blob', compression: 'STORE', mimeType: 'application/zip' })
}
const validKey = (k) =>
  typeof k === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(k) && !(k in Object.prototype)
function verifyState(state) {
  const check = (v) => {
    if (!v) throw Error('备份数据有缺失或格式异常')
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
async function unpack(file) {
  if (file.size > 300 * 1024 ** 2) throw Error('备份超过当前单次恢复上限 300 MB')
  const zip = await JSZip.loadAsync(file)
  const entries = Object.values(zip.files)
  if (
    entries.length > 10000 ||
    entries.reduce((n, f) => n + (f._data?.uncompressedSize || 0), 0) > 350 * 1024 ** 2
  )
    throw Error('备份过大，无法在此设备恢复')
  // Validate archive checksums before decoding metadata and images.
  await JSZip.loadAsync(file, { checkCRC32: true })
  const read = async (p) => JSON.parse(await zip.file(p).async('text'))
  const m = await read('manifest.json')
  if (m.format !== 'LiveMemo' || m.version !== 1 || !Number.isFinite(m.created))
    throw Error('暂不支持此备份版本')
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
      throw Error('图片目录异常')
    const blob = new Blob([await zip.file(f.path).async('arraybuffer')], { type: f.type })
    if (blob.size !== f.bytes) throw Error('图片大小不匹配')
    const img = await createImageBitmap(blob)
    img.close()
    files.set(f.id, blob)
  }
  if ([...referenced(state)].some((k) => !files.has(k))) throw Error('缺少图片，已停止恢复')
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
  sheet(title, '<progress></progress><p class="notice">请保持此页面打开。</p>')
  try {
    await fn()
  } catch (err) {
    console.error(err)
    sheet(
      '未能完成操作',
      '<p>' + esc(err.message || '请检查文件后重试') + '</p>' + btn('close', '知道了', 'dark'),
    )
  } finally {
    working = false
  }
}
async function loadBackup(file) {
  await task('正在校验备份', async () => {
    try {
      discardIncoming()
      incoming = await unpack(file)
    } catch (e) {
      throw Error(
        '无法读取这份备份，当前收藏未改变。' +
          (/[\u4e00-\u9fff]/.test(e.message) ? e.message : '请使用完整的 LiveMemo ZIP 文件。'),
      )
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
    topbar('恢复备份') +
    `<div class="panel"><b class="red">${ic('CircleCheck', 18)}　完整性校验通过</b><h2>${esc(state.name)} · ${state.items.length} 场</h2><small>${stamp(manifest.created)}　·　${files.size} 个图片文件</small></div>
 <div class="switch seg">${['merge', 'select', 'full'].map((m, i) => btn('mode:' + m, ['合并', '选择场次', '完整替换'][i], m === mode ? 'on' : '')).join('')}</div>
 ${
   mode === 'full'
     ? '<p class="notice">将替换当前收藏、回收站与偏好设置。操作前会自动保留本机恢复点。</p>'
     : `<p class="notice">新增 ${added} 场，重复 ${pairs.length - diff.length - added} 场，冲突 ${diff.length} 场。保留本机偏好和已存回顾。</p>
 ${mode === 'select' ? btn('selectAll', selected.size ? '全部取消' : '全选', 'pill') + state.items.map((s) => btn('select:' + s.id, ic(selected.has(s.id) ? 'Check' : 'Plus', 17) + esc(s.start + ' · ' + s.artist + ' ' + s.slot), 'row')).join('') : ''}
 ${diff.length ? '<h2>选择冲突版本</h2>' : ''}
 ${diff.map(({ s, current }) => `<section class="panel"><b>${esc(s.start + ' ' + s.artist)}</b><div class="pair">${[current, s].map((x, i) => btn('resolve:' + i + ':' + s.id, `<b>${i ? '使用备份' : '保留本机'}</b>${previewConflict(x, i)}<br><small>${esc([x.title, x.city, x.venue, x.slot, x.status, x.note, x.seat, x.setlist, x.rating && x.rating + ' 星', x.memories?.length && x.memories.length + ' 张照片'].filter(Boolean).join(' · '))}</small>`, 'version ' + (Number(useBackup.has(s.id)) === i ? 'chosen' : ''))).join('')}</div></section>`).join('')}`
 }
 ${btn('applyRestore', mode === 'full' ? '替换为备份内容' : '确认恢复', 'primary', mode === 'select' && !selected.size ? 'disabled' : '')}${btn('back', '仅校验，不恢复', 'plain')}`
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
    toast('恢复完成，已保留操作前的版本')
  }
}

async function dataAction(a, v) {
  switch (a) {
    case 'interval':
      sheet(
        '提醒频率',
        [1, 7, 14, 30]
          .map((n) =>
            row('remind:' + n, 'CalendarDays', '每 ' + n + ' 天', n === db.reminder ? '已选' : ''),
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
      await task('正在生成文件', async () => {
        const state = structuredClone(db),
          revision = ledger.revision
        const blob =
          a === 'book'
            ? new Blob([await book(state)], { type: 'text/html;charset=utf-8' })
            : await pack(state, a === 'images')
        const name = 'LiveMemo-' + a + '-' + today() + (a === 'book' ? '.html' : '.zip')
        render()
        sheet(
          '文件已生成',
          '<p class="notice">' +
            name +
            '　·　' +
            fmtSize(blob.size) +
            '</p><button class="primary" id="getFile">保存到设备</button><p class="notice">完整备份可再次选择文件进行校验。请妥善保管含有行程和照片的文件。</p>',
        )
        $('#getFile').onclick = async () => {
          download(blob, name)
          if (a === 'pack' && ledger.revision === revision) {
            await save('', 0, { lastExport: Date.now(), changes: 0 })
            render()
          }
          $('#getFile').textContent = '再次保存'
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
    case 'applyRestore':
      confirmBox(
        '确认恢复',
        incoming.mode === 'full' ? '将用备份替换本机全部收藏。' : '将按照你的选择合并演出。',
        'doRestore',
      )
      break
    case 'doRestore':
      await doRestore()
      break
    case 'point':
      confirmBox(
        '恢复此版本',
        '将恢复到 ' + stamp(ledger.history[v].at) + ' 操作前的收藏。',
        'rollback:' + v,
      )
      break
    case 'rollback':
      revertTo(ledger.history[v].data)
      if (await save('回退历史版本')) {
        go('home', {}, true)
        toast('历史版本已恢复')
      }
      break
    case 'trashed':
      sheet(
        '已删除的演出',
        btn('undo:' + v, '恢复演出', 'dark') + btn('purge:' + v, '从回收站移除', 'plain red'),
      )
      break
    case 'purge':
      confirmBox('从回收站移除', '移除后仅可从历史版本或备份中找回。', 'forgetRecord:' + v)
      break
    case 'forgetRecord':
    case 'undo': {
      const s = db.trash.find((s) => s.id === v)
      if (a === 'undo') {
        if (duplicate(s) || find(v)) return sheet('已有相同记录', btn('close', '保留在回收站', 'dark'))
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
