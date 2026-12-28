'use strict'

const wallLooks = { classic: '经典', rock: '摇滚', dream: '绮梦', film: '胶片' }
const wallGrounds = [
  ['默认', '#101013'],
  ['color.charcoal', '#38383e'],
  ['color.indigo', '#182b47'],
  ['color.green', '#1f4741'],
  ['color.wine', '#57283e'],
  ['color.mist', '#dbe6ef'],
  ['color.warm', '#f6f2e9'],
]
// The swatch is a hue. The actual ink is adjusted for each surface it sits on.
const wallAccents = [
  ['color.red', '#ff5752'],
  ['color.amber', '#ffb448'],
  ['color.pine', '#49bf90'],
  ['color.blue', '#589fff'],
  ['color.berry', '#d474cc'],
  ['color.mono', '#929292'],
]
const oldAccents = { ocean: '#589fff', forest: '#49bf90', plum: '#d474cc', mono: '#929292' }
const decals = {
  none: '留白',
  stamp: '入场章',
  bolt: '闪电',
  heart: '心翼',
  tape: '磁带',
  own: '我的贴图',
}
const ticketSwatches = [
  ['color.ivory', '#f7ebd3', '#ffc596'],
  ['color.mist', '#c4e0fc', '#cbbafb'],
  ['color.mint', '#b3e6d4', '#f3ebbd'],
  ['color.pink', '#ffcfdc', '#f9dda9'],
  ['color.violet', '#d8c6fc', '#ffc9de'],
  ['color.midnight', '#1d3460', '#513767'],
]
const wallContent = { stats: '统计', favorite: '年度最爱', stops: '城市足迹', none: '隐藏' }
const wallBars = {
  theme: ['默认'],
  ivory: ['color.cream', '#fff7e8', '#29221d', '#cd482a'],
  ink: ['color.ink', '#20232c', '#fff7e9', '#ff9d70'],
  ice: ['color.mist', '#cbdffc', '#142f59', '#3155a2'],
  rose: ['color.pink', '#ffd5e2', '#552541', '#a23963'],
  mint: ['color.mint', '#bce8d6', '#153b36', '#116459'],
  honey: ['color.honey', '#ffce74', '#382417', '#904415'],
}
const ticketFinishes = { blend: '统一渐变', flat: '统一纯色', cycle: '四色轮换' }
const defaultCycle = ['#ffddac', '#bde4d9', '#c7d8ff', '#ffd0d9']
const sheetGrounds = [
  ['color.black', '#101013'],
  ['color.navy', '#172438'],
  ['color.green', '#1f4741'],
  ['color.mist', '#dbe6ef'],
  ['color.cream', '#f8f2df'],
  ['color.white', '#ffffff'],
]
const singleControls = {
  print: ['frame', ['none', 'thin', 'wide']],
  stub: ['tear', ['dashed', 'dotted', 'solid']],
  type: ['align', ['left', 'center', 'right']],
}
function decoration(layout, raw) {
  const pick = (options, value, fallback) =>
    typeof value === 'string' && Object.hasOwn(options, value) ? value : fallback
  const hex = (v, fallback) => (typeof v === 'string' && /^#[\da-f]{6}$/i.test(v) ? v : fallback)
  const colors = {
    ground: hex(raw?.ground, layout === 'wall' ? wallGrounds[0][1] : 'auto').toLowerCase(),
    accent: hex(
      raw?.accent,
      typeof raw?.palette === 'string' && Object.hasOwn(oldAccents, raw.palette)
        ? oldAccents[raw.palette]
        : 'auto',
    ).toLowerCase(),
  }
  if (Object.hasOwn(singleControls, layout)) {
    const [key, values] = singleControls[layout]
    return {
      ground: colors.ground,
      // Single-show text palettes still supply the default accent.
      accent: hex(raw?.accent, 'auto').toLowerCase(),
      [key]: values.includes(raw?.[key]) ? raw[key] : values[0],
      ...(layout === 'stub' ? { stock: hex(raw?.stock, 'auto').toLowerCase() } : {}),
    }
  }
  if (layout === 'wall')
    return {
      ...colors,
      look: pick(wallLooks, raw?.look, 'classic'),
      content: pick(wallContent, raw?.content, raw?.bar === 'none' ? 'none' : 'stats'),
      bar: hex(raw?.bar, pick(wallBars, raw?.bar, 'theme')).toLowerCase(),
    }
  if (layout === 'tickets')
    return {
      ...colors,
      stock: hex(raw?.stock, ticketSwatches[0][1]),
      end: hex(raw?.end, ticketSwatches[0][2]),
      finish: pick(ticketFinishes, raw?.finish, 'blend'),
      cycle: defaultCycle.map((color, i) => hex(raw?.cycle?.[i], color).toLowerCase()),
    }
  if (layout === 'journal') {
    const stickerId =
      typeof raw?.stickerId === 'string' && storedMedia.has(raw.stickerId) ? raw.stickerId : ''
    const decal = pick(decals, raw?.decal, 'stamp')
    return { ...colors, decal: decal === 'own' && !stickerId ? 'none' : decal, stickerId }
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

function readableInk(bg, dark, light) {
  const level = luminance(bg)
  const ink = level > 0.179 ? dark : light
  return contrastRatio(level, luminance(ink)) >= 4.5 ? ink : level > 0.179 ? '#000000' : '#ffffff'
}
function accentOn(bg, requested) {
  const level = luminance(bg)
  if (contrastRatio(level, luminance(requested)) >= 4.5) return requested
  // Preserve the hue as far as possible, even on a custom mid-tone background.
  const target = level > 0.179 ? 0 : 255
  const base = rgb(requested)
  for (let step = 1; step <= 20; step++) {
    const adjusted =
      '#' +
      base
        .map((v) =>
          Math.round(v + ((target - v) * step) / 20)
            .toString(16)
            .padStart(2, '0'),
        )
        .join('')
    if (contrastRatio(level, luminance(adjusted)) >= 4.5) return adjusted
  }
  return target ? '#ffffff' : '#000000'
}
function wallColors(style) {
  const { look, ground, accent, bar } = style
  const classic = look === 'classic',
    rock = look === 'rock',
    dream = look === 'dream',
    film = look === 'film'
  const black = film ? '#1f1d19' : dream ? '#513455' : rock ? '#100709' : '#101013'
  const paper = '#fff8ed'
  const bg = classic ? ground : film ? '#eee7d6' : black
  const fg = classic ? readableInk(ground, '#19191d', paper) : rock ? '#fff6ed' : paper
  const headerInk = dream || film ? black : fg
  const light = classic && luminance(ground) > 0.179
  const spot = (surface, fallback) => accentOn(surface, accent === 'auto' ? fallback : accent)
  const dateInk = dream
    ? spot('#fff5fd', '#a43570')
    : spot(classic ? ground : black, rock ? '#ff6359' : film ? '#ffb957' : '#49bf90')
  const headerAccent = film ? spot(bg, '#af451b') : rock ? spot('#570b12', '#ff9181') : dateInk
  const defaultBar = dream ? '#fffbff' : film || light ? black : rock ? '#ff403c' : paper
  let footerFill, footerInk, footerMark
  if (bar === 'theme') {
    footerFill = defaultBar
    footerInk = film || light ? paper : black
    footerMark = rock ? black : dream ? '#c1598b' : '#ff5e35'
  } else if (wallBars[bar]) {
    ;[, footerFill, footerInk, footerMark] = wallBars[bar]
  } else {
    footerFill = bar
    footerInk = readableInk(bar, '#18181c', '#fffaf3')
    footerMark = footerInk
  }
  return {
    black,
    paper,
    bg,
    fg,
    headerInk,
    headerAccent,
    dateInk,
    footerFill,
    footerInk,
    footerMark,
  }
}
// Use the same paper and ink values for the color picker, preview and export.
function sheetColors(layout, style) {
  const tickets = layout === 'tickets'
  const darkStock = tickets && style.finish !== 'cycle' && ticketInk(style).onDark
  const bg =
    style.ground !== 'auto' ? style.ground : tickets ? (darkStock ? '#efece5' : '#172438') : '#f8f2df'
  const ink = readableInk(bg, '#172329', '#fff4dc')
  const muted = readableInk(bg, '#48514e', '#dddcd4')
  const fallback = luminance(bg) < 0.179 ? '#ffb484' : tickets ? '#a84325' : '#d9371c'
  const spot = accentOn(bg, style.accent === 'auto' ? fallback : style.accent)
  return { bg, ink, muted, spot }
}
// Choose one text color across the ticket, keeping even very different gradient stops readable.
function ticketInk(style, i = 0) {
  const stock = style.finish === 'cycle' ? style.cycle[i % style.cycle.length] : style.stock
  const stops = style.finish === 'blend' ? [stock, style.end] : [stock]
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
  const candidates = ['#1a2130', '#fff6e9', '#000000', '#ffffff']
  const ink = candidates.find((v) => contrast(v) >= 4.5)
  if (ink) {
    const spot = style.accent === 'auto' ? ink : accentOn(stock, style.accent)
    return { stock, ink, spot: contrast(spot) >= 4.5 ? spot : ink, onDark: luminance(ink) > 0.5 }
  }
  // A light wash keeps the middle of very high contrast gradients legible.
  return { stock, ink: '#101018', spot: '#101018', wash: '#ffffff94' }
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
    type('ON TOUR', 0, 26, 54, 248, readableInk(spot, '#14151a', '#f8f2df'))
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
    ink = '#172329'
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
