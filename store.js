'use strict'
const uid = () =>
  'u-' +
  Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('')
const today = () => {
  const d = new Date()
  return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
const statuses = ['已参加', '已购票', '想去', '未参加', '已取消', '已延期']
const statusOf = (s) => s.status || (s.start <= today() ? '已参加' : '已购票')
const inTour = (s) => ['已参加', '已购票'].includes(statusOf(s))
const festivalDay = (s) => s.picks !== null
const yearOf = (s) => Number(s.start.slice(0, 4))
const byDate = (a, b) =>
  a.start.localeCompare(b.start) ||
  ['', '日场', '夜场'].indexOf(a.slot) - ['', '日场', '夜场'].indexOf(b.slot)
function separate(s) {
  const ds = dates(s)
  if (ds.length > 366 || !ds.length) throw Error(LiveMemoI18n.t('app.dates'))
  return ds.map((start, i) => ({
    ...s,
    id: i ? s.id + '_' + i : s.id,
    gid: s.gid || s.id,
    start,
    end: start,
    status: statusOf({ ...s, start }),
  }))
}
function cards(items, grouping = 'merged') {
  if (grouping === 'separate') return [...items].sort(byDate).map(s => ({ ...s, members: [s] }))
  const groups = [],
    last = new Map()
  for (const s of [...items].sort(byDate)) {
    const k = JSON.stringify([
      s.title || s.picks ? null : s.gid || s.id,
      s.city,
      s.artist,
      s.title,
      s.venue,
      s.slot,
      yearOf(s),
    ])
    const prev = last.get(k)
    if (prev && Date.parse(s.start) - Date.parse(prev.end) === 86400000) {
      prev.end = s.start
      prev.members.push(s)
    } else {
      const card = { ...s, members: [s] }
      groups.push(card)
      last.set(k, card)
    }
  }
  return groups
}
const yearItems = () => db.items.filter((s) => yearOf(s) === db.year)
function baseState() {
  return {
    items: [],
    name: '我',
    year: new Date().getFullYear(),
    labels: {},
    covers: {},
    trash: [],
    dense: false,
    recaps: {},
    options: {},
    reminder: 7,
  }
}
let db,
  connection,
  ledger,
  busy = false,
  storedMedia = new Map(),
  mediaURLs = new Map(),
  savedIDs = new Set()
function mediaURL(key) {
  if (!storedMedia.has(key)) return ''
  if (!mediaURLs.has(key)) mediaURLs.set(key, URL.createObjectURL(storedMedia.get(key)))
  return mediaURLs.get(key)
}
function referenced(state) {
  let refs = new Set([...Object.values(state.covers), ...Object.values(state.recaps)])
  const sticker = state.options?.typography?.journal?.stickerId
  if (sticker) refs.add(sticker)
  for (const s of [...state.items, ...state.trash]) {
    if (s.art) refs.add(s.art)
    for (let k of [...(s.gallery || []), ...(s.memories || [])]) refs.add(k)
  }
  return refs
}
function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('LiveMemo', 1)
    req.onupgradeneeded = () => {
      req.result.createObjectStore('collection')
      req.result.createObjectStore('media')
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
const readRequest = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
async function start() {
  try {
    connection = await openDB()
    const tr = connection.transaction(['collection', 'media'])
    const [state, keys, files] = await Promise.all([
      readRequest(tr.objectStore('collection').get('main')),
      readRequest(tr.objectStore('media').getAllKeys()),
      readRequest(tr.objectStore('media').getAll()),
    ])
    keys.forEach((k, i) => storedMedia.set(k, files[i]))
    savedIDs = new Set(keys)
    ledger = state || { revision: 0, history: [], changes: 0, lastExport: 0, lastChecked: 0 }
    db = state ? structuredClone(state.current) : baseState()
    db.trash = db.trash.filter((s) => Date.now() - s.deleted < 30 * 86400000)
    if (!state || db.trash.length !== state.current.trash.length) await persist(ledger)
    db = structuredClone(ledger.current)
    view.year = db.year
    history.replaceState(view, '')
    render()
    initOffline()
    initReminders()
  } catch (error) {
    console.error(error)
    app.innerHTML =
      '<main><h1>' + LiveMemoI18n.t('app.error') + '</h1><p class="notice">' + LiveMemoI18n.t('app.storage') + '</p>' +
      btn('reload', LiveMemoI18n.t('app.retry'), 'dark') +
      '</main>'
  }
}
async function persist(next) {
  const record = { ...next, revision: ledger.revision + 1, current: structuredClone(db) }
  const keep = referenced(db)
  for (const h of record.history) for (const k of referenced(h.data)) keep.add(k)
  const ids = new Set([...keep].filter((k) => storedMedia.has(k)))
  await new Promise((resolve, reject) => {
    let stale = false
    const tx = connection.transaction(['collection', 'media'], 'readwrite'),
      root = tx.objectStore('collection'),
      media = tx.objectStore('media')
    const check = root.get('main')
    check.onsuccess = () => {
      if ((check.result?.revision || 0) !== ledger.revision) {
        stale = true
        tx.abort()
        return
      }
      for (const k of ids) if (!savedIDs.has(k)) media.put(storedMedia.get(k), k)
      for (const k of savedIDs) if (!ids.has(k)) media.delete(k)
      root.put(record, 'main')
    }
    tx.oncomplete = resolve
    tx.onabort = () =>
      reject(Error(stale ? LiveMemoI18n.t('app.stale') : LiveMemoI18n.t('app.full')))
  })
  ledger = record
  savedIDs = ids
  for (let k of storedMedia.keys())
    if (!keep.has(k)) {
      if (mediaURLs.has(k)) URL.revokeObjectURL(mediaURLs.get(k))
      mediaURLs.delete(k)
      storedMedia.delete(k)
    }
}
async function save(reason = '', amount = 1, meta = {}) {
  if (busy) return false
  busy = true
  const next = { ...ledger, ...meta }
  if (reason) {
    next.history = [{ at: Date.now(), reason, data: ledger.current }, ...ledger.history].slice(0, 30)
    next.changes += amount
  }
  try {
    await persist(next)
    return true
  } catch (e) {
    db = structuredClone(ledger.current)
    modal.close()
    toast(e.message)
    return false
  } finally {
    busy = false
  }
}
function revertTo(state) {
  db = structuredClone(state)
  db.trash = db.trash.filter((s) => Date.now() - s.deleted < 30 * 86400000)
  filters = {}
}
document.addEventListener('DOMContentLoaded', start)
