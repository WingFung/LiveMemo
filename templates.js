'use strict'

// Logical dimensions are independent of device pixels.
async function renderPoster(shows, layout, cancelled = () => false) {
  const groups = cards(shows)
  const opts = { ...db.options }
  const title = opts.title || 'MY LIVE TOUR',
    year = String(db.year)
  const cities = unique(shows.map((s) => s.city))
  const artists = counts(shows)
  const signature = db.name
  const date = (s) => (opts.noDate ? '' : when(s))
  const place = (s) =>
    [opts.noCity ? '' : s.city, opts.showVenue ? s.venue : ''].filter(Boolean).join(' · ')
  const picks = (s) => unique(s.members.flatMap((m) => m.picks || []))
  const caption = (s) => (picks(s).length ? picks(s).join('  /  ') : sub(s))
  const custom = (s) => db.labels[s.id]
  const name = (s) => custom(s) || s.artist
  const subtitle = (s) => (custom(s) && !s.picks ? '' : caption(s))
  const span = opts.noDate ? '' : unique([md(shows[0].start), md(shows.at(-1).start)]).join(' — ')
  const stats =
    shows.length === 1
      ? ''
      : shows.length +
        ' 场演出' +
        (opts.noCity || cities.length === 1 ? '' : '   /   ' + cities.length + ' 座城市')
  const W = 1080
  const canvas = document.createElement('canvas'),
    c = canvas.getContext('2d')
  const sans = '"Helvetica Neue", Arial, "PingFang SC", "Hiragino Sans", sans-serif'
  const mono = 'Menlo, "Courier New", monospace',
    serif = 'Georgia, "Times New Roman", serif'
  const cream = '#fff4dc',
    ink = '#15172a',
    coral = '#ff5e35'
  let H
  function size(h) {
    H = Math.ceil(h)
    const scale = Math.min(2, Math.sqrt(13000000 / (H * W)), 7800 / H)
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
  function text(value, x, y, px, max, color, align = 'left', weight = '600', family = sans) {
    if (!value) return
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
    c.strokeStyle = accent
    c.lineWidth = 4
    c.lineCap = 'round'
    c.stroke(new Path2D('M3 17l2-7m3 12L13 4m0 22L19 5m0 17 4-14m1 11 2-7'))
    text('LiveMemo', 39, 23, 25, 129, color, 'left', 'bold')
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
  async function single(style) {
    const show = shows[0]
    const print = style === 'stub'
    const note = style === 'type'
    const copy = view.singleCopy?.id === show.id ? view.singleCopy : singleCopy(show)
    const artist = copy.artist
    const showTitle = copy.title
    const city = opts.noCity ? '' : show.city
    const venue = (opts.singleVenue ?? !opts.noCity) && !/待核对|待定/.test(show.venue) ? show.venue : ''
    const weekday = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][new Date(show.start).getUTCDay()]
    const day = md(show.start)
    const slot = show.slot ? '（' + show.slot + '）' : ''
    const metadata = !opts.noDate || city || venue
    const paper = '#f8f5ed'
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
        const shade = (xs) => 'rgb(' + xs.map(Math.round).join(',') + ')'
        base = shade(hue.map((x, i) => 13 + 28 * x + avg[i] * 0.052))
        accent = shade(hue.map((x) => 176 + 80 * x))
      }
    }
    const dark = !print && !note
    const fg = dark ? '#fffdf7' : '#1c2023'
    const secondary = dark ? '#dedfdf' : '#494b4d'
    const lineColor = dark ? '#ffffff55' : '#1c20234d'
    const spot = dark ? accent : '#c24424'
    const left = print ? 86 : 56,
      width = W - 2 * left
    const maxImgHeight = print ? 1290 : 1510
    const imgWidth = img
      ? Math.min(print ? W - 148 : W, (maxImgHeight * img.naturalWidth) / img.naturalHeight)
      : 0
    const imgHeight = img ? Math.round((imgWidth * img.naturalHeight) / img.naturalWidth) : 0

    // Wrap text with measured glyph widths instead of horizontally compressing the type.
    function wrap(value, limit, px, weight, minimum) {
      if (!value) return { lines: [], px: 0, h: 0 }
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
        text(t, x, y + obj.px + i * obj.leading, obj.px, len, color, align, obj.weight),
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
    const sheetTop = print ? 38 : 0
    const captionY = note ? 160 : print ? sheetTop + 45 : imgHeight + 39
    const photoY = print ? captionY + captionHeight + 34 : 0
    const ruleY = note
      ? Math.max(opts.noDate ? 470 : 604, captionY + captionHeight + 78)
      : print
        ? photoY + imgHeight + 40
        : captionY + captionHeight + 35
    const location = wrap([city, venue].filter(Boolean).join('   /   '), width, 46, '600', 34)
    const locationY = ruleY + (opts.noDate ? 100 : 406)
    const bottom = note
      ? Math.max(1120, locationY + location.h + 176)
      : ruleY + metaHeight + 94 + (print ? 38 : 0)
    size(bottom)
    rect(0, 0, W, H, note ? paper : base)
    if (print) rect(38, sheetTop, W - 76, H - 2 * sheetTop, paper, 12)
    if (img) c.drawImage(img, (W - imgWidth) / 2, photoY, imgWidth, imgHeight)
    if (note) {
      brand(left, 55, fg, spot)
      if (opts.singleSignature !== false) label(signature, W - left, 81, 28, 580, fg, 'right')
      line(left, 120, W - left, 120, fg, 3)
    }
    block(head, left, captionY, width, fg)
    block(tour, left, captionY + head.h + 12, width, secondary)
    if (print) {
      c.setLineDash([10, 9])
      line(62, ruleY, W - 62, ruleY, '#2324249c', 2)
      c.setLineDash([])
      for (const x of [38, W - 38]) circle(x, ruleY, 24, base)
    } else line(left, ruleY, W - left, ruleY, note ? fg : lineColor, note ? 3 : 2)
    if (note) {
      const y = ruleY + 88
      if (!opts.noDate) {
        label(year + '   /   ' + weekday, left, y, 46, width, fg)
        text(day + slot, left, y + 231, 240, width, spot, 'left', 'bold')
      }
      block(location, left, locationY, width, fg)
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
  function vinyl() {
    const one = groups.length === 1
    size(one ? 1440 : Math.max(1440, 1100 + groups.length * 98 + 136))
    rect(0, 0, W, H, '#071d2d')
    rect(0, 0, W, 1050, gradient(0, 1050, '#092439', '#107787', '#ade5c4', '#116277', '#071d2d'))
    const rand = random()
    for (let i = 0; i < 190; i++) circle(rand() * W, rand() * 960, rand() * 2.6, '#ecfff6ad')
    label(title, 58, 84, 29, 700, cream)
    text(year, 1022, 85, 47, 220, cream, 'right', 'italic', serif)
    line(58, 113, 1022, 113, '#e1f6e984')
    const x = 540,
      y = 566
    c.save()
    c.shadowColor = '#000e1f99'
    c.shadowOffsetY = 26
    c.shadowBlur = 75
    circle(x, y, 396, '#040c11')
    c.restore()
    const v = c.createConicGradient
      ? c.createConicGradient(-0.4, x, y)
      : c.createLinearGradient(155, 300, 930, 860)
    ;[
      '#101827',
      '#536675',
      '#0c111c',
      '#050813',
      '#223240',
      '#070d1a',
      '#101827',
      '#415462',
      '#080f16',
      '#050913',
      '#243540',
      '#080d16',
      '#101827',
    ].forEach((a, i) => v.addColorStop(i / 12, a))
    circle(x, y, 388, v)
    for (let i = 137; i < 386; i += 3.3) rings(x, y, i, '#a3d8e14a', 0.95)
    for (let i = 171; i < 386; i += 54) rings(x, y, i, '#010918a1', 4)
    circle(x, y, 136, '#08121c')
    circle(x, y, 126, gradient(y - 126, 252, '#ffc284', '#ff5e33', '#f53726'))
    rings(x, y, 113, ink, 1.2)
    label('STEREO', x, y - 51, 22, 150, ink, 'center')
    circle(x, y, 14, ink)
    circle(x, y, 8, '#b8e6d7')
    label('33 ⅓', x, y + 72, 27, 110, ink, 'center')
    for (const [a, b, r] of [
      [187, 263, 57],
      [238, 214, 17],
      [890, 826, 64],
      [946, 766, 20],
      [97, 610, 17],
    ])
      star(a, b, r, cream)
    grain(0.064)
    if (one) {
      const s = groups[0],
        subline = subtitle(s)
      const info = [date(s), place(s)].filter(Boolean).join('    /    ')
      text(name(s), 540, subline ? 1110 : 1150, 100, 970, cream, 'center', 'bold')
      text(subline, 540, 1200, 52, 950, '#a8e1da', 'center')
      label(info, 540, 1281, 36, 955, '#ffa575', 'center')
    } else {
      label('TRACKLIST', 58, 1050, 27, 570, '#ff925f')
      label(pad(shows.length) + ' SHOWS', 1022, 1050, 27, 340, '#ff925f', 'right')
      program(1092, 98, cream, '#8fdace', '#ffad79')
    }
    footer(cream, '#ff8454')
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
  function journal() {
    const step = Math.min(168, Math.max(95, 878 / groups.length))
    const top = 410
    size(top + step * groups.length + 146)
    rect(0, 0, W, H, '#f8f2df')
    const black = '#172329',
      red = '#d9371c'
    label(title, 58, 78, 34, 705, black)
    label('LIVE INDEX', 1022, 78, 26, 256, red, 'right')
    line(58, 106, 1022, 106, black, 4)
    text(year, 44, 313, 241, 567, black, 'left', 'bold', sans)
    c.save()
    c.translate(824, 224)
    c.scale(0.95, 0.73)
    c.rotate(-0.4)
    for (let i = 0; i < 26; i++) {
      c.beginPath()
      c.ellipse((i - 12.5) * 10, 0, 66, 95 - i * 0.84, i * 0.055, 0, Math.PI * 2)
      c.lineWidth = 3.4
      c.strokeStyle = red
      c.stroke()
    }
    c.restore()
    grain(0.048)
    line(58, 350, 1022, 350, black, 4)
    label(opts.noDate ? 'NO.' : 'DATE', 58, 391, 22, 150, red)
    label('ARTIST   /   SHOW', opts.noDate ? 134 : 254, 391, 22, 525, red)
    if (!opts.noCity || opts.showVenue) label('LOCATION', 1022, 391, 22, 215, red, 'right')
    program(top, step, black, '#48514e', red)
    footer(black, red)
  }
  function tickets() {
    const qty = shows.length,
      gap = 24
    const step = Math.max(245, Math.min(500, 1050 / qty))
    const start = qty === 1 ? 380 : 244
    size(Math.max(1440, start + qty * step + 124))
    const navy = '#172438',
      dark = '#1a2130'
    rect(0, 0, W, H, navy)
    label('TICKET COLLECTION', 60, 77, 27, 670, '#ffbf7e')
    text(title, 53, 187, 86, 730, cream, 'left', 'bold')
    text(year, 1021, 187, 94, 246, '#ffb484', 'right', 'italic', serif)
    const palette = ['#ffaf72', '#9edacf', '#efaebf', '#abbff4', '#f7d980']
    const block = qty === 1 ? 870 : (H - start - 122) / qty
    shows.forEach((s, i) => {
      const h = block - gap,
        color = palette[i % palette.length],
        tall = h > 330
      c.save()
      c.translate(58, start + i * block)
      rect(0, 0, 964, h, color, 16)
      for (const edge of [0, 964]) {
        for (let j = 13; j < h; j += 22) circle(edge, j, 5.2, navy)
      }
      for (const edge of [0, h]) circle(740, edge, 17, navy)
      c.setLineDash([10, 9])
      line(740, 19, 740, h - 19, dark, 2)
      c.setLineDash([])
      const alias = custom(s)
      const detail = s.picks?.length ? s.picks.join('  ✦  ') : alias ? '' : sub(s)
      const main = alias || s.artist
      const m = h > 600 ? 412 : 0
      if (m) {
        for (let j = 0; j < 84; j++) {
          const x = 46 + j * 7.8
          const f = Math.abs(Math.cos(j * 0.127) * Math.sin(j * 0.23) + 0.25 * Math.sin(j * 0.82))
          const amp = 13 + 117 * f
          rect(x, 248 - amp, 5.7, amp * 2, dark, 3)
        }
        line(42, 428, 699, 428, dark, 2)
      }
      const body = h - m
      label('LIVE   /   ' + pad(i + 1), 44, m + body * 0.175, tall ? 28 : 21, 290, dark)
      text(place(s), 700, m + body * 0.175, tall ? 30 : 21, 360, dark, 'right')
      text(
        main,
        40,
        m + body * (detail ? 0.54 : 0.65),
        Math.min(98, body * 0.293),
        660,
        dark,
        'left',
        'bold',
      )
      text(detail, 43, m + body * 0.81, Math.min(48, body * 0.17), 660, dark, 'left', '500')
      const slot = opts.noDate ? '' : s.slot
      const parts = opts.noDate ? [pad(i + 1)] : md(s.start).split('.')
      label(opts.noDate ? 'NO.' : year, 852, h * 0.19, Math.min(h * 0.1, 33), 151, dark, 'center')
      if (parts.length === 2) {
        const base = h * 0.58
        text(parts[0] + '.' + parts[1], 852, base, Math.min(h * 0.245, 68), 182, dark, 'center', 'bold')
      } else text(parts[0], 852, h * 0.63, Math.min(h * 0.33, 122), 180, dark, 'center', 'bold')
      if (slot) text(slot, 852, h * 0.83, Math.min(35, h * 0.126), 170, dark, 'center')
      else star(852, h * 0.8, Math.min(43, h * 0.105), dark)
      c.restore()
    })
    grain(0.065)
    footer(cream, '#ffac71')
  }
  function sunset() {
    const peach = '#ffe7bc',
      violet = '#261939'
    const names = artists.map(([artist, n]) => [artist, n])
    for (const s of groups) {
      if (s.picks && !picks(s).length && !names.some(([a]) => a === s.artist)) names.push([s.artist, 0])
    }
    // Balance pairs of short names on one line. Preserve the full artist name.
    const rows = []
    font(64, 'bold', sans)
    const width = ([a, n]) => c.measureText(a).width + (n > 1 ? 82 : 0)
    for (const item of names) {
      const last = rows.at(-1)
      if (last && last.length === 1 && width(last[0]) + width(item) < 850 && names.length > 5)
        last.push(item)
      else rows.push([item])
    }
    const step = Math.min(134, Math.max(78, 564 / rows.length))
    size(Math.max(1440, 826 + rows.length * step))
    rect(0, 0, W, H, violet)
    const rand = random(73)
    rect(0, 0, W, 632, gradient(0, 632, '#563382', '#ae5595', '#ff8177', '#ffba68', '#fa7458'))
    for (let j = 0; j < 130; j++) circle(rand() * 1080, rand() * 335, rand() * 1.9, '#fff6d79c')
    circle(540, 462, 179, gradient(285, 300, '#fff6c2', '#ffdd8c', '#ff9a65'))
    for (let n = 0; n < 4; n++) {
      c.beginPath()
      c.moveTo(0, 640)
      let terrain = 0
      for (let x = 0; x <= 1080; x += 4) {
        terrain = terrain * 0.91 + (rand() - 0.51) * 10
        const t = x / 1080,
          base = 477 + 34 * n
        const y =
          base +
          terrain +
          23 * Math.sin(t * 16 + n * 8) +
          11 * Math.sin(t * 30 + n * 5) -
          Math.pow(Math.abs(2 * t - 1), 1.37) * (130 + n * 10)
        c.lineTo(x, y)
      }
      c.lineTo(1080, 640)
      c.closePath()
      c.fillStyle = ['#de636f', '#ab456e', '#693567', '#372454'][n]
      c.fill()
    }
    rect(0, 536, W, 147, gradient(536, 147, '#994376', '#4c2d62', violet))
    for (let j = 0; j < 400; j++) {
      const d = rand()
      rect(rand() * 1080, 536 + 147 * d, rand() * 70, rand() * 3, '#ffbb9725')
      c.globalAlpha = (1 - d) * 0.96
      rect(
        540 + (rand() - 0.5) * (340 - 170 * d),
        536 + 147 * d,
        3 + rand() * 49,
        1 + rand() * 2.5,
        peach,
      )
    }
    c.globalAlpha = 1
    for (const [x, y, r] of [
      [115, 219, 24],
      [201, 258, 10],
      [1005, 143, 22],
      [909, 312, 11],
      [811, 255, 17],
    ])
      star(x, y, r, cream)
    grain(0.095)
    const heading =
      groups.length === 1 && groups[0].picks && (!opts.title || opts.title === 'MY LIVE TOUR')
        ? groups[0].artist
        : title
    text(heading, 540, 124, 86, 842, cream, 'center', 'bold')
    text(year, 540, 241, 122, 630, peach, 'center', 'italic', serif)
    const base = 720,
      end = H - 220
    const rowStep = Math.min(144, (end - base) / rows.length)
    const offset = (end - base - rows.length * rowStep) / 2
    const sz = Math.min(99, rowStep * 0.76)
    rows.forEach((row, i) => {
      const y = base + offset + (i + 0.72) * rowStep
      font(sz, 'bold', sans)
      const sizes = row.map(([a, n]) => c.measureText(a).width + (n > 1 ? sz * 0.97 : 0))
      const total = sizes.reduce((a, b) => a + b, 0) + (row.length - 1) * 94
      const factor = Math.min(1, 954 / total)
      let x = 540 - (total * factor) / 2
      row.forEach(([a, n], j) => {
        const w = sizes[j] * factor,
          superW = n > 1 ? sz * 0.97 * factor : 0
        text(a, x, y, sz, w - superW + 0.5, cream, 'left', 'bold')
        if (n > 1)
          label(
            '×' + n,
            x + w - superW + 6,
            y - sz * 0.42,
            sz * 0.42,
            Math.max(12, superW - 5),
            '#ffae84',
          )
        x += w
        if (j < row.length - 1) star(x + 47 * factor, y - sz * 0.36, 21 * factor, '#ffae84')
        x += 94 * factor
      })
    })
    if (rows.length <= 2) {
      star(540, base + 50, 22, peach)
      star(540, end - 52, 22, peach)
    }
    const info = [span, opts.noCity ? '' : cities.join('  ✧  ')].filter(Boolean)
    text(info.join('     /     '), 540, H - 160, 32, 944, peach, 'center', '500')
    footer(cream, '#ff9979')
  }
  // Small, original geometric sleeves for gaps in the poster collection.
  function sleeve(s, i) {
    const palettes = [
      ['#153e50', '#a5e6d9', '#fda781'],
      ['#f3ad68', '#902949', '#382641'],
      ['#bed0ed', '#263075', '#f54c32'],
      ['#ff7e66', '#481633', '#ffdf96'],
      ['#d1db89', '#184a46', '#eee6c9'],
      ['#312e67', '#efb1cb', '#f47953'],
    ]
    const [a, b, d] = palettes[i % palettes.length]
    rect(0, 0, 232, 256, a)
    if (i % 4 === 0) {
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
    const dark = i % 6 === 0 || i % 6 === 5
    rect(0, 202, 232, 54, a)
    text(s.artist, 116, 238, 26, 212, dark ? cream : b, 'center', 'bold')
    label(pad(i + 1), 12, 23, 14, 50, dark ? cream : b)
  }
  async function wall() {
    const cols = Math.min(4, Math.max(1, Math.ceil(Math.sqrt(groups.length * 0.78))))
    const rows = Math.ceil(groups.length / cols),
      step = 1000 / cols,
      ratio = step / 250
    size(280 + 328 * rows * ratio)
    const black = '#101013',
      paper = '#fff8ed',
      orange = '#ff956e'
    rect(0, 0, W, H, black)
    text(title, 48, 72, 43, 335, paper)
    text('/', 406, 72, 46, 27, orange)
    text(year, 445, 74, 67, 138, paper, 'left', 'italic', serif)
    const [fav, n] = artists[0] || []
    if (fav && n > 1 && n !== artists[1]?.[1]) {
      const tours = new Map()
      for (const s of shows.filter((s) => people(s).includes(fav))) {
        const t = s.title.match(/「(.+?)」/)?.[1] || s.short || s.title || s.artist
        tours.set(t, (tours.get(t) || 0) + 1)
      }
      text('★ 年度最爱', 602, 51, 17, 98, orange)
      text(fav, 983, 51, 23, 270, paper, 'right')
      text(n + ' 场', 1031, 51, 19, 44, orange, 'right')
      text(
        [...tours].map(([t, k]) => '「' + t + '」 × ' + k).join('  ·  '),
        1031,
        81,
        17,
        428,
        paper,
        'right',
      )
    } else label('LIVE ARCHIVE', 1031, 70, 26, 418, paper, 'right')
    for (const [i, s] of groups.entries()) {
      if (cancelled()) return
      const ref = !view.illustrated && (db.covers[s.id] || s.members.find((m) => m.art)?.art)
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
      const w = 232,
        h = 256
      c.save()
      const row = Math.floor(i / cols)
      const shift = row === rows - 1 ? ((cols * rows - groups.length) * step) / 2 : 0
      c.translate(49 + (i % cols) * step + shift, 111 + row * 328 * ratio)
      c.scale(ratio, ratio)
      c.save()
      rect(0, 0, w, h, s.tint || '#30344a', 5)
      c.clip()
      if (img) {
        const crop = db.covers[s.id] ? null : s.members.find((m) => m.art === ref)?.crop
        const z = (crop?.fit ? Math.min : Math.max)(w / img.width, h / img.height) * (crop?.z || 1)
        const iw = z * img.width,
          ih = z * img.height
        c.drawImage(
          img,
          (w - iw) * (crop ? crop.x / 100 : 0.5),
          (h - ih) * (crop ? crop.y / 100 : 0.5),
          iw,
          ih,
        )
      } else sleeve(s, i)
      if (picks(s).length) {
        if (!img) rect(0, 182, w, 74, '#182337')
        if (img) rect(0, 140, w, 116, gradient(140, 116, 'transparent', '#020c21f5'))
        label('MY PICKS', 116, 199, 13, 208, '#cceafa', 'center')
        text(caption(s), 116, 233, 20, 219, paper, 'center', 'bold')
      }
      c.restore()
      text(custom(s) || shareName(s), 0, 283, 18, w, paper)
      text(date(s), 0, 307, 17, opts.showVenue ? 114 : 156, orange)
      text(place(s), w, 307, 17, opts.noDate ? 232 : opts.showVenue ? 110 : 70, paper, 'right')
      c.restore()
    }
    const y = H - 136
    rect(48, y, 984, 111, paper, 9)
    label('TOUR STOPS' + (span ? '   /   ' + span : ''), 73, y + (opts.noCity ? 63 : 39), 17, 424, black)
    if (shows.length > 1)
      text(shows.length + ' 场演出', 823, y + (opts.noCity ? 65 : 40), 22, 180, black, 'right')
    if (!opts.noCity) text(cities.join('　✦　'), 73, y + 84, 23, 751, black)
    for (let j = 6; j < 109; j += 10) rect(849, y + j, 1, 5, '#aa9483')
    text(signature, 940, y + 50, 26, 146, black, 'center', 'bold')
    c.save()
    c.translate(878, y + 62)
    c.scale(0.78, 0.78)
    brand(0, 0, black, coral)
    c.restore()
  }
  try {
    if (shows.length === 1 && ['print', 'stub', 'type'].includes(layout)) await single(layout)
    else await { vinyl, tickets, sunset, journal, wall }[layout]()
    if (cancelled()) return
    const blob = await new Promise((ok, fail) =>
      canvas.toBlob((b) => (b ? ok(b) : fail(Error('Canvas export failed'))), 'image/jpeg', 0.95),
    )
    return { blob, width: canvas.width, height: canvas.height }
  } finally {
    canvas.width = canvas.height = 1
  }
}
