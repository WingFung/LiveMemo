'use strict'
const eligible = window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window
let reg,
  installPrompt,
  upgrading = false,
  readyOffline = false,
  offlineError = ''
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone
const offlineText = () =>
  !eligible ? LiveMemoI18n.t('offline.needsHttps') : readyOffline ? LiveMemoI18n.t('offline.ready') : offlineError ? LiveMemoI18n.t('offline.repair') : LiveMemoI18n.t('offline.preparing')
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installPrompt = e
})
window.addEventListener('appinstalled', () => {
  installPrompt = null
  toast(LiveMemoI18n.t('storage.installed'))
})
function updateIndicator() {
  const old = $('#network')
  old?.remove()
  if (!navigator.onLine && $('.home-head'))
    $('.home-head').insertAdjacentHTML(
      'afterend',
      btn(
        'storage',
        ic('CloudOff', 16) + ' ' + LiveMemoI18n.t(readyOffline ? 'offline.active' : 'offline.none'),
        'pill filters',
        'id="network"',
      ),
    )
}
for (const event of ['online', 'offline'])
  window.addEventListener(event, () => {
    updateIndicator()
    refreshStorage()
  })
async function initOffline() {
  if (!eligible) return
  try {
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (upgrading) location.reload()
      else refreshStorage()
    })
    reg = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' })
    reg.onupdatefound = () => observe(reg.installing)
    if (reg.installing) observe(reg.installing)
    if (reg.active) await refreshStorage()
    await navigator.serviceWorker.ready
    await refreshStorage()
  } catch (e) {
    offlineError = 'storage.prepareFailed'
    refreshStorage()
  }
}
function observe(worker) {
  if (!worker) return
  worker.onstatechange = () => {
    if (worker.state === 'redundant') offlineError = 'storage.downloadFailed'
    if (worker.state === 'installed' && reg.active) toast(LiveMemoI18n.t('storage.newReady'))
    refreshStorage()
  }
}
function storage() {
  return (
    topbar(LiveMemoI18n.t('storage.title')) +
    `<section class="stats backup"><small>ON DEVICE　 /　 LIVEMEMO</small><h1 id="offlineState">${offlineText()}</h1><p id="offlineInfo">${LiveMemoI18n.t('storage.checkingLocal')}</p></section>
 <div id="storageSummary" class="notice"></div>
 ${eligible ? row('repair', 'RefreshCw', LiveMemoI18n.t('storage.repair')) + row('persist', 'ShieldCheck', LiveMemoI18n.t('storage.persist')) : ''}
 ${row('install', 'Smartphone', LiveMemoI18n.t('storage.installUpdate'))}${row('backup', 'FileArchive', LiveMemoI18n.t('storage.backup'))}
 <p class="notice">${LiveMemoI18n.t('storage.notice')}</p>`
  )
}
async function refreshStorage() {
  const el = $('#offlineState')
  let keys = [],
    usage = 0,
    persisted = false
  try {
    if (eligible) {
      if (await caches.has(CACHE_ID)) keys = await (await caches.open(CACHE_ID)).keys()
      const found = new Set(keys.map((k) => new URL(k.url).pathname))
      readyOffline =
        !!reg?.active && CACHE_LIST.every((file) => found.has(new URL(file, location.href).pathname))
    }
    usage = (await navigator.storage?.estimate?.())?.usage || 0
    persisted = await navigator.storage?.persisted?.()
  } catch (e) {
    readyOffline = false
    offlineError = 'storage.readFailed'
  }
  if (view.page === 'me' && app.querySelector('[data-a=storage] small'))
    app.querySelector('[data-a=storage] small').textContent = offlineText()
  if (view.page === 'home' && $('#network')) updateIndicator()
  if (!el || !el.isConnected) return
  el.textContent = offlineText()
  $('#offlineInfo').textContent = !eligible
    ? LiveMemoI18n.t('storage.onlineOnly')
    : readyOffline
      ? LiveMemoI18n.t('storage.offlineAvailable')
      : LiveMemoI18n.t(offlineError || 'storage.downloading')
  const custom = [...storedMedia.values()].reduce((a, b) => a + b.size, 0)
  $('#storageSummary').innerHTML =
    `<div class="between">${LiveMemoI18n.t('storage.localShows')}<b>${db.items.length}</b></div><div class="between">${LiveMemoI18n.t('storage.mediaFiles')}<b>${fmtSize(custom)}</b></div>${eligible ? `<div class="between">${LiveMemoI18n.t('storage.cache')}<b>${keys.length} / ${CACHE_LIST.length}</b></div><div class="between">${LiveMemoI18n.t('storage.pictures')}<b>${storedMedia.size}</b></div><div class="between">${LiveMemoI18n.t('storage.persistence')}<b>${persisted ? LiveMemoI18n.t('storage.enabled') : LiveMemoI18n.t('storage.disabled')}</b></div>` : ''}${usage ? '<div class="between">' + LiveMemoI18n.t('storage.total') + '<b>' + fmtSize(usage) + '</b></div>' : ''}`
}
setInterval(() => {
  if ($('#offlineState') && !readyOffline) refreshStorage()
}, 1300)
function installSheet() {
  const hint = !eligible
    ? LiveMemoI18n.t('storage.lanHint')
    : installed()
      ? LiveMemoI18n.t('storage.standalone')
      : LiveMemoI18n.t('storage.installHint')
  sheet(
    LiveMemoI18n.t('storage.installUpdate'),
    '<p class="notice">' +
      hint +
      '</p>' +
      (installPrompt ? btn('prompt', LiveMemoI18n.t('storage.install'), 'primary') : '') +
      (eligible
        ? reg?.waiting
          ? btn('upgrade', LiveMemoI18n.t('storage.upgrade'), 'dark')
          : btn('update', LiveMemoI18n.t('storage.checkUpdate'), 'plain')
        : '') +
      btn('storage', LiveMemoI18n.t('storage.title'), 'plain'),
  )
}
async function offlineAction(a) {
  switch (a) {
    case 'install':
      installSheet()
      break
    case 'prompt':
      if (installPrompt) {
        await installPrompt.prompt()
        installPrompt = null
        modal.close()
      }
      break
    case 'upgrade':
      if (reg?.waiting) {
        upgrading = true
        reg.waiting.postMessage('activate')
      }
      break
    case 'update':
      modal.close()
      try {
        if (!reg) await initOffline()
        if (reg) await reg.update()
        if (reg.waiting) installSheet()
        else toast(reg.installing ? LiveMemoI18n.t('storage.preparingUpdate') : LiveMemoI18n.t('storage.latest'))
      } catch {
        toast(LiveMemoI18n.t('storage.updateFailed'))
      }
      break
    case 'persist':
      try {
        toast((await navigator.storage.persist()) ? LiveMemoI18n.t('storage.persistEnabled') : LiveMemoI18n.t('storage.persistDenied'))
      } catch {
        toast(LiveMemoI18n.t('storage.unsupported'))
      }
      refreshStorage()
      break
    case 'repair':
      if (!reg?.active) {
        location.reload()
        break
      }
      const chan = new MessageChannel()
      chan.port1.onmessage = (e) => {
        offlineError = e.data ? '' : 'storage.retryOnline'
        refreshStorage()
        toast(e.data ? LiveMemoI18n.t('storage.checkComplete') : LiveMemoI18n.t('storage.resourcesIncomplete'))
      }
      reg.active.postMessage('repair', [chan.port2])
      toast(LiveMemoI18n.t('storage.checking'))
      break
    default:
      return false
  }
  return true
}
