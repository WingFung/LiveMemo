let shareBlob, shareId
function shareName(s) {
  if (!s) return ''
  if (s.picks) return s.artist
  let a = s.artist
  return (
    a +
    (sub(s)
      ? '「' +
        sub(s)
          .replace(/ (-FINAL-|-Extra-)$/, '」$1')
          .replace(/^(?!.*」)(.*)$/, '$1」')
      : '')
  )
}

function labels() {
  return (
    topbar('分享图显示名称') +
    '<p class="notice">短名称仅用于年度分享图，演出详情保留原名。</p><form id="labels">' +
    cards(yearItems())
      .map((s) =>
        field(esc(when(s) + ' · ' + s.city), s.id, db.labels[s.id] || shareName(s), 'maxlength="55"'),
      )
      .join('') +
    '<button class="primary">保存名称</button></form>'
  )
}
const shareList = () =>
  yearItems().filter((s) => (view.past || db.options.attended ? statusOf(s) === '已参加' : inTour(s)))
function share() {
  const options = db.options
  return (
    topbar('年度分享图') +
    (shareList().length
      ? btn('preview', '<img id="print" alt="正在生成分享图">', 'shareimg') +
        '<p class="center notice">轻点放大，长按图片可存到相册</p>'
      : '<p class="notice">当前范围没有可展示的演出</p>') +
    `<div class="flex">${btn('covers', ic('Image', 18) + '换海报', 'plain')}${btn('labels', ic('Pencil', 18) + '短名称', 'plain')}${btn('name', ic('UserRoundPen', 18) + '署名', 'plain')}</div>` +
    btn('export', ic('Share2', 18) + '导出高清图片', 'primary', 'disabled') +
    `<a id="download" class="center small" style="display:block" download="LiveMemo-${db.year}.jpg"></a>` +
    row(
      'sharePrefs',
      'Settings2',
      '标题与显示范围',
      view.past || options.attended ? '已参加' : '含已购票',
    ) +
    (shareList().length
      ? row('archiveYear', 'Bookmark', '存入年度回顾', db.recaps[db.year] ? '更新' : '')
      : '')
  )
}
function sharePreferences() {
  const opts = db.options
  sheet(
    '分享设置',
    '<form id="options">' +
      field('主标题', 'title', opts.title || 'MY LIVE TOUR', 'maxlength="24"') +
      [
        ['attended', '仅展示已参加'],
        ['noCity', '隐藏城市'],
        ['noDate', '隐藏日期'],
        ['showVenue', '显示场馆'],
      ]
        .map(
          ([k, t]) =>
            `<label class="row">${t}<input type="checkbox" name="${k}" ${opts[k] || (k === 'attended' && view.past) ? 'checked' : ''}></label>`,
        )
        .join('') +
      '<button class="primary">应用设置</button></form>',
  )
  $('#options').onsubmit = async (e) => {
    e.preventDefault()
    const f = new FormData(e.target)
    db.options = {
      title: f.get('title').trim() || 'MY LIVE TOUR',
      noCity: f.has('noCity'),
      noDate: f.has('noDate'),
      attended: f.has('attended'),
      showVenue: f.has('showVenue'),
    }
    view.past = db.options.attended
    modal.close()
    await save('修改分享设置')
    render()
  }
}
async function shareAction(a, v) {
  if (a === 'sharePrefs') return sharePreferences()
  if (a === 'archiveYear' && shareBlob) {
    const k = uid()
    storedMedia.set(k, shareBlob)
    db.recaps[db.year] = k
    if (await save('保存年度回顾')) toast('已保存至「我的 · 年度回顾」')
  }
  if (a === 'preview' && shareURL) light(shareURL)
  if (a === 'covers')
    sheet(
      '选择演出',
      '<p class="notice">选择同一艺人的其他海报，或在演出详情中添加图片。</p>' +
        list(cards(shareList()), 'swap'),
    )
  if (a === 'swap') {
    shareId = v
    pickImage(find(v), 'sharepic')
  }
  if (a === 'sharepic') {
    if (v) db.covers[shareId] = v
    else delete db.covers[shareId]
    await save('更换分享图海报')
    modal.close()
    render()
  }
  if (a === 'export' && shareBlob) {
    let file = new File([shareBlob], 'LiveMemo-' + db.year + '.jpg', { type: 'image/jpeg' })
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file] })
      else $('#download').click()
    } catch (e) {
      if (e.name !== 'AbortError') light(shareURL)
    }
  }
}
async function prepareShare() {
  let token = ++shareToken,
    el = $('#print')
  if (shareURL) URL.revokeObjectURL(shareURL)
  shareURL = ''
  shareBlob = null
  try {
    const blob = await drawShare()
    if (token !== shareToken || !el.isConnected) return
    shareBlob = blob
    shareURL = URL.createObjectURL(blob)
    el.src = shareURL
    $('#download').href = shareURL
    $('#download').textContent = '直接下载 JPG'
    $('[data-a="export"]').disabled = false
  } catch (e) {
    toast('图片生成失败，请重新打开分享页')
    console.error(e)
  }
}

async function drawShare() {
  const shows = shareList(),
    arr = cards(shows),
    cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(arr.length * 0.78)))),
    rows = Math.ceil(arr.length / cols),
    step = 1000 / cols,
    ratioCell = step / 250,
    height = 280 + 328 * rows * ratioCell
  const opts = db.options
  const canvas = document.createElement('canvas'),
    scale = Math.min(2, Math.sqrt(13500000 / (height * 1080)), 7800 / height)
  canvas.width = 1080 * scale
  canvas.height = height * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  const ink = '#101013',
    cream = '#fff8ed',
    orange = '#ff956e'
  const text = (
    v,
    x,
    y,
    size,
    max,
    color = cream,
    align = 'left',
    weight = '500',
    font = 'Arial, sans-serif',
  ) => {
    ctx.fillStyle = color
    ctx.textAlign = align
    ctx.font = weight + ' ' + size + 'px ' + font
    ctx.fillText(v, x, y, max)
  }
  const rect = (x, y, w, h, c, r = 0) => {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    ctx.fill()
  }
  rect(0, 0, 1080, height, ink)
  text(opts.title || 'MY LIVE TOUR', 48, 72, 43, 335, cream, 'left', '600')
  text('/', 406, 72, 46, 27, orange)
  text(String(db.year), 445, 74, 67, 138, cream, 'left', 'italic', 'Georgia,serif')
  let [fav, n] = counts(shows)[0] || [],
    tours = new Map()
  for (let s of shows.filter((s) => people(s).includes(fav))) {
    let name = s.title.match(/「(.+?)」/)?.[1] || s.short || s.artist
    tours.set(name, (tours.get(name) || 0) + dates(s).length)
  }
  if (fav) {
    text('★ 年度最爱', 602, 51, 17, 98, orange)
    text(fav, 983, 51, 23, 270, cream, 'right', '600')
    text(n + ' 场', 1031, 51, 19, 44, orange, 'right')
    text(
      [...tours].map(([t, k]) => '「' + t + '」 × ' + k).join('  ·  '),
      1031,
      81,
      17,
      428,
      cream,
      'right',
    )
  }
  const images = await Promise.all(
    arr.map(async (s) => {
      let img = new Image()
      if (!db.covers[s.id] && !s.art) return null
      img.src = db.covers[s.id] ? artSrc(db.covers[s.id]) : src(s)
      await img.decode()
      return img
    }),
  )
  arr.forEach((s, i) => {
    ctx.save()
    ctx.translate(49 + (i % cols) * step, 111 + Math.floor(i / cols) * 328 * ratioCell)
    ctx.scale(ratioCell, ratioCell)
    let x = 0,
      y = 0,
      w = 232,
      h = 256,
      img = images[i]
    ctx.save()
    rect(x, y, w, h, s.tint || '#30344a', 5)
    ctx.clip()
    if (img) {
      let crop = db.covers[s.id] ? null : s.crop
      let ratio = crop
        ? (crop.fit ? Math.min : Math.max)(w / img.width, h / img.height) * crop.z
        : Math.max(w / img.width, h / img.height)
      let iw = ratio * img.width,
        ih = ratio * img.height
      ctx.drawImage(
        img,
        x + (w - iw) * (crop ? crop.x / 100 : 0.5),
        y + (h - ih) * (crop ? crop.y / 100 : 0.5),
        iw,
        ih,
      )
    } else text(s.artist, x + 116, y + 130, 25, 210, cream, 'center')
    if (s.picks?.length) {
      let g = ctx.createLinearGradient(x, y + 140, x, y + 256)
      g.addColorStop(0, 'transparent')
      g.addColorStop(1, '#020c21e0')
      rect(x, y + 140, w, 116, g)
      text('M Y   P I C K S', x + 116, y + 204, 12, 203, '#cceafa', 'center')
      text(s.picks.join(' ✦ '), x + 116, y + 231, 20, 219, cream, 'center', 'bold')
    }
    ctx.restore()
    let name = db.labels[s.id] || shareName(s)
    text(name, x, y + 283, 18, w, cream, 'left', '600')
    if (!opts.noDate) text(when(s), x, y + 307, 17, opts.showVenue ? 114 : 160, orange)
    const place = [opts.noCity ? '' : s.city, opts.showVenue ? s.venue : ''].filter(Boolean).join(' · ')
    text(place, x + w, y + 307, 17, opts.noDate ? 232 : opts.showVenue ? 110 : 68, cream, 'right')
    ctx.restore()
  })
  let y = height - 136,
    ds = days(shows)
  rect(48, y, 984, 111, cream, 9)
  text(
    'TOUR STOPS' + (opts.noDate ? '' : '   /   ' + md(ds[0]) + ' — ' + md(ds.at(-1))),
    73,
    y + (opts.noCity ? 63 : 39),
    17,
    306,
    ink,
    'left',
    '600',
    'monospace',
  )
  text(shows.length + ' 场演出', 823, y + (opts.noCity ? 65 : 40), 22, 180, ink, 'right', '600')
  if (!opts.noCity)
    text(unique(arr.map((s) => s.city)).join('　✦　'), 73, y + 84, 23, 751, ink, 'left', '600')
  for (let j = 6; j < 109; j += 10) rect(849, y + j, 1, 5, '#aa9483')
  text(db.name, 940, y + 50, 26, 146, ink, 'center', 'bold')
  ctx.strokeStyle = '#f34b27'
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.save()
  ctx.translate(880, y + 62)
  ctx.scale(0.78, 0.78)
  ctx.stroke(new Path2D('M3 17l2-7m3 12L13 4m0 22L19 5m0 17 4-14m1 11 2-7'))
  ctx.restore()
  text('LiveMemo', 912, y + 80, 19, 104, ink, 'left', 'bold')
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(Error('canvas'))), 'image/jpeg', 0.95),
  )
}
