'use strict'
const eligible = window.isSecureContext && 'serviceWorker' in navigator && 'caches' in window
let reg,
  installPrompt,
  upgrading = false,
  readyOffline = false,
  offlineError = ''
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone
const offlineText = () =>
  !eligible ? '需 HTTPS' : readyOffline ? '已就绪' : offlineError ? '待修复' : '准备中'
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault()
  installPrompt = e
})
window.addEventListener('appinstalled', () => {
  installPrompt = null
  toast('已安装 LiveMemo')
})
function updateIndicator() {
  const old = $('#network')
  old?.remove()
  if (!navigator.onLine && $('.hero'))
    $('.hero').insertAdjacentHTML(
      'afterend',
      btn(
        'storage',
        ic('CloudOff', 16) + (readyOffline ? ' 正在离线使用' : ' 当前无网络'),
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
    offlineError = '资源准备失败，请联网重试'
    refreshStorage()
  }
}
function observe(worker) {
  if (!worker) return
  worker.onstatechange = () => {
    if (worker.state === 'redundant') offlineError = '下载未完成，请联网重试'
    if (worker.state === 'installed' && reg.active) toast('新版已就绪，请到「我的」更新')
    refreshStorage()
  }
}
function storage() {
  return (
    topbar('离线与存储') +
    `<section class="stats backup"><small>ON DEVICE　 /　 LIVEMEMO</small><h1 id="offlineState">${offlineText()}</h1><p id="offlineInfo">正在检查本机资源</p></section>
 <div id="storageSummary" class="notice"></div>
 ${eligible ? row('repair', 'RefreshCw', '检查并补齐离线资源') + row('persist', 'ShieldCheck', '申请持久存储') : ''}
 ${row('install', 'Smartphone', '安装与更新')}${row('backup', 'FileArchive', '备份与恢复')}
 <p class="notice">离线资源可重新下载。演出记录、个人图片与历史版本存放在当前浏览器中，清除网站数据前请先导出备份。</p>`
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
    offlineError = '暂时无法读取离线存储'
  }
  if (view.page === 'me' && app.querySelector('[data-a=storage] small'))
    app.querySelector('[data-a=storage] small').textContent = offlineText()
  if (view.page === 'home' && $('#network')) updateIndicator()
  if (!el || !el.isConnected) return
  el.textContent = offlineText()
  $('#offlineInfo').textContent = !eligible
    ? '此地址仅支持在线启动。请用 HTTPS 或本机 localhost 安装。'
    : readyOffline
      ? '应用、海报与分享图均可离线使用'
      : offlineError || '正在下载应用资源，完成后可断网使用'
  const custom = [...storedMedia.values()].reduce((a, b) => a + b.size, 0)
  $('#storageSummary').innerHTML =
    `<div class="between">本机演出<b>${db.items.length} 场</b></div><div class="between">本地媒体文件<b>${fmtSize(custom)}</b></div>${eligible ? `<div class="between">资源缓存<b>${keys.length} / ${CACHE_LIST.length}</b></div><div class="between">本机图片<b>${storedMedia.size} 张</b></div><div class="between">持久存储<b>${persisted ? '已启用' : '未启用'}</b></div>` : ''}${usage ? '<div class="between">总计约<b>' + fmtSize(usage) + '</b></div>' : ''}`
}
setInterval(() => {
  if ($('#offlineState') && !readyOffline) refreshStorage()
}, 1300)
function installSheet() {
  const hint = !eligible
    ? '手机局域网 HTTP 预览不支持离线启动。安装需要受信任的 HTTPS 地址。'
    : installed()
      ? '已在独立窗口中运行。'
      : 'iPhone 请使用 Safari 的分享菜单，选择「添加到主屏幕」。安卓请使用 Chrome 菜单中的「安装应用」或「添加到主屏幕」。'
  sheet(
    '安装与更新',
    '<p class="notice">' +
      hint +
      '</p>' +
      (installPrompt ? btn('prompt', '安装 LiveMemo', 'primary') : '') +
      (eligible
        ? reg?.waiting
          ? btn('upgrade', '更新并重新打开', 'dark')
          : btn('update', '检查更新', 'plain')
        : '') +
      btn('storage', '离线与存储', 'plain'),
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
        else toast(reg.installing ? '正在准备更新' : '已是最新版本')
      } catch {
        toast('暂时无法检查更新，请联网后重试')
      }
      break
    case 'persist':
      try {
        toast((await navigator.storage.persist()) ? '已启用持久存储' : '浏览器暂未批准，请定期备份')
      } catch {
        toast('当前浏览器不支持此操作')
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
        offlineError = e.data ? '' : '请联网后再试'
        refreshStorage()
        toast(e.data ? '资源检查完成' : '资源下载未完成')
      }
      reg.active.postMessage('repair', [chan.port2])
      toast('正在检查离线资源')
      break
    default:
      return false
  }
  return true
}
