'use strict'

// Same centered 100-unit bookmark path as logo.svg, tinted per template.
const liveMemoMark = new Path2D(
  'M-40 -11a5 5 0 0 1 10 0v22a5 5 0 0 1 -10 0ZM-25 -26a5 5 0 0 1 10 0v46a5 5 0 0 1 -10 0ZM-10 -32Q-10 -38 -4 -38H4Q10 -38 10 -32V35Q10 39 7 37L0 29L-7 37Q-10 39 -10 35ZM15 -19a5 5 0 0 1 10 0v42a5 5 0 0 1 -10 0ZM30 -11a5 5 0 0 1 10 0v22a5 5 0 0 1 -10 0Z',
)

// Keep only supported values, including when reading an older ZIP.
const typefaces = {
  system: '"Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans", sans-serif',
  book: 'Georgia, "Songti SC", "Hiragino Mincho ProN", "Noto Serif CJK SC", serif',
  code: 'Menlo, "Courier New", "PingFang SC", monospace',
}
const colorSets = {
  original: ['原色'],
  ocean: ['海蓝', '#102952', '#1654aa', '#f4f8ff', '#99cfff'],
  forest: ['青松', '#0b3431', '#006957', '#ecfff4', '#7be3bb'],
  plum: ['莓紫', '#411536', '#922656', '#ffeff9', '#ffafd4'],
  mono: ['黑白', '#141414', '#373737', '#ffffff', '#d5d5d5'],
}
function singleColors(layout, style, base = '#20252b', highlight = '#ffa879') {
  const [, darkText, darkAccent, lightText, lightAccent] = colorSets[style.palette]
  const paper = '#f8f5ed'
  const ground = style.ground === 'auto' ? (layout === 'type' ? paper : base) : style.ground
  const stock = layout === 'stub' && style.stock !== 'auto' ? style.stock : paper
  const surface = layout === 'stub' ? stock : ground
  const dark = luminance(surface) <= 0.179
  const fg = readableInk(surface, darkText || '#1c2023', lightText || '#fffdf7')
  const secondary = readableInk(surface, darkText || '#494b4d', lightText || '#dedfdf')
  const fallback = dark ? lightAccent || highlight : darkAccent || '#c24424'
  const accent = style.accent === 'auto' ? fallback : style.accent
  return { ground, stock, fg, secondary, accent, spot: accentOn(surface, accent) }
}
function posterStyle(layout, raw = db.options.typography?.[layout]) {
  return {
    ...decoration(layout, raw),
    columns: [1, 2, 3, 4, 5, 6].includes(raw?.columns) ? raw.columns : 0,
    size: [88, 100, 112].includes(raw?.size) ? raw.size : 100,
    face: typeof raw?.face === 'string' && Object.hasOwn(typefaces, raw.face) ? raw.face : 'system',
    ...(layout === 'wall'
      ? {
          aspect:
            typeof raw?.aspect === 'string' && Object.hasOwn(wallAspects, raw.aspect)
              ? raw.aspect
              : 'free',
        }
      : {}),
    palette:
      !['wall', 'tickets', 'journal'].includes(layout) &&
      typeof raw?.palette === 'string' &&
      Object.hasOwn(colorSets, raw.palette)
        ? raw.palette
        : 'original',
  }
}
function columnPlan(layout, shows, style) {
  const groups = shareGroups(shows, layout)
  const n = groups.length
  let auto = 1,
    max = 1
  if (layout === 'tickets') {
    auto = n >= 21 ? 3 : n >= 7 ? 2 : 1
    max = n >= 9 ? 3 : n >= 4 ? 2 : 1
  } else if (layout === 'journal') {
    auto = n >= 37 ? 3 : n >= 13 ? 2 : 1
    max = n >= 15 ? 3 : n >= 6 ? 2 : 1
  } else if (layout === 'wall') {
    max = Math.min(6, n)
    auto = Math.min(max, Math.ceil(Math.sqrt(n * 0.78)))
  }
  const first = layout === 'wall' && n > 1 ? 2 : 1
  const choices = Array.from({ length: max - first + 1 }, (_, i) => first + i)
  return { groups, choices, auto, cols: choices.includes(style.columns) ? style.columns : auto }
}

const wallWidth = 232
const wallAspects = {
  free: ['不限', 0],
  story: ['9:16', 1920],
  portrait: ['3:4', 1440],
  feed: ['4:5', 1350],
  square: ['1:1', 1080],
}
// Resolve the frame once in poster units. A hidden footer gives all its space
// to the artwork, without changing the selected grid or reserving a blank band.
function wallGrid(n, cols, style) {
  const film = style.look === 'film',
    dream = style.look === 'dream'
  const rows = Math.ceil(n / cols),
    step = 1000 / cols,
    ratio = step / 250
  const start = style.look === 'classic' ? 111 : film ? 162 + 22 * ratio : 164
  const [label, target] = wallAspects[style.aspect] || wallAspects.free
  const gap = film ? 107 : 72
  const minGap = film ? 88 : dream ? 69 : 59
  const portraitHeight = (wallWidth * 4) / 3
  const natural = Math.ceil(start + 169 + (portraitHeight + gap) * rows * ratio)
  const fixedPitch = (target - start - 169) / (rows * ratio)
  const overflow = target > 0 && fixedPitch < minGap + 56
  const fixed = target && !overflow
  const height = fixed ? target : natural
  const pitch = (height - start - 169) / (rows * ratio)
  // Keep fractional rounding in the gap so the uncapped photo is exactly 3:4.
  const caption = fixed
    ? Math.max(minGap, gap + Math.min(18, (pitch - 256 - gap) * 0.12))
    : pitch - portraitHeight
  const reclaimed = style.content === 'none' ? 151 / (rows * ratio) : 0
  const rowHeight = pitch + reclaimed
  const artHeight = pitch - caption + reclaimed
  return { height, cols, rows, ratio, start, step, rowHeight, artHeight, overflow, label }
}
function currentWallGrid(shows, style) {
  const plan = columnPlan('wall', shows, style)
  return wallGrid(plan.groups.length, plan.cols, style)
}

// Logical dimensions are independent of device pixels.
async function renderPoster(shows, layout, cancelled = () => false, style = posterStyle(layout)) {
  const opts = { ...db.options }
  const { groups, cols } = columnPlan(layout, shows, style)
  const zoom = style.size / 100
  const lightText = colorSets[style.palette][3]
  const title = opts.title || 'MY LIVE TOUR',
    year = String(db.year)
  const cities = unique(shows.map((s) => s.city))
  const artists = counts(shows)
  const regions = []
  const signature = profileName()
  const date = (s) => (opts.noDate ? '' : when(s))
  const place = (s) =>
    [opts.noCity ? '' : s.city, opts.showVenue ? s.venue : ''].filter(Boolean).join(' · ')
  const picks = (s) => unique(s.members.flatMap((m) => m.picks || []))
  const caption = (s) => (picks(s).length ? picks(s).join('  /  ') : sub(s))
  const custom = (s) => shareAlias(s, layout)
  const name = (s) => custom(s) || s.artist
  const subtitle = (s) => (custom(s) && !s.picks ? '' : caption(s))
  const span = opts.noDate ? '' : unique([md(shows[0].start), md(shows.at(-1).start)]).join(' — ')
  const stats =
    shows.length === 1
      ? ''
      : meCount('me.showsCount', shows.length) +
        (opts.noCity || cities.length === 1 ? '' : '   /   ' + LiveMemoI18n.t('home.cityMany', { count: cities.length }))
  const W = 1080
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d')
  const sans = typefaces[style.face]
  const mono = style.face === 'system' ? typefaces.code : sans,
    serif = style.face === 'system' ? 'Georgia, "Times New Roman", serif' : sans
  const cream = '#fff4dc',
    coral = '#ff5e35'
  let H, outputSize, singleInks
  function size(h) {
    H = Math.ceil(h)
    const fullScale = Math.min(2, Math.sqrt(13000000 / (H * W)), 7800 / H)
    outputSize = { width: Math.round(W * fullScale), height: Math.round(H * fullScale) }
    const scale = view.format ? Math.min(1, fullScale) : fullScale
    canvas.width = Math.round(W * scale)
    canvas.height = Math.round(H * scale)
    c.scale(scale, scale)
    c.textBaseline = 'alphabetic'
  }
  function rect(x, y, w, h, color, r = 0) {
    c.fillStyle = color
    c.beginPath()
    c.roundRect(x, y, w, h, r)
    c.fill()
  }
  function circle(x, y, r, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
  }
  function line(x, y, u, v, color, width = 2) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  function gradient(y, h, ...colors) {
    const g = c.createLinearGradient(0, y, 0, y + h)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    return g
  }
  function font(size, weight, family) {
    c.font = weight + ' ' + size + 'px ' + family
  }
  function text(
    value,
    x,
    y,
    px,
    max,
    color,
    align = 'left',
    weight = '600',
    family = sans,
    scaleType = true,
  ) {
    if (!value || max <= 0) return
    if (scaleType) px *= zoom
    font(px, weight, family)
    const w = c.measureText(value).width
    if (w > max) font(Math.max(px * 0.72, (px * max) / w), weight, family)
    c.textAlign = align
    c.fillStyle = color
    c.fillText(value, x, y, max)
  }
  const label = (s, x, y, px, max, color, align = 'left') =>
    text(s, x, y, px, max, color, align, 'bold', mono)
  function star(x, y, r, color) {
    c.save()
    c.translate(x, y)
    c.beginPath()
    c.moveTo(0, -r)
    for (let j = 0; j < 4; j++) {
      c.quadraticCurveTo(0, 0, r, 0)
      c.rotate(Math.PI / 2)
    }
    c.fillStyle = color
    c.fill()
    c.restore()
  }
  // Repeatable ink texture, independent of dates, venues and other private fields.
  function random(seed = 17) {
    return () => {
      seed = (Math.imul(seed, 1664525) + 1013904223) | 0
      return (seed >>> 0) / 4294967296
    }
  }
  function grain(alpha) {
    const tile = document.createElement('canvas')
    tile.width = tile.height = 180
    const ctx = tile.getContext('2d'),
      noise = ctx.createImageData(180, 180),
      rand = random()
    for (let i = 0; i < noise.data.length; i += 4) {
      const v = rand() * 255
      noise.data.set([v, v, v, 255], i)
    }
    ctx.putImageData(noise, 0, 0)
    c.save()
    c.globalAlpha = alpha
    rect(0, 0, W, H, c.createPattern(tile, 'repeat'))
    c.restore()
  }
  function brand(x, y, color, accent) {
    c.save()
    c.translate(x, y)
    c.save()
    c.translate(16, 15)
    c.scale(0.32, 0.32)
    c.transform(1, 0, Math.tan(-Math.PI / 12), 1, 0, 0)
    c.fillStyle = accent
    c.fill(liveMemoMark)
    c.restore()
    text('LiveMemo', 39, 23, 25, 129, color, 'left', 'bold', typefaces.system, false)
    c.restore()
  }
  function footer(color, accent) {
    line(58, H - 107, 1022, H - 107, color + '60')
    label(signature, 58, H - 44, 28, 330, color)
    text(stats, 540, H - 44, 24, 320, color, 'center')
    brand(855, H - 68, color, accent)
  }
  function rings(x, y, r, color, width = 1) {
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.lineWidth = width
    c.strokeStyle = color
    c.stroke()
  }
  // A single show keeps the complete artwork. The text block grows to fit the title.
  async function single() {
    const show = shows[0]
    const stub = layout === 'stub'
    const note = layout === 'type'
    const copy = view.singleCopy?.id === show.id ? view.singleCopy : singleCopy(show)
    const artist = copy.artist
    const showTitle = copy.title
    const city = opts.noCity ? '' : show.city
    const venue = (opts.singleVenue ?? !opts.noCity) && !/待核对|待定/.test(show.venue) ? show.venue : ''
    const weekday = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(show.start).getUTCDay()]
    const day = md(show.start)
    const slot = show.slot ? '（' + slotLabel(show.slot) + '）' : ''
    const metadata = !opts.noDate || city || venue
    let base = '#20252b',
      accent = '#ffa879',
      img
    if (!note) {
      const ref = singleImage(show)
      if (ref) {
        img = new Image()
        img.src = ref
        try {
          await img.decode()
        } catch {
          img = null
        }
      }
      if (cancelled()) return
      if (!img) {
        throw Error('poster unavailable')
      }
      // Use the lower edge for the paper surround. Images stay local.
      const sample = document.createElement('canvas')
      sample.width = 24
      sample.height = 12
      const ctx = sample.getContext('2d')
      ctx.drawImage(img, 0, 0, 24, 12)
      const rgba = ctx.getImageData(0, 6, 24, 6).data
      let weight = 0
      const rgb = [0, 0, 0]
      for (let i = 0; i < rgba.length; i += 4) {
        const w =
          (rgba[i + 3] / 255) *
          (1 + Math.max(rgba[i], rgba[i + 1], rgba[i + 2]) - Math.min(rgba[i], rgba[i + 1], rgba[i + 2]))
        for (let k = 0; k < 3; k++) rgb[k] += rgba[i + k] * w
        weight += w
      }
      if (weight) {
        const avg = rgb.map((x) => x / weight),
          max = Math.max(1, ...avg),
          min = Math.min(...avg)
        const hue = avg.map((x) => (x - min) / (max - min + 24))
        const shade = (xs) =>
          '#' + xs.map(x => Math.round(x).toString(16).padStart(2, '0')).join('')
        base = shade(hue.map((x, i) => 13 + 28 * x + avg[i] * 0.052))
        accent = shade(hue.map((x) => 176 + 80 * x))
      }
    }
    singleInks = singleColors(layout, style, base, accent)
    const { ground, stock, fg, secondary, spot } = singleInks
    const lineColor = fg + '50'
    const margin = style.frame === 'wide' ? 88 : style.frame === 'thin' ? 36 : 0
    const left = stub ? 86 : Math.max(56, margin),
      width = W - 2 * left
    const maxImgHeight = stub ? 1290 : 1510
    const imgWidth = img
      ? Math.min(stub ? W - 148 : W - 2 * margin, (maxImgHeight * img.naturalWidth) / img.naturalHeight)
      : 0
    const imgHeight = img ? Math.round((imgWidth * img.naturalHeight) / img.naturalWidth) : 0

    // Wrap text with measured glyph widths instead of horizontally compressing the type.
    function wrap(value, limit, px, weight, minimum) {
      if (!value) return { lines: [], px: 0, h: 0 }
      px *= zoom
      minimum *= zoom
      font(px, weight, sans)
      const measure = (t) => c.measureText(t).width
      const size = Math.max(
        minimum,
        Math.min(px, Math.floor((px * limit) / Math.max(1, measure(value)))),
      )
      font(size, weight, sans)
      const lines = []
      let current = ''
      for (const part of value.match(/「[^」]*」|《[^》]*》|[A-Za-z0-9]+(?:[.’+~-][A-Za-z0-9]+)*|./gu) ||
        []) {
        if (current && measure(current + part) > limit && !'。）」】、！'.includes(part)) {
          lines.push(current.trimEnd())
          current = ''
        }
        if (measure(part) > limit) {
          for (const ch of part) {
            if (measure(current + ch) > limit) {
              lines.push(current)
              current = ''
            }
            current += ch
          }
        } else current = (current + part).trimStart()
      }
      if (current) lines.push(current)
      const leading = Math.ceil(size * 1.24)
      return { lines, px: size, weight, leading, h: lines.length * leading }
    }
    function block(obj, x, y, len, color, align = 'left') {
      obj.lines.forEach((t, i) =>
        text(t, x, y + obj.px + i * obj.leading, obj.px, len, color, align, obj.weight, sans, false),
      )
    }
    const head = wrap(artist, width, note ? 106 : 78, 'bold', note ? 63 : 51)
    const tour = wrap(showTitle, width, note ? 56 : 42, '500', note ? 42 : 34)
    const captionHeight = head.h + (tour.h ? 12 + tour.h : 0)
    const locationWidth = opts.noDate ? width : width - (show.slot ? 462 : 390)
    const cityText = wrap(city, locationWidth, 40, 'bold', 30)
    const venueText = wrap(venue, locationWidth, 33, '500', 27)
    const locHeight = cityText.h + venueText.h + (city && venue ? 5 : 0)
    const metaHeight = metadata ? Math.max(100, locHeight) + 58 : 0
    const sheetTop = stub ? 38 : 0
    const captionY = note ? 160 : stub ? sheetTop + 45 : margin + imgHeight + 39
    const photoY = stub ? captionY + captionHeight + 34 : margin
    const ruleY = note
      ? Math.max(opts.noDate ? 470 : 604, captionY + captionHeight + 78)
      : stub
        ? photoY + imgHeight + 40
        : captionY + captionHeight + 35
    const location = wrap([city, venue].filter(Boolean).join('   /   '), width, 46, '600', 34)
    const locationY = ruleY + (opts.noDate ? 100 : 406)
    const bottom = note
      ? Math.max(1120, locationY + location.h + 176)
      : ruleY + metaHeight + 94 + (stub ? 38 : 0)
    size(bottom)
    rect(0, 0, W, H, ground)
    if (stub) rect(38, sheetTop, W - 76, H - 2 * sheetTop, stock, 12)
    if (img) c.drawImage(img, (W - imgWidth) / 2, photoY, imgWidth, imgHeight)
    if (note) {
      brand(left, 55, fg, spot)
      if (opts.singleSignature !== false) label(signature, W - left, 81, 28, 580, fg, 'right')
      line(left, 120, W - left, 120, fg, 3)
    }
    const align = note ? style.align : 'left'
    const anchor = align === 'center' ? W / 2 : align === 'right' ? W - left : left
    block(head, anchor, captionY, width, fg, align)
    block(tour, anchor, captionY + head.h + 12, width, secondary, align)
    if (stub) {
      c.save()
      if (style.tear === 'dotted') {
        c.lineCap = 'round'
        c.setLineDash([1, 15])
      } else if (style.tear === 'dashed') c.setLineDash([10, 9])
      line(62, ruleY, W - 62, ruleY, fg + '9c', style.tear === 'dotted' ? 5 : 2)
      c.restore()
      for (const x of [38, W - 38]) circle(x, ruleY, 24, ground)
    } else line(left, ruleY, W - left, ruleY, note ? fg : lineColor, note ? 3 : 2)
    if (note) {
      const y = ruleY + 88
      if (!opts.noDate) {
        label(year + '   /   ' + weekday, anchor, y, 46, width, fg, align)
        text(day + slot, anchor, y + 238, 230, width, spot, align, 'bold')
      }
      block(location, anchor, locationY, width, fg, align)
      line(left, H - 85, W - left, H - 85, fg, 3)
      return
    }
    if (metadata) {
      const mid = ruleY + metaHeight / 2
      if (!opts.noDate) {
        text(day + slot, left, mid + 7, 73, width - locationWidth - 22, spot, 'left', 'bold')
        label(year + '   /   ' + weekday, left + 2, mid + 48, 28, 310, fg)
      }
      const top = mid - locHeight / 2 - 4
      const edge = opts.noDate ? left : W - left
      const align = opts.noDate ? 'left' : 'right'
      block(cityText, edge, top, locationWidth, fg, align)
      block(venueText, edge, top + cityText.h + (city ? 5 : 0), locationWidth, secondary, align)
      line(left, ruleY + metaHeight, W - left, ruleY + metaHeight, lineColor, 1.5)
    }
    const foot = ruleY + metaHeight + 31
    brand(left, foot, fg, spot)
    if (opts.singleSignature !== false)
      label(signature, W - left, foot + 24, 26, width - 200, secondary, 'right')
  }
  function program(start, step, fg, muted, accent) {
    groups.forEach((s, i) => {
      const y = start + step * i
      const left = opts.noDate ? 134 : 254
      const col = place(s) ? (opts.showVenue ? 305 : 165) : 0
      const secondary = subtitle(s)
      const deltay = secondary ? 0.425 : 0.62
      line(58, y, 1022, y, fg + '40', 1.5)
      label(date(s) || pad(i + 1), 58, y + step * deltay, Math.min(33, step * 0.33), left - 75, accent)
      text(
        name(s),
        left,
        y + step * deltay,
        Math.min(53, step * 0.42),
        1006 - left - col,
        fg,
        'left',
        'bold',
      )
      text(
        secondary,
        left,
        y + step * 0.838,
        Math.min(34, step * 0.308),
        1006 - left,
        muted,
        'left',
        '500',
      )
      text(place(s), 1022, y + step * deltay, Math.min(32, step * 0.32), col, fg, 'right')
    })
  }
  async function journal() {
    const multi = cols > 1
    const rows = Math.ceil(groups.length / cols)
    const top = multi ? 369 : 410
    const unit = cols === 3 ? 0.8 : 1
    const step = multi
      ? Math.max(119 * unit * zoom, Math.min(156 * unit, 930 / rows))
      : Math.min(168, Math.max(95 * zoom, 878 / rows))
    size(top + step * rows + 146)
    const { bg, ink: black, muted, spot: red } = sheetColors('journal', style)
    rect(0, 0, W, H, bg)
    label(title, 58, 78, 34, 705, black)
    label('LIVE INDEX', 1022, 78, 26, 256, red, 'right')
    line(58, 106, 1022, 106, black, 4)
    text(year, 44, 313, 235, 567, black, 'left', 'bold', sans)
    if (style.decal === 'own') {
      const image = new Image()
      image.src = mediaURL(style.stickerId)
      await image.decode()
      if (cancelled()) return
      const z = Math.min(367 / image.width, 200 / image.height)
      const w = image.width * z,
        h = image.height * z
      c.drawImage(image, 837 - w / 2, 228 - h / 2, w, h)
    } else journalArt(c, style.decal, black, red, year)
    grain(0.048)
    line(58, 350, 1022, 350, black, 4)
    if (!multi) {
      label(opts.noDate ? 'NO.' : 'DATE', 58, 391, 22, 150, red)
      label('ARTIST   /   SHOW', opts.noDate ? 134 : 254, 391, 22, 525, red)
      if (!opts.noCity || opts.showVenue) label('LOCATION', 1022, 391, 22, 215, red, 'right')
      program(top, step, black, muted, red)
    } else {
      const gap = 36,
        w = (964 - (cols - 1) * gap) / cols
      groups.forEach((s, i) => {
        const row = Math.floor(i / cols),
          x = 58 + (i % cols) * (w + gap),
          y = top + row * step
        if (row) line(x, y, x + w, y, black + '55', 1.5)
        const dateWidth = place(s) ? (opts.noDate ? w * 0.2 : w * 0.46) : w
        label(date(s) || pad(i + 1), x, y + step * 0.246, 23 * unit, dateWidth, red)
        text(place(s), x + w, y + step * 0.246, 22 * unit, w - dateWidth - 9, black, 'right')
        text(name(s), x, y + step * (subtitle(s) ? 0.595 : 0.71), 33 * unit, w, black, 'left', 'bold')
        text(subtitle(s), x, y + step * 0.872, 24 * unit, w, muted, 'left', '500')
      })
    }
    footer(black, red)
  }
  function tickets() {
    const qty = shows.length,
      rows = Math.ceil(qty / cols)
    const gutter = cols === 3 ? 14 : 20,
      width = (964 - gutter * (cols - 1)) / cols
    const ratio = width / 964
    const start = 244
    const minStep = cols === 1 ? 245 : cols === 2 ? 263 : 293
    const gap = cols === 1 ? 24 : cols === 2 ? 31 : 38
    const block = Math.max(minStep, Math.min(510, 1074 / (rows * ratio)))
    size(start + rows * block * ratio + 124)
    const { bg: ground, ink: heading, spot } = sheetColors('tickets', style)
    rect(0, 0, W, H, ground)
    label('TICKET COLLECTION', 60, 77, 27, 670, spot)
    text(title, 53, 187, 86, 686, heading, 'left', 'bold')
    text(year, 1021, 187, 94, 232, spot, 'right', 'italic', serif)
    shows.forEach((s, i) => {
      const h = block - gap
      const row = Math.floor(i / cols)
      const shift = row === rows - 1 ? ((cols * rows - qty) * (width + gutter)) / 2 : 0
      c.save()
      c.translate(58 + (i % cols) * (width + gutter) + shift, start + row * block * ratio)
      c.scale(ratio, ratio)
      const { stock, ink, wash, spot: highlight } = ticketInk(style, i)
      let color = stock
      if (style.finish === 'blend') {
        color = c.createLinearGradient(0, 0, 964, h)
        color.addColorStop(0, style.stock)
        color.addColorStop(1, style.end)
      }
      rect(0, 0, 964, h, color, 16)
      if (wash) rect(0, 0, 964, h, wash, 16)
      c.strokeStyle = '#ffffff60'
      c.lineWidth = 2
      c.stroke()
      for (const edge of [0, 964]) {
        for (let j = 13; j < h; j += 22) circle(edge, j, 5.2, ground)
      }
      for (const edge of [0, h]) circle(740, edge, 17, ground)
      c.setLineDash([10, 9])
      line(740, 19, 740, h - 19, ink, 2)
      c.setLineDash([])
      const alias = custom(s)
      const detail = s.picks?.length ? s.picks.join('  ✦  ') : alias ? '' : sub(s)
      const main = alias || s.artist
      const small = cols > 1 ? Math.min(h * 0.133, 42) : h > 330 ? 28 : 21
      label('LIVE / ' + pad(i + 1), 44, h * 0.192, small, 252, highlight)
      text(place(s), 700, h * 0.192, small, 388, ink, 'right')
      text(main, 40, h * (detail ? 0.554 : 0.65), Math.min(98, h * 0.286), 660, ink, 'left', 'bold')
      text(detail, 43, h * 0.843, Math.min(54, h * 0.173), 660, ink, 'left', '500')
      const slot = opts.noDate ? '' : slotLabel(s.slot)
      label(opts.noDate ? 'NO.' : year, 852, h * 0.2, Math.min(h * 0.127, 38), 151, ink, 'center')
      text(
        opts.noDate ? pad(i + 1) : md(s.start),
        852,
        h * 0.595,
        Math.min(h * 0.265, 72),
        184,
        highlight,
        'center',
        'bold',
      )
      if (slot) text(slot, 852, h * 0.843, Math.min(38, h * 0.14), 170, ink, 'center')
      else star(852, h * 0.8, Math.min(43, h * 0.1), highlight)
      c.restore()
    })
    grain(0.065)
    footer(heading, spot)
  }
  // Small, original geometric sleeves for gaps in the poster collection.
  function sleeve(s, i, h) {
    const palettes = [
      ['#153e50', '#a5e6d9', '#fda781'],
      ['#f3ad68', '#902949', '#382641'],
      ['#bed0ed', '#263075', '#f54c32'],
      ['#ff7e66', '#481633', '#ffdf96'],
      ['#d1db89', '#184a46', '#eee6c9'],
      ['#312e67', '#efb1cb', '#f47953'],
    ]
    const themed =
      {
        rock: [
          ['#511117', '#ffe9d9', '#ff503d'],
          ['#ff4e39', '#29090a', '#ffdfaa'],
          ['#200d12', '#ffe9d9', '#f83635'],
        ],
        dream: [
          ['#f8d9e6', '#784669', '#fffaf4'],
          ['#cfddfe', '#4e5589', '#fff9ef'],
          ['#efe1fe', '#6a5494', '#f1a3cf'],
        ],
        film: [
          ['#c8c7b6', '#25453c', '#e16e44'],
          ['#c97e55', '#281e19', '#f7db9e'],
          ['#24413c', '#f5e6c7', '#fdaf57'],
        ],
      }[style.look] || palettes
    const [a, b, d] = themed[i % themed.length]
    rect(0, 0, 232, h, a)
    c.save()
    const titleSpace = Math.min(54, h * 0.32)
    const picture = h - titleSpace
    const scale = Math.min(1, picture / 202)
    c.translate(116, picture / 2)
    c.scale(scale, scale)
    c.translate(-116, -101)
    if (style.look === 'rock' && i % 4 === 0) {
      electric(c, 116, 101, 0.88, d, b)
    } else if (style.look === 'dream' && i % 4 === 0) {
      bow(c, 117, 91, 0.81)
      star(51, 151, 16, b)
      star(169, 39, 11, b)
    } else if (i % 4 === 0) {
      circle(121, 104, 69, d)
      for (let j = 0; j < 30; j++) {
        c.beginPath()
        for (let x = 0; x <= 232; x += 3)
          c.lineTo(x, 116 + j * 4 + 17 * Math.sin(x / 43 + j * 0.1) + 9 * Math.sin(x / 26 - j * 0.07))
        c.strokeStyle = b
        c.lineWidth = 1.5
        c.stroke()
      }
    } else if (i % 4 === 1) {
      c.save()
      c.translate(117, 102)
      for (let j = 0; j < 26; j++) {
        c.rotate(Math.PI / 13)
        c.beginPath()
        c.ellipse(0, 46, 14, 54, 0.29, 0, Math.PI * 2)
        c.fillStyle = b
        c.fill()
      }
      circle(0, 0, 43, d)
      star(0, 0, 39, a)
      c.restore()
    } else if (i % 4 === 2) {
      for (let j = 0; j < 36; j++) rings(50 + j * 4, 98 + 30 * Math.sin(0.17 * j), 54, b, 1.5)
      circle(116, 97, 23, d)
    } else {
      for (let j = 0; j < 9; j++) {
        const x = 13 + 24 * j
        rect(x, 30 + Math.abs(j - 4) * 10, 14, 158 - Math.abs(j - 4) * 17, b, 7)
      }
      star(118, 107, 84, d)
    }
    const dark = style.look === 'classic' && (i % 6 === 0 || i % 6 === 5)
    c.restore()
    rect(0, picture, 232, titleSpace, a)
    text(
      s.artist,
      116,
      h - titleSpace * 0.33,
      Math.min(26, titleSpace * 0.63),
      212,
      dark ? cream : b,
      'center',
      'bold',
    )
    if (style.look !== 'film' && h > 115) label(pad(i + 1), 12, 23, 14, 50, dark ? cream : b)
  }
  async function wall() {
    const rock = style.look === 'rock',
      dream = style.look === 'dream',
      film = style.look === 'film'
    const classic = style.look === 'classic'
    const { rows, step, ratio, start, rowHeight, artHeight, height } = wallGrid(
      groups.length,
      cols,
      style,
    )
    size(height)
    const {
      black,
      paper,
      bg,
      fg,
      headerInk,
      headerAccent,
      dateInk: accent,
      footerFill,
      footerInk,
      footerMark,
    } = wallColors(style)
    rect(0, 0, W, H, bg)
    if (classic) {
      text(title, 48, 72, 43, 335, fg)
      text('/', 406, 72, 46, 27, accent)
      text(year, 445, 74, 67, 138, fg, 'left', 'italic', serif)
    } else if (rock) {
      // Soft beams cross above the posters and fade into the margins.
      rect(0, 0, W, H, gradient(0, Math.min(900, H), '#46050d', '#25050a', black))
      c.save()
      c.globalCompositeOperation = 'screen'
      for (const [x, angle, width, color] of [
        [260, 0.81, 130, '#b6130f'],
        [535, 0.86, 175, '#8f080d'],
        [742, 0.75, 33, '#ff5f2c'],
        [687, 0.42, 90, '#cc0824'],
        [869, -0.74, 130, '#a9140c'],
      ]) {
        c.save()
        c.translate(x, -36)
        c.rotate(angle)
        c.scale(width, 410)
        const glow = c.createRadialGradient(0, 0, 0, 0, 0, 1)
        glow.addColorStop(0, color)
        glow.addColorStop(1, color + '00')
        rect(-1, -1, 2, 2, glow)
        c.restore()
      }
      c.restore()
      grain(0.035)
      c.save()
      c.translate(48, 105)
      c.transform(1, 0, -0.18, 1, 0, 0)
      text(title, 0, 0, 66, 367, gradient(-64, 76, '#ffffff', fg, '#ffcab0'), 'left', '900')
      text(year, 395, 0, 67, 158, headerAccent, 'left', 'bold')
      c.restore()
      line(48, 134, 1032, 134, '#ff776888', 1.5)
    } else if (dream) {
      rect(0, 0, W, H, gradient(0, H, '#ffdfea', '#e2dafa', '#cbe7fe', '#ffdae9'))
      const glow = (x, y, r, color) => {
        const g = c.createRadialGradient(x, y, 0, x, y, r)
        g.addColorStop(0, color)
        g.addColorStop(1, '#ffffff00')
        rect(x - r, y - r, 2 * r, 2 * r, g)
      }
      glow(174, 48, 340, '#fffdf4')
      glow(887, H - 72, 498, '#fff4fb')
      for (const side of [0, 1]) {
        c.save()
        if (side) {
          c.translate(W, 0)
          c.scale(-1, 1)
        }
        for (let y = 30; y < H; y += 37) circle(-2, y, 21, '#ffffff92')
        for (let y = 47; y < H - 20; y += 84) {
          star(27, y, 12, '#ffffff')
          star(28, y + 35, 5, '#b16cae')
        }
        c.restore()
      }
      text(title, 52, 103, 61, 286, headerInk, 'left', 'italic bold', serif)
      bow(c, 397, 74, 0.46)
      text(year, 461, 101, 62, 110, headerInk, 'left', 'italic', serif)
      for (const [x, y, r] of [
        [67, 43, 12],
        [324, 120, 8],
        [459, 32, 12],
        [512, 119, 8],
        [570, 46, 10],
        [1000, 123, 10],
      ]) {
        star(x, y, r, '#dc77a7')
        star(x + 12, y - 11, 5, '#ffffff')
      }
      grain(0.035)
    } else {
      grain(0.07)
      label('CONTACT SHEET', 50, 54, 20, 290, headerAccent)
      text(title, 46, 123, 64, 377, headerInk, 'left', 'bold', serif)
      text(year, 444, 123, 64, 129, headerAccent, 'left', 'italic', serif)
      for (let x = 50; x < 1031; x += 10) rect(x, 15, 1.5, x % 50 ? 6 : 12, black)
      for (let row = 0; row < rows; row++) {
        const y = start + row * rowHeight * ratio
        const edge = Math.min(22, (rowHeight - artHeight - 52) * 0.4)
        rect(31, y - edge * ratio, 1018, (rowHeight - 6) * ratio, black, 5)
        for (const end of [-edge + 4, rowHeight - edge - 10 - edge * 0.4]) {
          for (let j = 0; j < 54; j++)
            rect(47 + j * 18.45, y + end * ratio, 10, 0.4 * edge * ratio, '#eee7d6', 2)
        }
      }
    }
    c.save()
    c.translate(0, classic ? 0 : film ? 37 : 19)
    text(signature, 823, 69, 32, 206, headerInk, 'right', 'bold')
    line(845, 43, 845, 74, headerInk + '65', 2)
    brand(865, 43, headerInk, headerAccent)
    c.restore()
    for (const [i, s] of groups.entries()) {
      if (cancelled()) return
      const ref = wallSource(s)
      const url = ref && artSrc(ref)
      let img
      if (url) {
        img = new Image()
        img.src = url
        try {
          await img.decode()
        } catch {
          img = null
        }
      }
      const w = wallWidth,
        h = artHeight
      c.save()
      const row = Math.floor(i / cols)
      const shift = row === rows - 1 ? ((cols * rows - groups.length) * step) / 2 : 0
      const left = 40 + (i % cols) * step + shift,
        top = start + row * rowHeight * ratio
      // Include the caption in the interactive area. Keep the centered last row aligned.
      regions.push({
        id: s.id,
        label: s.artist + ' · ' + when(s) + ' · ' + s.city,
        x: left / W,
        y: top / H,
        w: step / W,
        h: (rowHeight * ratio) / H,
      })
      c.translate(left + 9 * ratio, top)
      c.scale(ratio, ratio)
      c.save()
      if (dream) {
        c.shadowBlur = 7 * ratio
        c.shadowColor = '#985a8833'
        c.shadowOffsetY = 5 * ratio
        rect(-5, -5, w + 10, h + 68, '#fffaffdb', 13)
        c.shadowBlur = c.shadowOffsetY = 0
      }
      rect(0, 0, w, h, s.tint || '#30344a', dream ? 10 : classic ? 5 : 0)
      c.clip()
      if (img) {
        drawWallImage(c, img, wallPosition(s, ref), h)
      } else sleeve(s, i, h)
      if (picks(s).length) {
        wallPickOverlay(c, h, !!img)
        label('MY PICKS', 116, Math.max(16, h - 55), 13, 208, '#cceafa', 'center')
        text(caption(s), 116, Math.max(43, h - 21), 20, 219, lightText || paper, 'center', 'bold')
      }
      c.restore()
      const edge = dream ? 6 : 0,
        ink = dream ? headerInk : fg
      if (film) {
        rect(0, 0, 39, 23, black)
        label(pad(i + 1), 18, 16, 14, 29, accent, 'center')
      }
      text(custom(s) || shareName(s), edge, h + 25, 18, w - 2 * edge, ink)
      const spotSpace = opts.noDate ? 0 : !place(s) ? w - edge * 2 : opts.showVenue ? 114 : 149
      text(date(s), edge, h + 49, 17, spotSpace, accent)
      text(place(s), w - edge, h + 49, 17, w - 2 * edge - spotSpace - 6, ink, 'right')
      c.restore()
    }
    if (style.content === 'none') return
    const y = H - 136
    rect(48, y, 984, 111, footerFill, dream ? 32 : rock ? 0 : 9)
    if (style.content === 'stops') {
      label(
        'TOUR STOPS' + (span ? '   /   ' + span : ''),
        76,
        y + (opts.noCity ? 63 : 39),
        19,
        650,
        footerInk,
      )
      text(meCount('me.showsCount', shows.length), 1004, y + (opts.noCity ? 65 : 40), 22, 250, footerInk, 'right')
      if (!opts.noCity) text(cities.join('　✦　'), 76, y + 84, 24, 928, footerInk)
    } else if (style.content === 'favorite' && artists.length) {
      const n = artists[0][1]
      const leaders = artists.filter(([, count]) => count === n).map(([name]) => name)
      const favorite = leaders[0]
      const tied = leaders.length > 1
      star(89, y + 55, 20, footerMark)
      label(LiveMemoI18n.t('wall.favorite'), 125, y + 45, 23, 130, footerInk)
      label('ON REPEAT', 125, y + 78, 16, 130, footerInk)
      line(268, y + 22, 268, y + 89, footerInk + '50')
      if (tied) {
        const more = leaders.length > 3 ? ' ' + LiveMemoI18n.t('wall.more', { count: leaders.length }) : ''
        text(leaders.slice(0, 3).join('  /  ') + more, 300, y + 67, 31, 553, footerInk, 'left', 'bold')
      } else {
        const tours = new Map()
        for (const s of shows.filter((s) => people(s).includes(favorite))) {
          const t = s.title.match(/「(.+?)」/)?.[1] || s.short || s.title || s.artist
          tours.set(t, (tours.get(t) || 0) + 1)
        }
        const sorted = [...tours].sort((a, b) => b[1] - a[1])
        const details = sorted
          .slice(0, 2)
          .map(([t, k]) => '「' + t + '」 × ' + k)
          .join('  ·  ')
        text(favorite, 300, y + 51, 32, 580, footerInk, 'left', 'bold')
        text(
          details + (sorted.length > 2 ? '  +' + (sorted.length - 2) : ''),
          295,
          y + 85,
          20,
          595,
          footerInk,
          'left',
          '500',
        )
      }
      text(tied ? LiveMemoI18n.t('wall.each', { count: n }) : meCount('recap.showCount', n), 998, y + 67, 33, 120, footerInk, 'right', 'bold')
    } else {
      const metrics = [
        [shows.length, LiveMemoI18n.t('recap.shows'), 'SHOWS'],
        [artists.length, LiveMemoI18n.t('recap.artists'), 'ARTISTS'],
        ...(!opts.noCity ? [[cities.length, LiveMemoI18n.t('recap.cities'), 'CITIES']] : []),
      ]
      const cell = 984 / metrics.length
      metrics.forEach(([value, unit, en], i) => {
        const center = 48 + (i + 0.5) * cell
        if (i) line(center - cell / 2, y + 26, center - cell / 2, y + 85, footerInk + '55', 2)
        text(String(value), center - 6, y + 78, 64, 120, footerInk, 'right', 'bold')
        if (LiveMemoI18n.getLocale() !== 'en') label(en, center + 12, y + 45, 16, 106, footerInk)
        text(unit, center + 12, y + (LiveMemoI18n.getLocale() === 'en' ? 64 : 77), 22, 110, footerInk)
      })
    }
  }
  try {
    if (shows.length === 1 && Object.hasOwn(singleControls, layout)) await single()
    else await { tickets, journal, wall }[layout]()
    if (cancelled()) return
    const blob = await new Promise((ok, fail) =>
      canvas.toBlob((b) => (b ? ok(b) : fail(Error('Canvas export failed'))), 'image/jpeg', 0.95),
    )
    return { blob, ...outputSize, regions, singleColors: singleInks }
  } finally {
    canvas.width = canvas.height = 1
  }
}
