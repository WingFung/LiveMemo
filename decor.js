'use strict'

const wallLooks = { classic: '经典', rock: '摇滚', dream: '绮梦', film: '胶片' }
const wallGrounds = [
  ['深黑', '#101013'],
  ['靛蓝', '#182b47'],
  ['松绿', '#1f4741'],
  ['酒红', '#57283e'],
  ['雾蓝', '#dbe6ef'],
  ['暖白', '#f6f2e9'],
]
const decals = {
  none: '留白',
  stamp: '入场章',
  bolt: '闪电',
  heart: '心翼',
  tape: '磁带',
  own: '我的贴图',
}
const ticketSwatches = [
  ['象牙白', '#f7ebd3', '#ffc596'],
  ['雾蓝', '#c4e0fc', '#cbbafb'],
  ['薄荷', '#b3e6d4', '#f3ebbd'],
  ['樱粉', '#ffcfdc', '#f9dda9'],
  ['藤紫', '#d8c6fc', '#ffc9de'],
  ['夜蓝', '#1d3460', '#513767'],
]
const wallContent = { stats: '统计', favorite: '年度最爱', stops: '城市足迹', none: '隐藏' }
const wallBars = {
  theme: ['随主题'],
  ivory: ['米白', '#fff7e8', '#29221d', '#cd482a'],
  ink: ['墨黑', '#20232c', '#fff7e9', '#ff9d70'],
  ice: ['雾蓝', '#cbdffc', '#142f59', '#3155a2'],
  rose: ['樱粉', '#ffd5e2', '#552541', '#a23963'],
}
const decorLabels = { wall: '风格', tickets: '票色', journal: '贴图' }
function decoration(layout, raw) {
  const pick = (options, value, fallback) =>
    typeof value === 'string' && Object.hasOwn(options, value) ? value : fallback
  const hex = (v, fallback) => (typeof v === 'string' && /^#[\da-f]{6}$/i.test(v) ? v : fallback)
  if (layout === 'wall')
    return {
      look: pick(wallLooks, raw?.look, 'classic'),
      ground: hex(raw?.ground, wallGrounds[0][1]).toLowerCase(),
      content: pick(wallContent, raw?.content, raw?.bar === 'none' ? 'none' : 'stats'),
      bar: pick(wallBars, raw?.bar, 'theme'),
    }
  if (layout === 'tickets')
    return {
      stock: hex(raw?.stock, ticketSwatches[0][1]),
      end: hex(raw?.end, ticketSwatches[0][2]),
      finish: raw?.finish === 'blend' ? 'blend' : 'flat',
    }
  if (layout === 'journal') {
    const stickerId =
      typeof raw?.stickerId === 'string' && storedMedia.has(raw.stickerId) ? raw.stickerId : ''
    const decal = pick(decals, raw?.decal, 'stamp')
    return { decal: decal === 'own' && !stickerId ? 'none' : decal, stickerId }
  }
  return {}
}
const rgb = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16))
const luminance = (hex) =>
  rgb(hex).reduce(
    (sum, v, i) =>
      sum + [0.2126, 0.7152, 0.0722][i] * (v <= 10 ? v / 3294.6 : ((v / 255 + 0.055) / 1.055) ** 2.4),
    0,
  )
const contrastRatio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)

function classicColors(ground, palette) {
  const level = luminance(ground)
  const dark = level > 0.179
  const [, ink, accent, paper, spot] = colorSets[palette]
  const readable = (...colors) => colors.find((v) => v && contrastRatio(level, luminance(v)) >= 4.5)
  const fg = readable(dark ? ink : paper, dark ? '#19191d' : '#fff8ed', dark ? '#000000' : '#ffffff')
  return { fg, accent: readable(dark ? accent : spot, dark ? '#a33618' : '#ff956e', fg), dark }
}
// Choose one text color across the ticket, keeping even very different gradient stops readable.
function ticketInk(style, dark, light) {
  const stops = style.finish === 'blend' ? [style.stock, style.end] : [style.stock]
  const levels = stops.map(luminance)
  if (stops.length === 2) {
    const [a, b] = stops.map(rgb)
    for (let i = 1; i < 12; i++) {
      const tone =
        '#' +
        a
          .map((v, j) =>
            Math.round(v + ((b[j] - v) * i) / 12)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('')
      levels.push(luminance(tone))
    }
  }
  const contrast = (ink) => Math.min(...levels.map((l) => contrastRatio(l, luminance(ink))))
  const candidates = [dark, light, '#000000', '#ffffff']
  const ink = candidates.find((v) => contrast(v) >= 4.5)
  if (ink) return { ink, onDark: luminance(ink) > 0.5 }
  // A light wash keeps the middle of very high contrast gradients legible.
  return { ink: '#101018', wash: '#ffffff94' }
}

function vector(c, d, fill, stroke, width = 3) {
  const path = new Path2D(d)
  if (fill) {
    c.fillStyle = fill
    c.fill(path)
  }
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = width
    c.stroke(path)
  }
}
function electric(c, x, y, scale, color, edge) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.lineJoin = 'round'
  vector(c, 'M-9 -86L66 -86L9 -14L55 -21L-65 94L-17 9L-58 16Z', color, edge, 7)
  c.restore()
}
function bow(c, x, y, scale) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.rotate(-0.1)
  const silk = c.createLinearGradient(0, -54, 0, 52)
  ;['#ffc2db', '#fff5ff', '#ffabcc', '#d1649a', '#ffb9da'].forEach((v, i) => silk.addColorStop(i / 4, v))
  for (const side of [-1, 1]) {
    c.save()
    c.scale(side, 1)
    vector(c, 'M0 2C22 87 89 46 103 90L97 63L121 61C89 29 46 74 12 -5Z', silk, '#b85690', 2.2)
    vector(c, 'M5 -7C50 -69 107 -80 91 -17C82 23 94 51 5 9Z', silk, '#b85690', 2.5)
    vector(c, 'M14 3C68 -18 91 -8 79 11Q69 30 14 3Z', '#b75189')
    vector(c, 'M17 -7Q78 -62 81 -37M20 18Q34 49 65 51', null, '#fff5fa', 3.5)
    c.restore()
  }
  vector(c, 'M-15 -9 Q0 -18 15 -9 L12 14 Q0 22 -13 13Z', silk, '#ac578e', 2)
  c.restore()
}
function journalArt(c, kind, ink, spot, year) {
  c.save()
  c.translate(837, 225)
  c.lineJoin = 'round'
  c.lineCap = 'round'
  function box(x, y, w, h, r, bg, edge, width = 3) {
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    if (bg) {
      c.fillStyle = bg
      c.fill()
    }
    if (edge) {
      c.strokeStyle = edge
      c.lineWidth = width
      c.stroke()
    }
  }
  function type(txt, x, y, px, max, fg) {
    c.fillStyle = fg
    c.textAlign = 'center'
    c.font = '900 ' + px + 'px "Helvetica Neue",Arial,sans-serif'
    c.fillText(txt, x, y, max)
  }
  if (kind === 'stamp') {
    c.rotate(-0.17)
    box(-148, -74, 296, 148, 22, null, spot, 6)
    box(-140, -66, 280, 132, 15, null, spot, 2)
    type('★   A D M I T   O N E   ★', 0, -34, 19, 227, spot)
    box(-139, -23, 278, 59, 1, spot)
    type('ON TOUR', 0, 26, 54, 248, '#f8f2df')
    type('L I V E    /    ' + year, 0, 57, 16, 198, spot)
  } else if (kind === 'bolt') {
    c.rotate(0.13)
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      vector(c, 'M60 3L178 -24L153 2L88 8L147 25L129 42Z', spot)
      c.restore()
    }
    electric(c, 0, 3, 1.02, ink, ink)
    electric(c, -6, -6, 1.02, '#ffce46', ink)
  } else if (kind === 'heart') {
    for (const side of [-1, 1]) {
      c.save()
      c.scale(side, 1)
      vector(
        c,
        'M35 -16C105 0 150 -24 179 -54Q180 3 133 13L155 10Q142 44 102 42L120 49Q86 68 42 47Z',
        '#fffdf5',
        '#865f91',
        3,
      )
      vector(c, 'M90 16Q130 17 152 -9M86 34Q111 37 130 26', null, '#c9b3e7', 3)
      c.restore()
    }
    const gloss = c.createRadialGradient(-22, -38, 2, 0, 0, 88)
    ;['#fff5fa', '#ffbbd4', '#f46ba6', '#a5215c', '#ffd3e5'].forEach((v, i) =>
      gloss.addColorStop(i / 4, v),
    )
    vector(c, 'M0 -37 C-54 -119 -143 -21 0 77C143 -21 54 -119 0 -37Z', gloss, '#ad3871', 3)
    vector(c, 'M-57 -25Q-56 -48 -36 -48', null, 'white', 8)
    for (const [x, y, r] of [
      [-104, -45, 21],
      [96, -67, 14],
      [113, -47, 8],
    ]) {
      c.save()
      c.translate(x, y)
      c.scale(r / 10, r / 10)
      vector(c, 'M0 -14Q1 -1 10 0Q1 1 0 14Q-1 1 -10 0Q-1 -1 0 -14Z', '#b46cb1')
      c.restore()
    }
  } else if (kind === 'tape') {
    c.rotate(0.135)
    box(-130, -78, 260, 159, 12, ink)
    box(-121, -70, 242, 119, 6, '#fff0ca')
    box(-118, -23, 236, 65, 3, spot)
    box(-118, 8, 236, 10, 0, '#ffb13f')
    box(-118, 18, 236, 7, 0, '#ffd866')
    type('LIVE MIX    /    ' + year, 0, -37, 24, 204, ink)
    box(-88, -16, 176, 51, 25, ink)
    box(-36, -4, 72, 27, 6, '#9f938b')
    vector(c, 'M-90 76L-79 54H79L90 76Z', null, '#ffffff80', 2)
    for (const x of [-61, 61]) {
      box(x - 17, -8, 34, 34, 17, '#fff0ca')
      box(x - 9, 0, 18, 18, 9, ink)
      box(x - 5, 62, 10, 10, 5, '#f8f2df')
    }
  }
  c.restore()
}
